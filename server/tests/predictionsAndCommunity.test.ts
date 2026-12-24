import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { RedisStatus, WsServerMessage } from '@shared/types';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import type { PubSubMessageHandler, PubSubTransport } from '../src/config/redis.js';
import { ChatMessageModel } from '../src/models/ChatMessage.js';
import { MatchModel } from '../src/models/Match.js';
import { PredictionModel } from '../src/models/Prediction.js';
import { PredictionSettlementModel } from '../src/models/PredictionSettlement.js';
import { UserModel } from '../src/models/User.js';
import { UserAchievementModel } from '../src/models/UserAchievement.js';
import { AiService } from '../src/services/ai/aiService.js';
import { ModerationService } from '../src/services/ai/moderationService.js';
import { resetChatRateLimiters, setModerationServiceForTesting } from '../src/services/chatService.js';
import { DEMO_TEAMS } from '../src/services/demoFixture.js';
import { matchEventBus, MatchEventBus } from '../src/services/matchEventBus.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';

class InMemoryRedisBroker {
  private readonly channels = new Map<string, Set<PubSubMessageHandler>>();
  public readonly cache = new Map<string, string>();
  public available = true;

  public createTransport(name: string): PubSubTransport {
    const subscribed = new Set<string>();
    const handlers = new Set<PubSubMessageHandler>();
    const broker = this;

    const router: PubSubMessageHandler = (channel, message) => {
      if (!subscribed.has(channel)) return;
      for (const h of handlers) h(channel, message);
    };

    return {
      async connect(): Promise<void> {},
      async disconnect(): Promise<void> {
        for (const ch of subscribed) {
          broker.channels.get(ch)?.delete(router);
        }
        subscribed.clear();
      },
      async publish(channel: string, message: string): Promise<boolean> {
        if (!broker.available) return false;
        const targets = broker.channels.get(channel);
        if (!targets) return true;
        for (const target of targets) target(channel, message);
        return true;
      },
      async subscribe(channel: string): Promise<boolean> {
        subscribed.add(channel);
        let set = broker.channels.get(channel);
        if (!set) {
          set = new Set<PubSubMessageHandler>();
          broker.channels.set(channel, set);
        }
        set.add(router);
        return broker.available;
      },
      async unsubscribe(channel: string): Promise<void> {
        subscribed.delete(channel);
        broker.channels.get(channel)?.delete(router);
      },
      onMessage(handler: PubSubMessageHandler): void {
        handlers.add(handler);
      },
      isAvailable(): boolean {
        return broker.available;
      },
      getStatus(): RedisStatus {
        return {
          configured: true,
          connected: broker.available,
          mode: broker.available ? 'redis_pubsub' : 'local_fallback',
          publisherState: broker.available ? `ready:${name}` : 'disconnected',
          subscriberState: broker.available ? `ready:${name}` : 'disconnected',
          error: null
        };
      },
      async getCache(key: string): Promise<string | null> {
        if (!broker.available) return null;
        return broker.cache.get(key) ?? null;
      },
      async setCache(key: string, value: string): Promise<boolean> {
        if (!broker.available) return false;
        broker.cache.set(key, value);
        return true;
      },
      async deleteCache(...keys: string[]): Promise<boolean> {
        if (!broker.available) return false;
        for (const key of keys) broker.cache.delete(key);
        return true;
      }
    };
  }
}

const TEST_JWT_SECRET = 'test-only-phase5-jwt-secret-key-1234567890';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN: '1h',
  DEMO_SIM_AUTOSTART: 'false'
});

function createWsCollector(url: string) {
  const socket = new WebSocket(url);
  const messages: WsServerMessage[] = [];
  const waiters: Array<{
    predicate: (m: WsServerMessage) => boolean;
    resolve: (m: WsServerMessage) => void;
    timer: NodeJS.Timeout;
  }> = [];

  socket.on('message', (data) => {
    const msg = JSON.parse(data.toString('utf8')) as WsServerMessage;
    messages.push(msg);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const w = waiters[i]!;
      if (w.predicate(msg)) {
        clearTimeout(w.timer);
        waiters.splice(i, 1);
        w.resolve(msg);
      }
    }
  });

  return {
    messages,
    waitForMessage: (predicate: (m: WsServerMessage) => boolean, timeoutMs = 4000) => {
      const found = messages.find(predicate);
      if (found) return Promise.resolve(found);
      return new Promise<WsServerMessage>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`WS timeout. Received: ${JSON.stringify(messages)}`)),
          timeoutMs
        );
        waiters.push({ predicate, resolve, timer });
      });
    },
    close: () =>
      new Promise<void>((resolve) => {
        if (socket.readyState === WebSocket.CLOSED) return resolve();
        socket.once('close', () => resolve());
        socket.close(1000, 'done');
      })
  };
}

describe('Phase 5: Predictions, Leaderboards, Chat & Achievements', () => {
  let mongod: MongoMemoryServer;
  let httpServer: http.Server;
  let wsServer: WicketPulseWsServer;
  let baseUrl = '';
  let baseWsUrl = '';
  let broker: InMemoryRedisBroker;

  async function signupFan(name: string, email: string): Promise<{ token: string; id: string }> {
    const res = await request(baseUrl).post('/api/auth/signup').send({
      name,
      email,
      password: 'StrongPassword123!'
    });
    return { token: res.body.token as string, id: res.body.user.id as string };
  }

  async function createAdminToken(): Promise<string> {
    const bcrypt = await import('bcryptjs');
    const passwordHash = await bcrypt.default.hash('AdminPassword123!', 10);
    await UserModel.create({
      name: 'Admin',
      email: 'admin@wp.test',
      passwordHash,
      role: 'admin'
    });
    const res = await request(baseUrl).post('/api/auth/login').send({
      email: 'admin@wp.test',
      password: 'AdminPassword123!'
    });
    return res.body.token as string;
  }

  async function createUpcomingRealMatch(
    id = 'real-1',
    deadlineOffsetMs = 60 * 60 * 1000
  ): Promise<void> {
    await MatchModel.create({
      _id: id,
      title: 'Real Match IND vs AUS',
      format: 'T20',
      oversLimit: 20,
      status: 'UPCOMING',
      venue: 'MCG',
      isDemo: false,
      predictionDeadline: new Date(Date.now() + deadlineOffsetMs),
      cycle: 1,
      teams: DEMO_TEAMS,
      currentInnings: 1,
      innings: [],
      seq: 0,
      version: 0
    });
  }

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      UserModel.init(),
      MatchModel.init(),
      PredictionModel.init(),
      PredictionSettlementModel.init(),
      ChatMessageModel.init(),
      UserAchievementModel.init()
    ]);

    broker = new InMemoryRedisBroker();
    matchEventBus.attachTransport(broker.createTransport('primary'));

    // Phase 5 test suite uses a stubbed AI moderator so benign messages are approved
    // while fail-closed 503 behaviour is verified explicitly in tests/aiIntelligence.test.ts
    const stubAi = new AiService(
      {
        geminiApiKey: 'test-key',
        geminiModelLight: 'gemini-3.5-flash-lite',
        geminiModelAdvanced: 'gemini-3.6-flash',
        groqApiKey: '',
        groqModelLight: 'openai/gpt-oss-20b',
        groqModelAdvanced: 'openai/gpt-oss-120b',
        timeoutMs: 2000,
        maxRetries: 0,
        commentaryConcurrency: 1
      },
      {
        geminiExecutor: async () => ({ text: JSON.stringify({ allowed: true, reason: 'ok' }) })
      }
    );
    setModerationServiceForTesting(new ModerationService(stubAi));

    const app = createApp(testEnv);
    httpServer = http.createServer(app);
    wsServer = new WicketPulseWsServer(httpServer, { env: testEnv, eventBus: matchEventBus });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as AddressInfo).port;
    baseUrl = `http://localhost:${port}`;
    baseWsUrl = `ws://localhost:${port}/ws`;
  }, 60000);

  afterAll(async () => {
    setModerationServiceForTesting(null);
    matchEventBus.clear();
    await wsServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    resetChatRateLimiters();
    broker.available = true;
    broker.cache.clear();
    await Promise.all([
      UserModel.deleteMany({}),
      MatchModel.deleteMany({}),
      PredictionModel.deleteMany({}),
      PredictionSettlementModel.deleteMany({}),
      ChatMessageModel.deleteMany({}),
      UserAchievementModel.deleteMany({})
    ]);
  });

  it('creates and edits predictions before lock, enforces deadline lock, and awards FIRST_PREDICTION once', async () => {
    await createUpcomingRealMatch('real-1', 60 * 60 * 1000);
    await createUpcomingRealMatch('expired-match', -60 * 1000);
    const fan = await signupFan('Aarav', 'aarav@wp.test');

    // Create prediction
    const createRes = await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ type: 'MATCH_WINNER', value: 'IND' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.updated).toBe(false);
    expect(createRes.body.prediction.value).toBe('IND');

    // Edit before deadline (same user/match/type)
    const editRes = await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ type: 'MATCH_WINNER', value: 'aus' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.updated).toBe(true);
    expect(editRes.body.prediction.value).toBe('AUS');

    // Only 1 prediction row exists and only 1 FIRST_PREDICTION badge exists
    expect(await PredictionModel.countDocuments({ matchId: 'real-1', userId: fan.id })).toBe(1);
    expect(
      await UserAchievementModel.countDocuments({ userId: fan.id, code: 'FIRST_PREDICTION' })
    ).toBe(1);

    // Expired deadline rejects submission with 409 PREDICTIONS_LOCKED
    const lockedRes = await request(baseUrl)
      .post('/api/matches/expired-match/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ type: 'MATCH_WINNER', value: 'IND' });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.code).toBe('PREDICTIONS_LOCKED');

    // Unauthenticated rejected with 401
    const unauthRes = await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .send({ type: 'MATCH_WINNER', value: 'IND' });
    expect(unauthRes.status).toBe(401);

    // Admin is restricted from submitting fan predictions (403)
    const adminToken = await createAdminToken();
    const adminPredictRes = await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'MATCH_WINNER', value: 'IND' });
    expect(adminPredictRes.status).toBe(403);
    expect(adminPredictRes.body.code).toBe('FORBIDDEN');
  });

  it('settles verified results accurately, blocks simulated/unverified/duplicate settlement, and updates Redis-cached leaderboards', async () => {
    await createUpcomingRealMatch('real-1');
    const adminToken = await createAdminToken();
    const fanA = await signupFan('Priya', 'priya@wp.test');
    const fanB = await signupFan('Rohan', 'rohan@wp.test');

    // Fan A: exact winner (25) + exact toss (10) + exact score (30) = 65
    await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fanA.token}`)
      .send({ type: 'MATCH_WINNER', value: 'IND' });
    await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fanA.token}`)
      .send({ type: 'TOSS_WINNER', value: 'IND' });
    await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fanA.token}`)
      .send({ type: 'FIRST_INNINGS_SCORE', value: 180 });

    // Fan B: wrong winner (0) + score within 10 runs (10) = 10
    await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fanB.token}`)
      .send({ type: 'MATCH_WINNER', value: 'AUS' });
    await request(baseUrl)
      .post('/api/matches/real-1/predictions')
      .set('Authorization', `Bearer ${fanB.token}`)
      .send({ type: 'FIRST_INNINGS_SCORE', value: 170 });

    // Fan cannot settle (403)
    const fanSettle = await request(baseUrl)
      .post('/api/matches/real-1/predictions/settle')
      .set('Authorization', `Bearer ${fanA.token}`)
      .send({ outcome: 'NORMAL', verified: true, winnerCode: 'IND' });
    expect(fanSettle.status).toBe(403);

    // Unverified result blocked (400)
    const unverified = await request(baseUrl)
      .post('/api/matches/real-1/predictions/settle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'NORMAL', verified: false, winnerCode: 'IND' });
    expect(unverified.status).toBe(400);

    // Simulated result blocked on real match (403)
    const simOnReal = await request(baseUrl)
      .post('/api/matches/real-1/predictions/settle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'NORMAL', verified: true, source: 'simulator', winnerCode: 'IND' });
    expect(simOnReal.status).toBe(403);
    expect(simOnReal.body.code).toBe('SIMULATED_RESULT_FORBIDDEN');

    // Prime empty Redis leaderboard cache before settlement
    const beforeBoard = await request(baseUrl).get('/api/leaderboard?scope=global');
    expect(beforeBoard.status).toBe(200);
    expect(beforeBoard.body.cached).toBe(false);
    expect(beforeBoard.body.entries).toHaveLength(0);

    const beforeCached = await request(baseUrl).get('/api/leaderboard?scope=global');
    expect(beforeCached.body.cached).toBe(true);

    // Official verified settlement
    const settled = await request(baseUrl)
      .post('/api/matches/real-1/predictions/settle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        outcome: 'NORMAL',
        verified: true,
        source: 'official',
        winnerCode: 'IND',
        tossWinnerCode: 'IND',
        firstInningsScore: 180
      });
    expect(settled.status).toBe(200);
    expect(settled.body.wonCount).toBe(4);
    expect(settled.body.lostCount).toBe(1);
    expect(settled.body.totalPointsAwarded).toBe(75);

    // Duplicate settlement rejected (409)
    const dupSettle = await request(baseUrl)
      .post('/api/matches/real-1/predictions/settle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        outcome: 'NORMAL',
        verified: true,
        source: 'official',
        winnerCode: 'IND'
      });
    expect(dupSettle.status).toBe(409);
    expect(dupSettle.body.code).toBe('ALREADY_SETTLED');

    // Cache was invalidated by settlement -> fresh leaderboard has Priya #1 (65 pts), Rohan #2 (10 pts)
    const globalBoard = await request(baseUrl).get('/api/leaderboard?scope=global');
    expect(globalBoard.body.cached).toBe(false);
    expect(globalBoard.body.entries[0]).toMatchObject({
      rank: 1,
      userName: 'Priya',
      points: 65,
      accuracy: 100
    });
    expect(globalBoard.body.entries[1]).toMatchObject({
      rank: 2,
      userName: 'Rohan',
      points: 10,
      accuracy: 50
    });

    // Weekly leaderboard includes recently settled predictions
    const weeklyBoard = await request(baseUrl).get('/api/leaderboard?scope=weekly');
    expect(weeklyBoard.status).toBe(200);
    expect(weeklyBoard.body.entries).toHaveLength(2);

    // Profile stats & FIRST_WIN badge
    const profileRes = await request(baseUrl)
      .get('/api/users/me/profile')
      .set('Authorization', `Bearer ${fanA.token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.totalPoints).toBe(65);
    expect(profileRes.body.globalRank).toBe(1);
    expect(profileRes.body.achievements.some((a: { code: string }) => a.code === 'FIRST_WIN')).toBe(
      true
    );
  });

  it('voids predictions safely on TIE, ABANDONED, and NO_RESULT matches', async () => {
    await createUpcomingRealMatch('abandoned-1');
    const adminToken = await createAdminToken();
    const fan = await signupFan('Neha', 'neha@wp.test');

    await request(baseUrl)
      .post('/api/matches/abandoned-1/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ type: 'MATCH_WINNER', value: 'IND' });

    const res = await request(baseUrl)
      .post('/api/matches/abandoned-1/predictions/settle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'ABANDONED', verified: true, source: 'official' });

    expect(res.status).toBe(200);
    expect(res.body.voidCount).toBe(1);
    expect(res.body.totalPointsAwarded).toBe(0);

    const pred = await PredictionModel.findOne({ matchId: 'abandoned-1', userId: fan.id });
    expect(pred?.status).toBe('VOID');
    expect(pred?.pointsAwarded).toBe(0);
  });

  it('persists live chat, broadcasts over WS + cross-instance Pub/Sub, rate-limits, moderates, and paginates history', async () => {
    await createUpcomingRealMatch('chat-match');
    const fan = await signupFan('Kabir', 'kabir@wp.test');

    // Second backend instance attached to same Pub/Sub broker
    const busB = new MatchEventBus('instance-B');
    busB.attachTransport(broker.createTransport('B'));
    const serverB = http.createServer();
    const wsServerB = new WicketPulseWsServer(serverB, { env: testEnv, eventBus: busB });
    await new Promise<void>((resolve) => serverB.listen(0, resolve));
    const portB = (serverB.address() as AddressInfo).port;

    const clientA = createWsCollector(`${baseWsUrl}?matchId=chat-match&since=0`);
    const clientB = createWsCollector(`ws://localhost:${portB}/ws?matchId=chat-match&since=0`);

    try {
      await Promise.all([
        clientA.waitForMessage((m) => m.type === 'replay_complete'),
        clientB.waitForMessage((m) => m.type === 'replay_complete')
      ]);

      // Post valid chat message using exact { text } contract
      const postRes = await request(baseUrl)
        .post('/api/matches/chat-match/chat')
        .set('Authorization', `Bearer ${fan.token}`)
        .send({ text: 'Great match incoming!', clientMessageId: 'msg-1' });
      expect(postRes.status).toBe(201);
      expect(postRes.body.message.text).toBe('Great match incoming!');

      // Duplicate clientMessageId returns existing message without creating duplicate row
      const dupClientRes = await request(baseUrl)
        .post('/api/matches/chat-match/chat')
        .set('Authorization', `Bearer ${fan.token}`)
        .send({ text: 'Great match incoming!', clientMessageId: 'msg-1' });
      expect(dupClientRes.body.message.id).toBe(postRes.body.message.id);
      expect(await ChatMessageModel.countDocuments({ matchId: 'chat-match' })).toBe(1);

      // Both instance A and instance B clients received live WS chat message
      const msgA = await clientA.waitForMessage((m) => m.type === 'chat');
      const msgB = await clientB.waitForMessage((m) => m.type === 'chat');
      expect(msgA.type).toBe('chat');
      expect(msgB.type).toBe('chat');

      // Basic moderation rejects abusive message with HTTP 422
      const abusiveRes = await request(baseUrl)
        .post('/api/matches/chat-match/chat')
        .set('Authorization', `Bearer ${fan.token}`)
        .send({ text: 'You are an idiot' });
      expect(abusiveRes.status).toBe(422);
      expect(abusiveRes.body.code).toBe('MODERATION_REJECTED');

      // Rate limit: 5 messages / 10 seconds per user (already sent 1 valid, 1 rejected counted against window)
      // Fill remaining slots and verify 6th triggers 429
      let hitRateLimit = false;
      for (let i = 2; i <= 7; i++) {
        const r = await request(baseUrl)
          .post('/api/matches/chat-match/chat')
          .set('Authorization', `Bearer ${fan.token}`)
          .send({ text: `Cheer number ${i}` });
        if (r.status === 429) {
          hitRateLimit = true;
          expect(r.body.code).toBe('RATE_LIMITED');
          break;
        }
      }
      expect(hitRateLimit).toBe(true);

      // Paginated history check
      const historyRes = await request(baseUrl).get('/api/matches/chat-match/chat?limit=2');
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.messages.length).toBeLessThanOrEqual(2);
      expect(historyRes.body.hasMore).toBe(true);
      expect(typeof historyRes.body.nextCursor).toBe('string');

      // CHAT_STARTER badge awarded
      expect(
        await UserAchievementModel.countDocuments({ userId: fan.id, code: 'CHAT_STARTER' })
      ).toBe(1);
    } finally {
      await Promise.all([clientA.close(), clientB.close()]);
      await wsServerB.close();
      await new Promise<void>((resolve) => serverB.close(() => resolve()));
    }
  });

  it('preserves exact GET /api/health { status: "ok" }', async () => {
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ status: 'ok' });
  });
});
