import { randomUUID } from 'node:crypto';
import type { BallEvent, Match, MatchEventEnvelope, RedisStatus } from '@shared/types';
import {
  extractMatchIdFromChannel,
  getMatchChannel,
  type PubSubTransport
} from '../config/redis.js';
import { z } from 'zod';

const DEDUPE_CACHE_LIMIT_PER_MATCH = 200;

const matchEventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  originInstanceId: z.string().min(1),
  matchId: z.string().min(1),
  seq: z.number().int().positive(),
  event: z.object({
    type: z.literal('ball'),
    matchId: z.string().min(1),
    seq: z.number().int().positive(),
    cycle: z.number().int().positive(),
    innings: z.union([z.literal(1), z.literal(2)]),
    over: z.number().int().positive(),
    ballInOver: z.number().int().positive(),
    isLegalDelivery: z.boolean(),
    runsBat: z.number().int().min(0).max(6),
    runsExtra: z.number().int().min(0),
    extraType: z.enum(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE']),
    runsTotal: z.number().int().min(0),
    wicket: z
      .object({
        kind: z.enum(['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET']),
        dismissedPlayer: z.string(),
        fielder: z.string().nullable().optional()
      })
      .nullable(),
    score: z.object({
      runs: z.number().int().min(0),
      wickets: z.number().int().min(0).max(10),
      overs: z.string(),
      legalBalls: z.number().int().min(0)
    }),
    batter: z.string(),
    bowler: z.string(),
    commentary: z.string().nullable(),
    commentaryStatus: z.enum(['pending', 'ready']),
    commentarySource: z.enum(['gemini', 'groq', 'fallback']).nullable(),
    isAiGenerated: z.boolean(),
    ts: z.string()
  }),
  publishedAt: z.string()
});

export type MatchBallListener = (event: BallEvent) => void;

/**
 * Coordinates match ball-event fan-out across Redis Pub/Sub (multi-instance)
 * and local in-process WebSocket rooms (single-instance fallback when Redis is unavailable).
 * Deduplicates by `(matchId, seq)` so duplicate deliveries never reach listeners.
 */
export class MatchEventBus {
  public readonly instanceId: string;
  private transport: PubSubTransport | null = null;
  private readonly listeners = new Map<string, Set<MatchBallListener>>();
  private readonly recentSeqs = new Map<string, Set<number>>();

  constructor(instanceId: string = `wp-${randomUUID()}`) {
    this.instanceId = instanceId;
  }

  public attachTransport(transport: PubSubTransport | null): void {
    this.transport = transport;
    if (!transport) return;

    transport.onMessage((channel, rawMessage) => {
      const matchId = extractMatchIdFromChannel(channel);
      if (!matchId) return;

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawMessage);
      } catch {
        console.warn(`[EVENT_BUS] Ignoring malformed JSON on channel "${channel}".`);
        return;
      }

      const validated = matchEventEnvelopeSchema.safeParse(parsedJson);
      if (!validated.success) {
        console.warn(`[EVENT_BUS] Ignoring invalid event envelope on channel "${channel}".`);
        return;
      }

      const envelope = validated.data;
      if (envelope.matchId !== matchId || envelope.event.matchId !== matchId) {
        return;
      }

      this.dispatchLocal(envelope.matchId, envelope.event);
    });
  }

  public getBroadcastMode(): 'redis_pubsub' | 'local_fallback' {
    return this.transport?.isAvailable() ? 'redis_pubsub' : 'local_fallback';
  }

  public getRedisStatus(): RedisStatus {
    if (!this.transport) {
      return {
        configured: false,
        connected: false,
        mode: 'local_fallback',
        publisherState: 'unconfigured',
        subscriberState: 'unconfigured',
        error: null
      };
    }
    return this.transport.getStatus();
  }

  private markSeenAndCheckDuplicate(matchId: string, seq: number): boolean {
    let seen = this.recentSeqs.get(matchId);
    if (!seen) {
      seen = new Set<number>();
      this.recentSeqs.set(matchId, seen);
    }

    if (seen.has(seq)) {
      return true;
    }

    seen.add(seq);
    if (seen.size > DEDUPE_CACHE_LIMIT_PER_MATCH) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) {
        seen.delete(oldest);
      }
    }
    return false;
  }

  private dispatchLocal(matchId: string, event: BallEvent): void {
    if (this.markSeenAndCheckDuplicate(matchId, event.seq)) {
      return;
    }

    const room = this.listeners.get(matchId);
    if (!room || room.size === 0) {
      return;
    }

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Listener error for match "${matchId}": ${message}`);
      }
    }
  }

  public async subscribe(matchId: string, listener: MatchBallListener): Promise<void> {
    let room = this.listeners.get(matchId);
    const isFirstListener = !room || room.size === 0;
    if (!room) {
      room = new Set<MatchBallListener>();
      this.listeners.set(matchId, room);
    }
    room.add(listener);

    if (isFirstListener && this.transport) {
      await this.transport.subscribe(getMatchChannel(matchId));
    }
  }

  public async unsubscribe(matchId: string, listener: MatchBallListener): Promise<void> {
    const room = this.listeners.get(matchId);
    if (!room) return;

    room.delete(listener);
    if (room.size === 0) {
      this.listeners.delete(matchId);
      if (this.transport) {
        await this.transport.unsubscribe(getMatchChannel(matchId));
      }
    }
  }

  /**
   * Publishes a persisted BallEvent to Redis Pub/Sub when available,
   * and ALWAYS ensures local WebSocket clients receive it safely with deduplication.
   */
  public async publishBallEvent(event: BallEvent, match?: Match): Promise<'redis_pubsub' | 'local_fallback'> {
    const envelope: MatchEventEnvelope = {
      eventId: `${event.matchId}:${event.seq}`,
      originInstanceId: this.instanceId,
      matchId: event.matchId,
      seq: event.seq,
      event,
      ...(match ? { match } : {}),
      publishedAt: new Date().toISOString()
    };

    const channel = getMatchChannel(event.matchId);
    let publishedToRedis = false;

    if (this.transport?.isAvailable()) {
      publishedToRedis = await this.transport.publish(channel, JSON.stringify(envelope));
    }

    // Deliver locally as well (deduped by (matchId, seq) if Redis echoes back to this instance)
    // and guarantees immediate delivery in single-instance fallback mode when Redis is down.
    this.dispatchLocal(event.matchId, event);

    return publishedToRedis ? 'redis_pubsub' : 'local_fallback';
  }

  public clear(): void {
    this.listeners.clear();
    this.recentSeqs.clear();
  }
}

export const matchEventBus = new MatchEventBus();
