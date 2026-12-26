import type http from 'node:http';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import mongoose from 'mongoose';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import type { BallEvent, WsConnectedMessage, WsReplayCompleteMessage } from '@shared/types';
import type { AppEnv } from '../config/env.js';
import { BallEventModel, toPublicBallEvent } from '../models/BallEvent.js';
import { MatchModel, toPublicMatch } from '../models/Match.js';
import { UserModel } from '../models/User.js';
import {
  type MatchBallListener,
  type MatchChatListener,
  type MatchCommentaryListener,
  matchEventBus,
  type MatchEventBus,
  type MatchInningsSummaryListener,
  type MatchSettledListener,
  type MatchUpdateListener,
  type MatchWicketListener,
  type ProviderHealthListener
} from '../services/matchEventBus.js';
import {
  createWsError,
  parseClientMessage,
  serializeWsMessage,
  wsQueryParamsSchema
} from './wsProtocol.js';

const WS_PATH = '/ws';
const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_BUFFERED_BYTES = 256 * 1024;
const HEARTBEAT_INTERVAL_MS = 25_000;
const MAX_TOTAL_CONNECTIONS = 1000;
const MAX_PER_MATCH_CONNECTIONS = 500;

interface ManagedSocket extends WebSocket {
  isAlive: boolean;
}

interface ConnectionRecord {
  socket: ManagedSocket;
  matchId: string;
  listener: MatchBallListener;
  chatListener: MatchChatListener;
  commentaryListener: MatchCommentaryListener;
  wicketListener: MatchWicketListener;
  summaryListener: MatchInningsSummaryListener;
  settledListener: MatchSettledListener;
  matchUpdateListener: MatchUpdateListener;
  providerHealthListener: ProviderHealthListener;
  cleanupDone: boolean;
}

export interface WsServerOptions {
  env: AppEnv;
  eventBus?: MatchEventBus;
}

/**
 * Native WebSocket server (`ws`) attached to the Express HTTP server.
 * Endpoint: `/ws?matchId=<matchId>&since=<sequence>[&token=<jwt>]`
 */
export class WicketPulseWsServer {
  private readonly wss: WebSocketServer;
  private readonly env: AppEnv;
  private readonly eventBus: MatchEventBus;
  private readonly connections = new Set<ConnectionRecord>();
  private readonly matchCounts = new Map<string, number>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor(httpServer: http.Server, options: WsServerOptions) {
    this.env = options.env;
    this.eventBus = options.eventBus ?? matchEventBus;

    this.wss = new WebSocketServer({
      server: httpServer,
      path: WS_PATH,
      maxPayload: MAX_PAYLOAD_BYTES,
      verifyClient: ({ origin }, callback) => {
        // Non-browser clients (CLI, tests, server-to-server) omit Origin
        if (!origin) {
          callback(true);
          return;
        }
        if (this.env.allowedOrigins.includes(origin)) {
          callback(true);
          return;
        }
        callback(false, 403, 'Origin not allowed');
      }
    });

    this.wss.on('connection', (socket: WebSocket, req: http.IncomingMessage) => {
      const managed = socket as ManagedSocket;
      managed.isAlive = true;

      managed.on('pong', () => {
        managed.isAlive = true;
      });

      void this.handleConnection(managed, req);
    });

    this.wss.on('error', (err: Error) => {
      if (!this.env.isTest) {
        console.error(`[WS] Server error: ${err.message}`);
      }
    });

    this.heartbeatTimer = setInterval(() => {
      for (const record of this.connections) {
        if (!record.socket.isAlive) {
          record.socket.terminate();
          void this.cleanupConnection(record);
          continue;
        }
        record.socket.isAlive = false;
        if (record.socket.readyState === WebSocket.OPEN) {
          record.socket.ping();
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();
  }

  public getConnectionCount(matchId?: string): number {
    if (matchId) {
      return this.matchCounts.get(matchId) ?? 0;
    }
    return this.connections.size;
  }

  private sendJson(socket: WebSocket, payload: Parameters<typeof serializeWsMessage>[0]): boolean {
    if (socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      socket.terminate();
      return false;
    }
    socket.send(serializeWsMessage(payload));
    return true;
  }

  private failAndClose(socket: WebSocket, code: string, message: string, closeCode = 1008, matchId?: string): void {
    this.sendJson(socket, createWsError(code, message, matchId));
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close(closeCode, code);
    }
  }

  private extractToken(queryToken: string | undefined, req: http.IncomingMessage): string | null {
    if (queryToken && queryToken.length > 0) {
      return queryToken;
    }
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      const value = header.slice(7).trim();
      return value.length > 0 ? value : null;
    }
    return null;
  }

  private async verifyOptionalAuth(
    token: string | null
  ): Promise<{ ok: true; authenticated: boolean } | { ok: false; code: string; message: string }> {
    if (!token) {
      return { ok: true, authenticated: false };
    }
    if (!this.env.jwtSecret) {
      return { ok: false, code: 'JWT_NOT_CONFIGURED', message: 'Authentication is not configured on this server' };
    }

    try {
      const verified = jwt.verify(token, this.env.jwtSecret) as JwtPayload | string;
      if (
        typeof verified !== 'object' ||
        verified === null ||
        typeof verified.sub !== 'string' ||
        !mongoose.Types.ObjectId.isValid(verified.sub)
      ) {
        return { ok: false, code: 'INVALID_TOKEN', message: 'Invalid authentication token' };
      }

      const exists = await UserModel.exists({ _id: verified.sub });
      if (!exists) {
        return { ok: false, code: 'INVALID_TOKEN', message: 'Authenticated user no longer exists' };
      }
      return { ok: true, authenticated: true };
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        return { ok: false, code: 'TOKEN_EXPIRED', message: 'Authentication token has expired' };
      }
      return { ok: false, code: 'INVALID_TOKEN', message: 'Invalid authentication token' };
    }
  }

  private async fetchRange(matchId: string, afterSeq: number, upToSeq?: number): Promise<BallEvent[]> {
    const seqFilter: { $gt: number; $lt?: number } = { $gt: afterSeq };
    if (upToSeq !== undefined) {
      seqFilter.$lt = upToSeq;
    }
    const docs = await BallEventModel.find({
      matchId,
      seq: seqFilter
    })
      .sort({ seq: 1 })
      .lean();

    return docs.map((doc) => toPublicBallEvent(doc));
  }

  private async handleConnection(socket: ManagedSocket, req: http.IncomingMessage): Promise<void> {
    if (this.connections.size >= MAX_TOTAL_CONNECTIONS) {
      this.failAndClose(socket, 'TOO_MANY_CONNECTIONS', 'Server connection limit reached', 1013);
      return;
    }

    let requestUrl: URL;
    try {
      requestUrl = new URL(req.url ?? WS_PATH, 'http://localhost');
    } catch {
      this.failAndClose(socket, 'INVALID_URL', 'Malformed WebSocket connection URL');
      return;
    }

    const parsedParams = wsQueryParamsSchema.safeParse({
      matchId: requestUrl.searchParams.get('matchId') ?? undefined,
      since: requestUrl.searchParams.get('since') ?? undefined,
      token: requestUrl.searchParams.get('token') ?? undefined
    });

    if (!parsedParams.success) {
      const issue = parsedParams.error.issues[0];
      this.failAndClose(
        socket,
        'INVALID_PARAMS',
        issue?.message ?? 'Invalid WebSocket query parameters'
      );
      return;
    }

    const { matchId, since, token: queryToken } = parsedParams.data;

    if ((this.matchCounts.get(matchId) ?? 0) >= MAX_PER_MATCH_CONNECTIONS) {
      this.failAndClose(
        socket,
        'MATCH_CAPACITY_REACHED',
        `Connection limit reached for match "${matchId}"`,
        1013,
        matchId
      );
      return;
    }

    // Optional authentication check (public read allowed when token omitted)
    const authResult = await this.verifyOptionalAuth(this.extractToken(queryToken, req));
    if (!authResult.ok) {
      this.failAndClose(socket, authResult.code, authResult.message, 1008, matchId);
      return;
    }

    // Verify match exists in MongoDB (single source of truth)
    let matchDoc;
    try {
      matchDoc = await MatchModel.findById(matchId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Database error';
      this.failAndClose(socket, 'DATABASE_ERROR', message, 1011, matchId);
      return;
    }

    if (!matchDoc) {
      this.failAndClose(socket, 'MATCH_NOT_FOUND', `Match "${matchId}" not found`, 1008, matchId);
      return;
    }

    // Handle race-free replay-to-live state machine (wrapped in object so TS tracks async mutation from close/error handlers)
    const connState: { phase: 'REPLAYING' | 'LIVE' | 'CLOSED' } = { phase: 'REPLAYING' };
    let lastSentSeq = since;
    let liveBuffer: BallEvent[] = [];
    let gapFetchInProgress = false;

    const sendLiveBall = async (ball: BallEvent): Promise<void> => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) {
        return;
      }
      if (ball.seq <= lastSentSeq) {
        return;
      }

      // Detect missing sequence gap and backfill from MongoDB before delivering this ball
      if (ball.seq > lastSentSeq + 1) {
        if (gapFetchInProgress) {
          liveBuffer.push(ball);
          return;
        }
        gapFetchInProgress = true;
        try {
          const missed = await this.fetchRange(matchId, lastSentSeq, ball.seq);
          for (const m of missed) {
            if (m.seq > lastSentSeq) {
              if (!this.sendJson(socket, m)) return;
              lastSentSeq = m.seq;
            }
          }
        } catch (err) {
          if (!this.env.isTest) {
            const msg = err instanceof Error ? err.message : String(err);
            console.error(`[WS] Gap backfill failed for "${matchId}": ${msg}`);
          }
        } finally {
          gapFetchInProgress = false;
        }
      }

      if (ball.seq > lastSentSeq && socket.readyState === WebSocket.OPEN) {
        if (this.sendJson(socket, ball)) {
          lastSentSeq = ball.seq;
        }
      }

      // Drain any balls that arrived while fetching a gap
      if (connState.phase === 'LIVE' && liveBuffer.length > 0 && !gapFetchInProgress) {
        const queued = liveBuffer.sort((a, b) => a.seq - b.seq);
        liveBuffer = [];
        for (const item of queued) {
          await sendLiveBall(item);
        }
      }
    };

    const listener: MatchBallListener = (ball: BallEvent) => {
      if (connState.phase === 'CLOSED') return;
      if (connState.phase === 'REPLAYING') {
        liveBuffer.push(ball);
        return;
      }
      void sendLiveBall(ball);
    };

    const chatListener: MatchChatListener = (chatMessage) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, {
        type: 'chat',
        matchId,
        message: chatMessage,
        ts: new Date().toISOString()
      });
    };

    const commentaryListener: MatchCommentaryListener = (commentaryEvent) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, commentaryEvent);
    };

    const wicketListener: MatchWicketListener = (wicketEvent) => {
      // Never emit wicket popups during history replay; only forward live wickets
      if (connState.phase !== 'LIVE' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, wicketEvent);
    };

    const summaryListener: MatchInningsSummaryListener = (summaryEvent) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, summaryEvent);
    };

    const settledListener: MatchSettledListener = (settledEvent) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, settledEvent);
    };

    const matchUpdateListener: MatchUpdateListener = (updateEvent) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, updateEvent);
    };

    const providerHealthListener: ProviderHealthListener = (healthEvent) => {
      if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) return;
      this.sendJson(socket, healthEvent);
    };

    const record: ConnectionRecord = {
      socket,
      matchId,
      listener,
      chatListener,
      commentaryListener,
      wicketListener,
      summaryListener,
      settledListener,
      matchUpdateListener,
      providerHealthListener,
      cleanupDone: false
    };

    this.connections.add(record);
    this.matchCounts.set(matchId, (this.matchCounts.get(matchId) ?? 0) + 1);

    socket.on('close', () => {
      connState.phase = 'CLOSED';
      void this.cleanupConnection(record);
    });

    socket.on('error', () => {
      connState.phase = 'CLOSED';
      void this.cleanupConnection(record);
    });

    socket.on('message', (data: RawData) => {
      const rawText = typeof data === 'string' ? data : data.toString('utf8');
      const parsed = parseClientMessage(rawText);
      if (!parsed) {
        this.sendJson(socket, createWsError('INVALID_MESSAGE', 'Unsupported or invalid client message', matchId));
        return;
      }
      if (parsed.type === 'ping') {
        this.sendJson(socket, { type: 'pong', ts: new Date().toISOString() });
      }
    });

    // CRITICAL: Subscribe to event bus BEFORE querying MongoDB so no event slips between replay and live
    await Promise.all([
      this.eventBus.subscribe(matchId, listener),
      this.eventBus.subscribeChat(matchId, chatListener),
      this.eventBus.subscribeCommentary(matchId, commentaryListener),
      this.eventBus.subscribeWicket(matchId, wicketListener)
    ]);
    this.eventBus.subscribeInningsSummary(matchId, summaryListener);
    this.eventBus.subscribeSettled(matchId, settledListener);
    this.eventBus.subscribeMatchUpdate(matchId, matchUpdateListener);
    this.eventBus.subscribeProviderHealth(providerHealthListener);

    if (socket.readyState !== WebSocket.OPEN) {
      connState.phase = 'CLOSED';
      await this.cleanupConnection(record);
      return;
    }

    const publicMatch = toPublicMatch(matchDoc);
    // Clamp outdated/stale `since` values above the match's persisted seq
    if (since > publicMatch.seq) {
      lastSentSeq = publicMatch.seq;
    }

    const connectedMsg: WsConnectedMessage = {
      type: 'connected',
      matchId,
      match: publicMatch,
      latestSeq: publicMatch.seq,
      authenticated: authResult.authenticated,
      broadcastMode: this.eventBus.getBroadcastMode(),
      ts: new Date().toISOString()
    };
    if (!this.sendJson(socket, connectedMsg)) {
      connState.phase = 'CLOSED';
      await this.cleanupConnection(record);
      return;
    }

    // Replay all missed events from MongoDB in ascending sequence order
    let replayedCount = 0;
    try {
      const missedBalls = await this.fetchRange(matchId, lastSentSeq);
      for (const ball of missedBalls) {
        if (connState.phase === 'CLOSED' || socket.readyState !== WebSocket.OPEN) {
          return;
        }
        if (ball.seq > lastSentSeq) {
          if (!this.sendJson(socket, ball)) {
            connState.phase = 'CLOSED';
            await this.cleanupConnection(record);
            return;
          }
          lastSentSeq = ball.seq;
          replayedCount += 1;
        }
      }

      // Synchronously drain live buffer, deduplicating and gap-filling in order
      while (liveBuffer.length > 0 && connState.phase !== 'CLOSED' && socket.readyState === WebSocket.OPEN) {
        const batch = liveBuffer.sort((a, b) => a.seq - b.seq);
        liveBuffer = [];
        for (const bufferedBall of batch) {
          if (bufferedBall.seq <= lastSentSeq) {
            continue;
          }
          if (bufferedBall.seq > lastSentSeq + 1) {
            const gapBalls = await this.fetchRange(matchId, lastSentSeq, bufferedBall.seq);
            for (const g of gapBalls) {
              if (g.seq > lastSentSeq) {
                if (!this.sendJson(socket, g)) {
                  connState.phase = 'CLOSED';
                  await this.cleanupConnection(record);
                  return;
                }
                lastSentSeq = g.seq;
                replayedCount += 1;
              }
            }
          }
          if (bufferedBall.seq > lastSentSeq) {
            if (!this.sendJson(socket, bufferedBall)) {
              connState.phase = 'CLOSED';
              await this.cleanupConnection(record);
              return;
            }
            lastSentSeq = bufferedBall.seq;
            replayedCount += 1;
          }
        }
      }

      if (connState.phase !== 'CLOSED' && socket.readyState === WebSocket.OPEN) {
        const completeMsg: WsReplayCompleteMessage = {
          type: 'replay_complete',
          matchId,
          sinceSeq: since,
          replayedCount,
          latestSeq: Math.max(publicMatch.seq, lastSentSeq),
          ts: new Date().toISOString()
        };
        this.sendJson(socket, completeMsg);
        connState.phase = 'LIVE';
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to replay missed ball events';
      this.failAndClose(socket, 'REPLAY_FAILED', message, 1011, matchId);
      connState.phase = 'CLOSED';
      await this.cleanupConnection(record);
    }
  }

  private async cleanupConnection(record: ConnectionRecord): Promise<void> {
    if (record.cleanupDone) return;
    record.cleanupDone = true;

    this.connections.delete(record);
    const currentCount = this.matchCounts.get(record.matchId) ?? 0;
    if (currentCount <= 1) {
      this.matchCounts.delete(record.matchId);
    } else {
      this.matchCounts.set(record.matchId, currentCount - 1);
    }

    this.eventBus.unsubscribeInningsSummary(record.matchId, record.summaryListener);
    this.eventBus.unsubscribeSettled(record.matchId, record.settledListener);
    this.eventBus.unsubscribeMatchUpdate(record.matchId, record.matchUpdateListener);
    this.eventBus.unsubscribeProviderHealth(record.providerHealthListener);
    await Promise.all([
      this.eventBus.unsubscribe(record.matchId, record.listener),
      this.eventBus.unsubscribeChat(record.matchId, record.chatListener),
      this.eventBus.unsubscribeCommentary(record.matchId, record.commentaryListener),
      this.eventBus.unsubscribeWicket(record.matchId, record.wicketListener)
    ]);
  }

  public async close(): Promise<void> {
    clearInterval(this.heartbeatTimer);

    const active = [...this.connections];
    for (const record of active) {
      if (record.socket.readyState === WebSocket.OPEN || record.socket.readyState === WebSocket.CONNECTING) {
        record.socket.close(1001, 'Server shutting down');
      }
      await this.cleanupConnection(record);
    }

    await new Promise<void>((resolve) => {
      this.wss.close(() => resolve());
    });
  }
}
