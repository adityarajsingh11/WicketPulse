import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type {
  BallEvent,
  ChatEventEnvelope,
  ChatMessage,
  CommentaryEventEnvelope,
  CricketDataHealthResponse,
  InningsAiSummary,
  Match,
  MatchEventEnvelope,
  MatchOutcomeType,
  RedisStatus,
  WicketAlertEvent,
  WicketEventEnvelope,
  WsCommentaryMessage,
  WsInningsSummaryMessage,
  WsMatchUpdateMessage,
  WsPredictionSettledMessage,
  WsProviderHealthMessage
} from '@shared/types';
import {
  extractMatchIdFromChannel,
  extractMatchIdFromChatChannel,
  extractMatchIdFromCommentaryChannel,
  extractMatchIdFromWicketChannel,
  getMatchChannel,
  getMatchChatChannel,
  getMatchCommentaryChannel,
  getMatchWicketChannel,
  type PubSubTransport
} from '../config/redis.js';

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

const chatEventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  originInstanceId: z.string().min(1),
  matchId: z.string().min(1),
  message: z.object({
    id: z.string().min(1),
    matchId: z.string().min(1),
    userId: z.string().min(1),
    userName: z.string().min(1),
    role: z.enum(['fan', 'admin']),
    text: z.string().min(1),
    clientMessageId: z.string().nullable().optional(),
    createdAt: z.string()
  }),
  publishedAt: z.string()
});

const commentaryEventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  originInstanceId: z.string().min(1),
  matchId: z.string().min(1),
  seq: z.number().int().positive(),
  commentary: z.object({
    type: z.literal('commentary'),
    matchId: z.string().min(1),
    seq: z.number().int().positive(),
    commentary: z.string().min(1),
    commentaryStatus: z.literal('ready'),
    commentarySource: z.enum(['gemini', 'groq', 'fallback']),
    isAiGenerated: z.boolean(),
    ts: z.string()
  }),
  publishedAt: z.string()
});

const wicketEventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  originInstanceId: z.string().min(1),
  matchId: z.string().min(1),
  seq: z.number().int().positive(),
  wicket: z.object({
    type: z.literal('wicket'),
    eventId: z.string().min(1),
    matchId: z.string().min(1),
    matchTitle: z.string().min(1),
    teamCode: z.string().min(1),
    teamName: z.string().min(1),
    dismissedPlayer: z.string().min(1),
    dismissalKind: z.enum(['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET']),
    fielder: z.string().nullable().optional(),
    bowler: z.string().min(1),
    score: z.object({
      runs: z.number().int().min(0),
      wickets: z.number().int().min(0).max(10),
      overs: z.string(),
      legalBalls: z.number().int().min(0)
    }),
    seq: z.number().int().positive(),
    cycle: z.number().int().positive(),
    innings: z.union([z.literal(1), z.literal(2)]),
    ts: z.string()
  }),
  publishedAt: z.string()
});

export type MatchBallListener = (event: BallEvent) => void;
export type MatchChatListener = (message: ChatMessage) => void;
export type MatchCommentaryListener = (event: WsCommentaryMessage) => void;
export type MatchWicketListener = (event: WicketAlertEvent) => void;
export type MatchInningsSummaryListener = (event: WsInningsSummaryMessage) => void;
export type MatchSettledListener = (event: WsPredictionSettledMessage) => void;
export type MatchUpdateListener = (event: WsMatchUpdateMessage) => void;
export type ProviderHealthListener = (event: WsProviderHealthMessage) => void;

/**
 * Coordinates match ball-event, live chat, and prediction settlement fan-out across
 * Redis Pub/Sub (multi-instance) and local in-process WebSocket rooms (single-instance fallback).
 * Deduplicates balls by `(matchId, seq)` and chat messages by `(matchId, message.id)`.
 */
export class MatchEventBus {
  public readonly instanceId: string;
  private transport: PubSubTransport | null = null;
  private readonly listeners = new Map<string, Set<MatchBallListener>>();
  private readonly chatListeners = new Map<string, Set<MatchChatListener>>();
  private readonly commentaryListeners = new Map<string, Set<MatchCommentaryListener>>();
  private readonly wicketListeners = new Map<string, Set<MatchWicketListener>>();
  private readonly summaryListeners = new Map<string, Set<MatchInningsSummaryListener>>();
  private readonly settledListeners = new Map<string, Set<MatchSettledListener>>();
  private readonly matchUpdateListeners = new Map<string, Set<MatchUpdateListener>>();
  private readonly providerHealthListeners = new Set<ProviderHealthListener>();
  private readonly recentSeqs = new Map<string, Set<number>>();
  private readonly recentChatIds = new Map<string, Set<string>>();
  private readonly recentCommentarySeqs = new Map<string, Set<number>>();
  private readonly recentWicketEventIds = new Map<string, Set<string>>();

  constructor(instanceId: string = `wp-${randomUUID()}`) {
    this.instanceId = instanceId;
  }

  public getTransport(): PubSubTransport | null {
    return this.transport;
  }

  public attachTransport(transport: PubSubTransport | null): void {
    this.transport = transport;
    if (!transport) return;

    transport.onMessage((channel, rawMessage) => {
      const ballMatchId = extractMatchIdFromChannel(channel);
      if (ballMatchId) {
        this.handleIncomingBallMessage(channel, ballMatchId, rawMessage);
        return;
      }

      const chatMatchId = extractMatchIdFromChatChannel(channel);
      if (chatMatchId) {
        this.handleIncomingChatMessage(channel, chatMatchId, rawMessage);
        return;
      }

      const commentaryMatchId = extractMatchIdFromCommentaryChannel(channel);
      if (commentaryMatchId) {
        this.handleIncomingCommentaryMessage(channel, commentaryMatchId, rawMessage);
        return;
      }

      const wicketMatchId = extractMatchIdFromWicketChannel(channel);
      if (wicketMatchId) {
        this.handleIncomingWicketMessage(channel, wicketMatchId, rawMessage);
      }
    });
  }

  private handleIncomingBallMessage(channel: string, matchId: string, rawMessage: string): void {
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
  }

  private handleIncomingChatMessage(channel: string, matchId: string, rawMessage: string): void {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      console.warn(`[EVENT_BUS] Ignoring malformed chat JSON on channel "${channel}".`);
      return;
    }

    const validated = chatEventEnvelopeSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(`[EVENT_BUS] Ignoring invalid chat envelope on channel "${channel}".`);
      return;
    }

    const envelope = validated.data;
    if (envelope.matchId !== matchId || envelope.message.matchId !== matchId) {
      return;
    }

    this.dispatchLocalChat(envelope.matchId, envelope.message);
  }

  private handleIncomingCommentaryMessage(
    channel: string,
    matchId: string,
    rawMessage: string
  ): void {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      console.warn(`[EVENT_BUS] Ignoring malformed commentary JSON on channel "${channel}".`);
      return;
    }

    const validated = commentaryEventEnvelopeSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(`[EVENT_BUS] Ignoring invalid commentary envelope on channel "${channel}".`);
      return;
    }

    const envelope = validated.data;
    if (envelope.matchId !== matchId || envelope.commentary.matchId !== matchId) {
      return;
    }

    this.dispatchLocalCommentary(envelope.matchId, envelope.commentary);
  }

  private handleIncomingWicketMessage(
    channel: string,
    matchId: string,
    rawMessage: string
  ): void {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      console.warn(`[EVENT_BUS] Ignoring malformed wicket JSON on channel "${channel}".`);
      return;
    }

    const validated = wicketEventEnvelopeSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(`[EVENT_BUS] Ignoring invalid wicket envelope on channel "${channel}".`);
      return;
    }

    const envelope = validated.data;
    if (envelope.matchId !== matchId || envelope.wicket.matchId !== matchId) {
      return;
    }

    this.dispatchLocalWicket(envelope.matchId, envelope.wicket);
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

  private markSeenAndCheckDuplicate<T>(
    cacheMap: Map<string, Set<T>>,
    matchId: string,
    key: T
  ): boolean {
    let seen = cacheMap.get(matchId);
    if (!seen) {
      seen = new Set<T>();
      cacheMap.set(matchId, seen);
    }

    if (seen.has(key)) {
      return true;
    }

    seen.add(key);
    if (seen.size > DEDUPE_CACHE_LIMIT_PER_MATCH) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) {
        seen.delete(oldest);
      }
    }
    return false;
  }

  private dispatchLocal(matchId: string, event: BallEvent): void {
    if (this.markSeenAndCheckDuplicate(this.recentSeqs, matchId, event.seq)) {
      return;
    }

    const room = this.listeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Listener error for match "${matchId}": ${message}`);
      }
    }
  }

  private dispatchLocalChat(matchId: string, chatMessage: ChatMessage): void {
    if (this.markSeenAndCheckDuplicate(this.recentChatIds, matchId, chatMessage.id)) {
      return;
    }

    const room = this.chatListeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(chatMessage);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Chat listener error for match "${matchId}": ${message}`);
      }
    }
  }

  private dispatchLocalCommentary(matchId: string, event: WsCommentaryMessage): void {
    if (this.markSeenAndCheckDuplicate(this.recentCommentarySeqs, matchId, event.seq)) {
      return;
    }

    const room = this.commentaryListeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Commentary listener error for "${matchId}": ${message}`);
      }
    }
  }

  private dispatchLocalWicket(matchId: string, event: WicketAlertEvent): void {
    if (this.markSeenAndCheckDuplicate(this.recentWicketEventIds, matchId, event.eventId)) {
      return;
    }

    const room = this.wicketListeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Wicket listener error for "${matchId}": ${message}`);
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

  public async subscribeChat(matchId: string, listener: MatchChatListener): Promise<void> {
    let room = this.chatListeners.get(matchId);
    const isFirstListener = !room || room.size === 0;
    if (!room) {
      room = new Set<MatchChatListener>();
      this.chatListeners.set(matchId, room);
    }
    room.add(listener);

    if (isFirstListener && this.transport) {
      await this.transport.subscribe(getMatchChatChannel(matchId));
    }
  }

  public async unsubscribeChat(matchId: string, listener: MatchChatListener): Promise<void> {
    const room = this.chatListeners.get(matchId);
    if (!room) return;

    room.delete(listener);
    if (room.size === 0) {
      this.chatListeners.delete(matchId);
      if (this.transport) {
        await this.transport.unsubscribe(getMatchChatChannel(matchId));
      }
    }
  }

  public async subscribeCommentary(
    matchId: string,
    listener: MatchCommentaryListener
  ): Promise<void> {
    let room = this.commentaryListeners.get(matchId);
    const isFirstListener = !room || room.size === 0;
    if (!room) {
      room = new Set<MatchCommentaryListener>();
      this.commentaryListeners.set(matchId, room);
    }
    room.add(listener);

    if (isFirstListener && this.transport) {
      await this.transport.subscribe(getMatchCommentaryChannel(matchId));
    }
  }

  public async unsubscribeCommentary(
    matchId: string,
    listener: MatchCommentaryListener
  ): Promise<void> {
    const room = this.commentaryListeners.get(matchId);
    if (!room) return;

    room.delete(listener);
    if (room.size === 0) {
      this.commentaryListeners.delete(matchId);
      if (this.transport) {
        await this.transport.unsubscribe(getMatchCommentaryChannel(matchId));
      }
    }
  }

  public async subscribeWicket(
    matchId: string,
    listener: MatchWicketListener
  ): Promise<void> {
    let room = this.wicketListeners.get(matchId);
    const isFirstListener = !room || room.size === 0;
    if (!room) {
      room = new Set<MatchWicketListener>();
      this.wicketListeners.set(matchId, room);
    }
    room.add(listener);

    if (isFirstListener && this.transport) {
      await this.transport.subscribe(getMatchWicketChannel(matchId));
    }
  }

  public async unsubscribeWicket(
    matchId: string,
    listener: MatchWicketListener
  ): Promise<void> {
    const room = this.wicketListeners.get(matchId);
    if (!room) return;

    room.delete(listener);
    if (room.size === 0) {
      this.wicketListeners.delete(matchId);
      if (this.transport) {
        await this.transport.unsubscribe(getMatchWicketChannel(matchId));
      }
    }
  }

  public subscribeInningsSummary(
    matchId: string,
    listener: MatchInningsSummaryListener
  ): void {
    let room = this.summaryListeners.get(matchId);
    if (!room) {
      room = new Set<MatchInningsSummaryListener>();
      this.summaryListeners.set(matchId, room);
    }
    room.add(listener);
  }

  public unsubscribeInningsSummary(
    matchId: string,
    listener: MatchInningsSummaryListener
  ): void {
    const room = this.summaryListeners.get(matchId);
    if (!room) return;
    room.delete(listener);
    if (room.size === 0) {
      this.summaryListeners.delete(matchId);
    }
  }

  public subscribeSettled(matchId: string, listener: MatchSettledListener): void {
    let room = this.settledListeners.get(matchId);
    if (!room) {
      room = new Set<MatchSettledListener>();
      this.settledListeners.set(matchId, room);
    }
    room.add(listener);
  }

  public unsubscribeSettled(matchId: string, listener: MatchSettledListener): void {
    const room = this.settledListeners.get(matchId);
    if (!room) return;
    room.delete(listener);
    if (room.size === 0) {
      this.settledListeners.delete(matchId);
    }
  }

  public subscribeMatchUpdate(matchId: string, listener: MatchUpdateListener): void {
    let room = this.matchUpdateListeners.get(matchId);
    if (!room) {
      room = new Set<MatchUpdateListener>();
      this.matchUpdateListeners.set(matchId, room);
    }
    room.add(listener);
  }

  public unsubscribeMatchUpdate(matchId: string, listener: MatchUpdateListener): void {
    const room = this.matchUpdateListeners.get(matchId);
    if (!room) return;
    room.delete(listener);
    if (room.size === 0) {
      this.matchUpdateListeners.delete(matchId);
    }
  }

  public subscribeProviderHealth(listener: ProviderHealthListener): void {
    this.providerHealthListeners.add(listener);
  }

  public unsubscribeProviderHealth(listener: ProviderHealthListener): void {
    this.providerHealthListeners.delete(listener);
  }

  /**
   * Publishes a persisted BallEvent to Redis Pub/Sub when available,
   * and ALWAYS ensures local WebSocket clients receive it safely with deduplication.
   */
  public async publishBallEvent(
    event: BallEvent,
    match?: Match
  ): Promise<'redis_pubsub' | 'local_fallback'> {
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

    this.dispatchLocal(event.matchId, event);
    return publishedToRedis ? 'redis_pubsub' : 'local_fallback';
  }

  /**
   * Publishes a persisted ChatMessage to Redis Pub/Sub + local WebSocket room with deduplication.
   */
  public async publishChatMessage(
    message: ChatMessage
  ): Promise<'redis_pubsub' | 'local_fallback'> {
    const envelope: ChatEventEnvelope = {
      eventId: `${message.matchId}:chat:${message.id}`,
      originInstanceId: this.instanceId,
      matchId: message.matchId,
      message,
      publishedAt: new Date().toISOString()
    };

    const channel = getMatchChatChannel(message.matchId);
    let publishedToRedis = false;

    if (this.transport?.isAvailable()) {
      publishedToRedis = await this.transport.publish(channel, JSON.stringify(envelope));
    }

    this.dispatchLocalChat(message.matchId, message);
    return publishedToRedis ? 'redis_pubsub' : 'local_fallback';
  }

  public async publishCommentary(
    commentary: WsCommentaryMessage
  ): Promise<'redis_pubsub' | 'local_fallback'> {
    const envelope: CommentaryEventEnvelope = {
      eventId: `${commentary.matchId}:commentary:${commentary.seq}`,
      originInstanceId: this.instanceId,
      matchId: commentary.matchId,
      seq: commentary.seq,
      commentary,
      publishedAt: new Date().toISOString()
    };

    const channel = getMatchCommentaryChannel(commentary.matchId);
    let publishedToRedis = false;

    if (this.transport?.isAvailable()) {
      publishedToRedis = await this.transport.publish(channel, JSON.stringify(envelope));
    }

    this.dispatchLocalCommentary(commentary.matchId, commentary);
    return publishedToRedis ? 'redis_pubsub' : 'local_fallback';
  }

  public async publishWicketEvent(
    wicket: WicketAlertEvent
  ): Promise<'redis_pubsub' | 'local_fallback'> {
    const envelope: WicketEventEnvelope = {
      eventId: wicket.eventId,
      originInstanceId: this.instanceId,
      matchId: wicket.matchId,
      seq: wicket.seq,
      wicket,
      publishedAt: new Date().toISOString()
    };

    const channel = getMatchWicketChannel(wicket.matchId);
    let publishedToRedis = false;

    if (this.transport?.isAvailable()) {
      publishedToRedis = await this.transport.publish(channel, JSON.stringify(envelope));
    }

    this.dispatchLocalWicket(wicket.matchId, wicket);
    return publishedToRedis ? 'redis_pubsub' : 'local_fallback';
  }

  public async publishInningsSummary(matchId: string, summary: InningsAiSummary): Promise<void> {
    const event: WsInningsSummaryMessage = {
      type: 'innings_summary',
      matchId,
      summary,
      ts: new Date().toISOString()
    };

    const room = this.summaryListeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Summary listener error for "${matchId}": ${message}`);
      }
    }
  }

  public async publishPredictionSettled(
    matchId: string,
    cycle: number,
    outcome: MatchOutcomeType,
    settledCount: number
  ): Promise<void> {
    const event: WsPredictionSettledMessage = {
      type: 'prediction_settled',
      matchId,
      cycle,
      outcome,
      settledCount,
      ts: new Date().toISOString()
    };

    const room = this.settledListeners.get(matchId);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Settlement listener error for "${matchId}": ${message}`);
      }
    }
  }

  public publishMatchUpdate(match: Match): void {
    const event: WsMatchUpdateMessage = {
      type: 'match_update',
      matchId: match.id,
      match,
      sourceType: match.sourceType ?? (match.provider ? 'REAL_API' : 'SIMULATOR'),
      provider: match.provider ?? null,
      ts: new Date().toISOString()
    };

    const room = this.matchUpdateListeners.get(match.id);
    if (!room || room.size === 0) return;

    for (const listener of room) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Match update listener error for "${match.id}": ${message}`);
      }
    }
  }

  public publishProviderHealth(health: CricketDataHealthResponse): void {
    if (this.providerHealthListeners.size === 0) return;

    const event: WsProviderHealthMessage = {
      type: 'provider_health',
      overallSourceState: health.overallSourceState,
      providers: health.providers,
      ts: new Date().toISOString()
    };

    for (const listener of this.providerHealthListeners) {
      try {
        listener(event);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[EVENT_BUS] Provider health listener error: ${message}`);
      }
    }
  }

  public clear(): void {
    this.listeners.clear();
    this.chatListeners.clear();
    this.commentaryListeners.clear();
    this.wicketListeners.clear();
    this.summaryListeners.clear();
    this.settledListeners.clear();
    this.matchUpdateListeners.clear();
    this.providerHealthListeners.clear();
    this.recentSeqs.clear();
    this.recentChatIds.clear();
    this.recentCommentarySeqs.clear();
    this.recentWicketEventIds.clear();
  }
}

export const matchEventBus = new MatchEventBus();
