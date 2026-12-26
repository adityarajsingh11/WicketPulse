
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { WicketAlertEvent, WsServerMessage } from '../../shared/types/index.js';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { BallEventModel } from '../src/models/BallEvent.js';
import { MatchModel } from '../src/models/Match.js';
import { PushSubscriptionModel } from '../src/models/PushSubscription.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from '../src/services/demoFixture.js';
import { stepMatchSimulation } from '../src/services/liveMatchService.js';
import { matchEventBus } from '../src/services/matchEventBus.js';
import { PushNotificationService } from '../src/services/pushService.js';
import {
  buildWicketAlertEvent,
  setPushServiceForTesting
} from '../src/services/wicketNotificationService.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-only-wicket-notif-jwt-secret-1234567890',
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

describe('Wicket Notification System', () => {
  let mongod: MongoMemoryServer;
  let httpServer: http.Server;
  let wsServer: WicketPulseWsServer;
  let baseUrl = '';
  let baseWsUrl = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    await Promise.all([
      MatchModel.init(),
      BallEventModel.init(),
      PushSubscriptionModel.init()
    ]);

    const app = createApp(testEnv);
    httpServer = http.createServer(app);

    wsServer = new WicketPulseWsServer(httpServer, {
      env: testEnv,
      eventBus: matchEventBus
    });

    await new Promise<void>((resolve) => httpServer.listen(0, resolve));

    const port = (httpServer.address() as AddressInfo).port;
    baseUrl = `http://localhost:${port}`;
    baseWsUrl = `ws://localhost:${port}/ws`;
  }, 60000);

  afterAll(async () => {
    setPushServiceForTesting(null);
    matchEventBus.clear();

    await wsServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));

    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    setPushServiceForTesting(null);
    matchEventBus.clear();

    await Promise.all([
      MatchModel.deleteMany({}),
      BallEventModel.deleteMany({}),
      PushSubscriptionModel.deleteMany({})
    ]);
  });

  it('broadcasts live wicket event over WS, ignores non-wickets, deduplicates duplicates, and never replays old wickets on reconnect', async () => {
    await ensureDemoMatch();

    const client = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);
    await client.waitForMessage((m) => m.type === 'replay_complete');

    // Non-wicket ball should NOT emit a wicket alert
    const nonWicket = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 4, extraType: 'NONE' }
    });

    await client.waitForMessage((m) => m.type === 'ball' && m.seq === nonWicket.ballEvent.seq);
    expect(client.messages.filter((m) => m.type === 'wicket')).toHaveLength(0);

    // Wicket ball SHOULD emit a live wicket alert
    const wicketStep = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 0, extraType: 'NONE', wicket: { kind: 'BOWLED' } }
    });

    const wicketMsg = (await client.waitForMessage(
      (m) => m.type === 'wicket' && m.seq === wicketStep.ballEvent.seq
    )) as WicketAlertEvent;

    expect(wicketMsg.type).toBe('wicket');
    expect(wicketMsg.eventId).toBe(
      `${DEMO_MATCH_ID}:${wicketStep.ballEvent.cycle}:${wicketStep.ballEvent.seq}`
    );
    expect(wicketMsg.dismissedPlayer).toBe(wicketStep.ballEvent.wicket?.dismissedPlayer);
    expect(wicketMsg.dismissalKind).toBe('BOWLED');
    expect(wicketMsg.score.wickets).toBe(1);
    expect(wicketMsg.matchTitle).toBeTruthy();

    // Duplicate publish with same eventId must be deduplicated
    const dupAlert = buildWicketAlertEvent(wicketStep.match, wicketStep.ballEvent)!;

    await matchEventBus.publishWicketEvent(dupAlert);
    await new Promise((r) => setTimeout(r, 120));

    expect(client.messages.filter((m) => m.type === 'wicket')).toHaveLength(1);
    await client.close();

    // Reconnecting from since=0 replays balls, but MUST NOT replay old wicket notifications
    const reconnected = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);

    await reconnected.waitForMessage((m) => m.type === 'replay_complete');

    expect(reconnected.messages.filter((m) => m.type === 'ball').length).toBeGreaterThanOrEqual(2);
    expect(reconnected.messages.filter((m) => m.type === 'wicket')).toHaveLength(0);

    await reconnected.close();
  });

  it('serves notification config safely without private keys, manages subscriptions, and delivers/prunes Web Push when VAPID configured', async () => {
    // 1. Explicitly inject an UNCONFIGURED test push service.
    // This isolates the test from real VAPID keys in server/.env.
    const unconfiguredPushService = new PushNotificationService(
      {
        publicKey: '',
        privateKey: '',
        subject: 'mailto:test@wicketpulse.local',
        configured: false
      },
      {
        sendNotification: async () => { }
      }
    );

    setPushServiceForTesting(unconfiguredPushService);

    const unconfRes = await request(baseUrl).get('/api/notifications/config');

    expect(unconfRes.status).toBe(200);
    expect(unconfRes.body).toStrictEqual({
      configured: false,
      publicKey: null
    });

    // 2. Subscribe & unsubscribe via REST
    const subRes = await request(baseUrl)
      .post('/api/notifications/subscribe')
      .send({
        endpoint: 'https://push.example.com/sub-1',
        keys: {
          p256dh: 'p256dh-test-key',
          auth: 'auth-test-key'
        },
        matchId: DEMO_MATCH_ID
      });

    expect(subRes.status).toBe(201);
    expect(subRes.body.subscribed).toBe(true);
    expect(await PushSubscriptionModel.countDocuments()).toBe(1);

    // Add a stale subscription that will return 410 Gone
    await request(baseUrl)
      .post('/api/notifications/subscribe')
      .send({
        endpoint: 'https://push.example.com/sub-stale',
        keys: {
          p256dh: 'p256dh-stale',
          auth: 'auth-stale'
        }
      });

    // 3. Inject a separate CONFIGURED mock PushNotificationService.
    const sentPayloads: Array<{ endpoint: string; payload: string }> = [];

    const mockPushService = new PushNotificationService(
      {
        publicKey: 'TEST_PUBLIC_VAPID_KEY',
        privateKey: 'TEST_PRIVATE_VAPID_KEY_NEVER_EXPOSED',
        subject: 'mailto:test@wicketpulse.local',
        configured: true
      },
      {
        sendNotification: async (sub, payload) => {
          if (sub.endpoint.endsWith('sub-stale')) {
            const err = new Error('Gone');
            (err as { statusCode?: number }).statusCode = 410;
            throw err;
          }

          sentPayloads.push({
            endpoint: sub.endpoint,
            payload
          });
        }
      }
    );

    setPushServiceForTesting(mockPushService);

    // Public config endpoint MUST expose only publicKey, never privateKey
    const confRes = await request(baseUrl).get('/api/notifications/config');

    expect(confRes.status).toBe(200);
    expect(confRes.body).toStrictEqual({
      configured: true,
      publicKey: 'TEST_PUBLIC_VAPID_KEY'
    });

    expect(JSON.stringify(confRes.body)).not.toContain('PRIVATE');

    const delivery = await mockPushService.sendWicketPush({
      type: 'wicket',
      eventId: 'demo:1:2',
      matchId: DEMO_MATCH_ID,
      matchTitle: 'India vs Australia',
      teamCode: 'IND',
      teamName: 'India',
      dismissedPlayer: 'R. Sharma',
      dismissalKind: 'BOWLED',
      bowler: 'M. Starc',
      score: {
        runs: 4,
        wickets: 1,
        overs: '0.2',
        legalBalls: 2
      },
      seq: 2,
      cycle: 1,
      innings: 1,
      ts: new Date().toISOString()
    });

    expect(delivery.skipped).toBe(false);
    expect(delivery.sent).toBe(1);
    expect(delivery.failed).toBe(1);
    expect(delivery.removedStale).toBe(1);
    expect(sentPayloads[0]?.payload).toContain('R. Sharma');
    expect(await PushSubscriptionModel.countDocuments()).toBe(1);

    // Unsubscribe cleans up remaining subscription
    const unsubRes = await request(baseUrl)
      .post('/api/notifications/unsubscribe')
      .send({
        endpoint: 'https://push.example.com/sub-1'
      });

    expect(unsubRes.status).toBe(200);
    expect(unsubRes.body.unsubscribed).toBe(true);
    expect(await PushSubscriptionModel.countDocuments()).toBe(0);
  });
});
