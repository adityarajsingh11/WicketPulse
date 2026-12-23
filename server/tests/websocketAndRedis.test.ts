import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { BallEvent, RedisStatus, WsServerMessage } from '@shared/types';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import type { PubSubMessageHandler, PubSubTransport } from '../src/config/redis.js';
import { BallEventModel } from '../src/models/BallEvent.js';
import { MatchModel } from '../src/models/Match.js';
import { UserModel } from '../src/models/User.js';
import { DEMO_MATCH_ID, DEMO_TEAMS, ensureDemoMatch } from '../src/services/demoFixture.js';
import { stepMatchSimulation } from '../src/services/liveMatchService.js';
import { createInitialInnings } from '../src/services/cricketEngine.js';
import { matchEventBus, MatchEventBus } from '../src/services/matchEventBus.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';

/**
 * Lightweight in-memory Pub/Sub broker implementing the exact PubSubTransport interface
 * so multi-instance Redis fan-out and failure scenarios are tested deterministically.
 */
class InMemoryPubSubBroker {
  private readonly channels = new Map<string, Set<PubSubMessageHandler>>();
  public available = true;

  public createTransport(name: string): PubSubTransport {
    const subscribed = new Set<string>();
    const handlers = new Set<PubSubMessageHandler>();
    const broker = this;

    const router: PubSubMessageHandler = (channel, message) => {
      if (!subscribed.has(channel)) return;
      for (const h of handlers) {
        h(channel, message);
      }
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
        for (const target of targets) {
          target(channel, message);
        }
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
          error: broker.available ? null : 'Broker unavailable'
        };
      }
    };
  }
}

const TEST_JWT_SECRET = 'test-only-phase4-ws-jwt-secret-key-1234567890';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN: '1h',
  DEMO_SIM_AUTOSTART: 'false'
});

function createWsCollector(url: string): {
  socket: WebSocket;
  messages: WsServerMessage[];
  waitForOpen: () => Promise<void>;
  waitForMessage: (predicate: (msg: WsServerMessage) => boolean, timeoutMs?: number) => Promise<WsServerMessage>;
  waitForClose: (timeoutMs?: number) => Promise<number>;
  close: () => Promise<void>;
} {
  const socket = new WebSocket(url);
  const messages: WsServerMessage[] = [];
  const waiters: Array<{
    predicate: (msg: WsServerMessage) => boolean;
    resolve: (msg: WsServerMessage) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  socket.on('message', (data) => {
    const msg = JSON.parse(data.toString('utf8')) as WsServerMessage;
    messages.push(msg);

    for (let i = waiters.length - 1; i >= 0; i--) {
      const waiter = waiters[i]!;
      if (waiter.predicate(msg)) {
        clearTimeout(waiter.timer);
        waiters.splice(i, 1);
        waiter.resolve(msg);
      }
    }
  });

  return {
    socket,
    messages,
    waitForOpen: () =>
      new Promise<void>((resolve, reject) => {
        if (socket.readyState === WebSocket.OPEN) {
          resolve();
          return;
        }
        socket.once('open', () => resolve());
        socket.once('error', (err) => reject(err));
      }),
    waitForMessage: (predicate, timeoutMs = 4000) => {
      const existing = messages.find(predicate);
      if (existing) {
        return Promise.resolve(existing);
      }
      return new Promise<WsServerMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Timed out waiting for WS message. Received: ${JSON.stringify(messages)}`));
        }, timeoutMs);
        waiters.push({ predicate, resolve, reject, timer });
      });
    },
    waitForClose: (timeoutMs = 4000) =>
      new Promise<number>((resolve, reject) => {
        if (socket.readyState === WebSocket.CLOSED) {
          resolve(1000);
          return;
        }
        const timer = setTimeout(() => reject(new Error('Timed out waiting for WS close')), timeoutMs);
        socket.once('close', (code) => {
          clearTimeout(timer);
          resolve(code);
        });
      }),
    close: () =>
      new Promise<void>((resolve) => {
        if (socket.readyState === WebSocket.CLOSED) {
          resolve();
          return;
        }
        socket.once('close', () => resolve());
        socket.close(1000, 'test complete');
      })
  };
}

async function seedSecondMatch(id = 'match-2'): Promise<void> {
  await MatchModel.create({
    _id: id,
    title: 'Second Live Match',
    format: 'T5',
    oversLimit: 5,
    status: 'LIVE',
    venue: 'Test Ground',
    startTime: new Date(),
    cycle: 1,
    teams: DEMO_TEAMS,
    toss: { winnerCode: 'IND', decision: 'BAT' },
    currentInnings: 1,
    innings: [createInitialInnings(1, DEMO_TEAMS[0], DEMO_TEAMS[1])],
    seq: 0,
    version: 0,
    resultText: null
  });
}

describe('Phase 4: WebSocket Streaming & Redis Pub/Sub', () => {
  let mongod: MongoMemoryServer;
  let httpServer: http.Server;
  let wsServer: WicketPulseWsServer;
  let baseHttpUrl = '';
  let baseWsUrl = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([UserModel.init(), MatchModel.init(), BallEventModel.init()]);

    const app = createApp(testEnv);
    httpServer = http.createServer(app);
    wsServer = new WicketPulseWsServer(httpServer, { env: testEnv, eventBus: matchEventBus });

    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as AddressInfo).port;
    baseHttpUrl = `http://localhost:${port}`;
    baseWsUrl = `ws://localhost:${port}/ws`;
  }, 60000);

  afterAll(async () => {
    matchEventBus.clear();
    await wsServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    matchEventBus.clear();
    matchEventBus.attachTransport(null);
    await Promise.all([
      UserModel.deleteMany({}),
      MatchModel.deleteMany({}),
      BallEventModel.deleteMany({})
    ]);
  });

  it('connects, sends connected + replay_complete, supports ping/pong, and rejects invalid client frames', async () => {
    await ensureDemoMatch();
    const client = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);

    try {
      const connected = await client.waitForMessage((m) => m.type === 'connected');
      expect(connected.type).toBe('connected');
      if (connected.type === 'connected') {
        expect(connected.matchId).toBe(DEMO_MATCH_ID);
        expect(connected.latestSeq).toBe(0);
        expect(connected.authenticated).toBe(false);
        expect(connected.broadcastMode).toBe('local_fallback');
      }

      const complete = await client.waitForMessage((m) => m.type === 'replay_complete');
      expect(complete.type).toBe('replay_complete');
      if (complete.type === 'replay_complete') {
        expect(complete.replayedCount).toBe(0);
      }

      client.socket.send(JSON.stringify({ type: 'ping' }));
      const pong = await client.waitForMessage((m) => m.type === 'pong');
      expect(pong.type).toBe('pong');

      client.socket.send('not-json');
      const err = await client.waitForMessage((m) => m.type === 'error');
      expect(err.type).toBe('error');
      if (err.type === 'error') {
        expect(err.code).toBe('INVALID_MESSAGE');
      }
    } finally {
      await client.close();
    }
  });

  it('broadcasts live persisted balls to multiple clients in the same match and isolates other matches', async () => {
    await ensureDemoMatch();
    await seedSecondMatch('match-2');

    const demoClient1 = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);
    const demoClient2 = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);
    const otherClient = createWsCollector(`${baseWsUrl}?matchId=match-2&since=0`);

    try {
      await Promise.all([
        demoClient1.waitForMessage((m) => m.type === 'replay_complete'),
        demoClient2.waitForMessage((m) => m.type === 'replay_complete'),
        otherClient.waitForMessage((m) => m.type === 'replay_complete')
      ]);

      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 6, extraType: 'NONE' } });

      const c1Ball2 = await demoClient1.waitForMessage((m) => m.type === 'ball' && m.seq === 2);
      const c2Ball2 = await demoClient2.waitForMessage((m) => m.type === 'ball' && m.seq === 2);

      expect(c1Ball2.type).toBe('ball');
      expect(c2Ball2.type).toBe('ball');

      // Persist-before-broadcast check: ball 2 MUST exist in MongoDB when received over WS
      const persisted = await BallEventModel.findOne({ matchId: DEMO_MATCH_ID, seq: 2 }).lean();
      expect(persisted).not.toBeNull();
      expect(persisted?.runsBat).toBe(6);

      // Both clients received exact ordered seqs [1, 2]
      const c1Seqs = demoClient1.messages
        .filter((m): m is BallEvent => m.type === 'ball')
        .map((b) => b.seq);
      const c2Seqs = demoClient2.messages
        .filter((m): m is BallEvent => m.type === 'ball')
        .map((b) => b.seq);
      expect(c1Seqs).toStrictEqual([1, 2]);
      expect(c2Seqs).toStrictEqual([1, 2]);

      // Other match client MUST NOT receive demo match balls
      const otherBalls = otherClient.messages.filter((m) => m.type === 'ball');
      expect(otherBalls).toHaveLength(0);
    } finally {
      await Promise.all([demoClient1.close(), demoClient2.close(), otherClient.close()]);
    }
  });

  it('replays missed balls on reconnect in ascending order and deduplicates live overlaps', async () => {
    await ensureDemoMatch();

    // Client connects and receives ball 1
    const firstConn = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);
    await firstConn.waitForMessage((m) => m.type === 'replay_complete');
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 1, extraType: 'NONE' } });
    await firstConn.waitForMessage((m) => m.type === 'ball' && m.seq === 1);
    await firstConn.close();

    // Simulate balls 2 and 3 while client is disconnected
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 2, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });

    // Reconnect from since=1 -> must replay [2, 3], send replay_complete, then stream live [4]
    const secondConn = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=1`);
    try {
      const complete = await secondConn.waitForMessage((m) => m.type === 'replay_complete');
      expect(complete.type).toBe('replay_complete');
      if (complete.type === 'replay_complete') {
        expect(complete.replayedCount).toBe(2);
        expect(complete.sinceSeq).toBe(1);
      }

      // Trigger live ball 4 AND re-publish duplicate ball 3 (must be ignored)
      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 6, extraType: 'NONE' } });
      const dupBall3 = await BallEventModel.findOne({ matchId: DEMO_MATCH_ID, seq: 3 }).lean();
      if (dupBall3) {
        await matchEventBus.publishBallEvent({
          type: 'ball',
          matchId: DEMO_MATCH_ID,
          seq: 3,
          cycle: dupBall3.cycle,
          innings: dupBall3.innings,
          over: dupBall3.over,
          ballInOver: dupBall3.ballInOver,
          isLegalDelivery: dupBall3.isLegalDelivery,
          runsBat: dupBall3.runsBat,
          runsExtra: dupBall3.runsExtra,
          extraType: dupBall3.extraType,
          runsTotal: dupBall3.runsTotal,
          wicket: dupBall3.wicket,
          score: dupBall3.score,
          batter: dupBall3.batter,
          bowler: dupBall3.bowler,
          commentary: null,
          commentaryStatus: 'pending',
          commentarySource: null,
          isAiGenerated: false,
          ts: dupBall3.ts.toISOString()
        });
      }

      await secondConn.waitForMessage((m) => m.type === 'ball' && m.seq === 4);

      const receivedSeqs = secondConn.messages
        .filter((m): m is BallEvent => m.type === 'ball')
        .map((b) => b.seq);
      expect(receivedSeqs).toStrictEqual([2, 3, 4]);
    } finally {
      await secondConn.close();
    }
  });

  it('handles outdated since > latestSeq cleanly without errors', async () => {
    await ensureDemoMatch();
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 1, extraType: 'NONE' } });

    const client = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=999`);
    try {
      const complete = await client.waitForMessage((m) => m.type === 'replay_complete');
      expect(complete.type).toBe('replay_complete');
      if (complete.type === 'replay_complete') {
        expect(complete.replayedCount).toBe(0);
        expect(complete.latestSeq).toBe(1);
      }
    } finally {
      await client.close();
    }
  });

  it('rejects invalid query params, unknown matches, and invalid JWT tokens with structured error frames', async () => {
    await ensureDemoMatch();

    const missingMatch = createWsCollector(`${baseWsUrl}?since=0`);
    const err1 = await missingMatch.waitForMessage((m) => m.type === 'error');
    expect(err1.type).toBe('error');
    if (err1.type === 'error') expect(err1.code).toBe('INVALID_PARAMS');
    expect(await missingMatch.waitForClose()).toBe(1008);

    const badSince = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=-5`);
    const err2 = await badSince.waitForMessage((m) => m.type === 'error');
    expect(err2.type).toBe('error');
    if (err2.type === 'error') expect(err2.code).toBe('INVALID_PARAMS');
    expect(await badSince.waitForClose()).toBe(1008);

    const unknownMatch = createWsCollector(`${baseWsUrl}?matchId=does-not-exist&since=0`);
    const err3 = await unknownMatch.waitForMessage((m) => m.type === 'error');
    expect(err3.type).toBe('error');
    if (err3.type === 'error') expect(err3.code).toBe('MATCH_NOT_FOUND');
    expect(await unknownMatch.waitForClose()).toBe(1008);

    const badToken = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0&token=invalid.jwt`);
    const err4 = await badToken.waitForMessage((m) => m.type === 'error');
    expect(err4.type).toBe('error');
    if (err4.type === 'error') expect(err4.code).toBe('INVALID_TOKEN');
    expect(await badToken.waitForClose()).toBe(1008);

    // Valid token sets authenticated: true
    const signupRes = await request(baseHttpUrl).post('/api/auth/signup').send({
      name: 'WS Authenticated Fan',
      email: 'wsfan@example.com',
      password: 'StrongPassword123!'
    });
    const authClient = createWsCollector(
      `${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0&token=${signupRes.body.token as string}`
    );
    try {
      const connected = await authClient.waitForMessage((m) => m.type === 'connected');
      expect(connected.type).toBe('connected');
      if (connected.type === 'connected') {
        expect(connected.authenticated).toBe(true);
      }
    } finally {
      await authClient.close();
    }
  });

  it('distributes events across two separate backend instances via Pub/Sub and falls back safely when Redis is unavailable', async () => {
    await ensureDemoMatch();
    const broker = new InMemoryPubSubBroker();

    const busA = new MatchEventBus('instance-A');
    const busB = new MatchEventBus('instance-B');
    const transportA = broker.createTransport('A');
    const transportB = broker.createTransport('B');
    busA.attachTransport(transportA);
    busB.attachTransport(transportB);

    const serverB = http.createServer();
    const wsServerB = new WicketPulseWsServer(serverB, { env: testEnv, eventBus: busB });
    await new Promise<void>((resolve) => serverB.listen(0, resolve));
    const portB = (serverB.address() as AddressInfo).port;

    const clientOnB = createWsCollector(`ws://localhost:${portB}/ws?matchId=${DEMO_MATCH_ID}&since=0`);

    try {
      await clientOnB.waitForMessage((m) => m.type === 'replay_complete');

      // Instance A publishes persisted ball -> Instance B's WS client receives it via Pub/Sub
      const fakeBall: BallEvent = {
        type: 'ball',
        matchId: DEMO_MATCH_ID,
        seq: 1,
        cycle: 1,
        innings: 1,
        over: 1,
        ballInOver: 1,
        isLegalDelivery: true,
        runsBat: 4,
        runsExtra: 0,
        extraType: 'NONE',
        runsTotal: 4,
        wicket: null,
        score: { runs: 4, wickets: 0, overs: '0.1', legalBalls: 1 },
        batter: 'R. Sharma',
        bowler: 'M. Starc',
        commentary: null,
        commentaryStatus: 'pending',
        commentarySource: null,
        isAiGenerated: false,
        ts: new Date().toISOString()
      };

      const modeOnline = await busA.publishBallEvent(fakeBall);
      expect(modeOnline).toBe('redis_pubsub');

      const delivered = await clientOnB.waitForMessage((m) => m.type === 'ball' && m.seq === 1);
      expect(delivered.type).toBe('ball');

      // Duplicate publish on Instance A must NOT duplicate on Instance B
      await busA.publishBallEvent(fakeBall);
      await new Promise((r) => setTimeout(r, 50));
      const ballMsgs = clientOnB.messages.filter((m) => m.type === 'ball');
      expect(ballMsgs).toHaveLength(1);

      // Simulate Redis outage -> Instance A falls back cleanly to local_fallback without throwing
      broker.available = false;
      const modeOffline = await busA.publishBallEvent({ ...fakeBall, seq: 2 });
      expect(modeOffline).toBe('local_fallback');
    } finally {
      await clientOnB.close();
      await wsServerB.close();
      await new Promise<void>((resolve) => serverB.close(() => resolve()));
      await transportA.disconnect();
      await transportB.disconnect();
    }
  });

  it('preserves GET /api/health exact { status: "ok" } and REST balls endpoint', async () => {
    await ensureDemoMatch();
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 2, extraType: 'NONE' } });

    const healthRes = await request(baseHttpUrl).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toStrictEqual({ status: 'ok' });

    const ballsRes = await request(baseHttpUrl).get(`/api/matches/${DEMO_MATCH_ID}/balls?since=0`);
    expect(ballsRes.status).toBe(200);
    expect(Object.keys(ballsRes.body as Record<string, unknown>)).toStrictEqual(['balls']);
    expect(ballsRes.body.balls).toHaveLength(1);
  });
});
