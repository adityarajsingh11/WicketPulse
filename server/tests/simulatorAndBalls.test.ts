import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { BallEventModel } from '../src/models/BallEvent.js';
import { MatchModel } from '../src/models/Match.js';
import { UserModel } from '../src/models/User.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from '../src/services/demoFixture.js';
import { stepMatchSimulation } from '../src/services/liveMatchService.js';
import { MatchSimulatorManager, simulatorManager } from '../src/services/simulatorService.js';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-only-phase3-jwt-secret-key-1234567890',
  JWT_EXPIRES_IN: '1h',
  DEMO_SIM_AUTOSTART: 'false'
});

const app = createApp(testEnv);

let mongod: MongoMemoryServer;

async function createAdminToken(): Promise<string> {
  const bcrypt = await import('bcryptjs');
  const passwordHash = await bcrypt.default.hash('AdminPassword123!', 10);
  await UserModel.create({
    name: 'Admin User',
    email: 'admin@wicketpulse.test',
    passwordHash,
    role: 'admin'
  });
  const res = await request(app).post('/api/auth/login').send({
    email: 'admin@wicketpulse.test',
    password: 'AdminPassword123!'
  });
  return res.body.token as string;
}

async function createFanToken(): Promise<string> {
  const res = await request(app).post('/api/auth/signup').send({
    name: 'Fan User',
    email: 'fan@wicketpulse.test',
    password: 'FanPassword123!'
  });
  return res.body.token as string;
}

describe('Phase 3: Live Simulator, Ball Persistence & APIs', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([UserModel.init(), MatchModel.init(), BallEventModel.init()]);
  }, 60000);

  afterAll(async () => {
    await simulatorManager.stopAll();
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    await simulatorManager.stopAll();
    await Promise.all([
      UserModel.deleteMany({}),
      MatchModel.deleteMany({}),
      BallEventModel.deleteMany({})
    ]);
  });

  it('bootstraps demo match idempotently with 5 overs/innings and preserves state on re-bootstrap', async () => {
    await ensureDemoMatch();
    const match1 = await MatchModel.findById(DEMO_MATCH_ID);
    expect(match1).not.toBeNull();
    expect(match1?.oversLimit).toBe(5);
    expect(match1?.format).toBe('T5');
    expect(match1?.seq).toBe(0);

    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });

    // Re-running ensureDemoMatch (e.g. backend restart) MUST NOT wipe existing seq or score
    await ensureDemoMatch();
    const match2 = await MatchModel.findById(DEMO_MATCH_ID);
    expect(match2?.seq).toBe(1);
    expect(match2?.innings[0]?.runs).toBe(4);
  });

  it('returns exact { balls: [...] } sorted ascending by seq after since param', async () => {
    await ensureDemoMatch();
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 1, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 6, extraType: 'NONE' } });

    const allRes = await request(app).get('/api/matches/demo/balls?since=0');
    expect(allRes.status).toBe(200);
    expect(Object.keys(allRes.body as Record<string, unknown>)).toStrictEqual(['balls']);
    expect(allRes.body.balls).toHaveLength(3);
    expect(allRes.body.balls.map((b: { seq: number }) => b.seq)).toStrictEqual([1, 2, 3]);
    expect(allRes.body.balls[0].type).toBe('ball');
    expect(allRes.body.balls[0].over).toBe(1);

    const deltaRes = await request(app).get('/api/matches/demo/balls?since=1');
    expect(deltaRes.status).toBe(200);
    expect(deltaRes.body.balls.map((b: { seq: number }) => b.seq)).toStrictEqual([2, 3]);

    const badSince = await request(app).get('/api/matches/demo/balls?since=-1');
    expect(badSince.status).toBe(400);

    const missingMatch = await request(app).get('/api/matches/unknown-id/balls?since=0');
    expect(missingMatch.status).toBe(404);
  });

  it('enforces admin-only access on POST /api/matches/:id/simulate', async () => {
    await ensureDemoMatch();
    const adminToken = await createAdminToken();
    const fanToken = await createFanToken();

    const unauthRes = await request(app).post('/api/matches/demo/simulate').send({ action: 'step' });
    expect(unauthRes.status).toBe(401);

    const fanRes = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' });
    expect(fanRes.status).toBe(403);

    const adminRes = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step', count: 2 });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.simulatedBalls).toHaveLength(2);
    expect(adminRes.body.match.seq).toBe(2);
  });

  it('prevents duplicate ball sequence documents via unique (matchId, seq) index', async () => {
    await ensureDemoMatch();
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 2, extraType: 'NONE' } });

    await expect(
      BallEventModel.create({
        matchId: DEMO_MATCH_ID,
        seq: 1,
        cycle: 1,
        innings: 1,
        over: 1,
        ballInOver: 1,
        isLegalDelivery: true,
        runsBat: 0,
        runsExtra: 0,
        extraType: 'NONE',
        runsTotal: 0,
        wicket: null,
        score: { runs: 0, wickets: 0, overs: '0.1', legalBalls: 1 },
        batter: 'R. Sharma',
        bowler: 'M. Starc',
        commentary: null,
        commentaryStatus: 'pending',
        commentarySource: null,
        isAiGenerated: false,
        ts: new Date()
      })
    ).rejects.toThrow();
  });

  it('prevents duplicate simulator instances across both same process and separate instances', async () => {
    await ensureDemoMatch();

    const instanceA = new MatchSimulatorManager('instance-A');
    const instanceB = new MatchSimulatorManager('instance-B');

    try {
      const startedA = await instanceA.start(DEMO_MATCH_ID, 2500);
      expect(startedA.running).toBe(true);

      // Same instance calling start again is idempotent (no duplicate timer)
      const startedAAgain = await instanceA.start(DEMO_MATCH_ID, 2500);
      expect(startedAAgain.running).toBe(true);

      // Second instance MUST be rejected while lease is active
      await expect(instanceB.start(DEMO_MATCH_ID, 2500)).rejects.toThrow(/already running/);
    } finally {
      await instanceA.stopAll();
      await instanceB.stopAll();
    }
  });

  it('resumes cleanly from last saved seq after simulated backend restart with continuous cycle rollover', async () => {
    await ensureDemoMatch();
    const instance1 = new MatchSimulatorManager('restart-1');
    await instance1.start(DEMO_MATCH_ID, 3000);

    // Advance 3 deliveries, then simulate shutdown
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 1, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 2, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
    await instance1.stopAll();

    // New backend instance boots and resumes from seq 3
    const instance2 = new MatchSimulatorManager('restart-2');
    try {
      await instance2.bootstrapDemoSimulator(3000);
      const resumed = await stepMatchSimulation(DEMO_MATCH_ID, {
        delivery: { runsBat: 6, extraType: 'NONE' }
      });
      expect(resumed.ballEvent.seq).toBe(4);
      expect(resumed.match.innings[0]?.runs).toBe(13);

      const balls = await BallEventModel.find({ matchId: DEMO_MATCH_ID }).sort({ seq: 1 });
      expect(balls.map((b) => b.seq)).toStrictEqual([1, 2, 3, 4]);
    } finally {
      await instance2.stopAll();
    }

    // Complete 1-over demo match and verify next step rolls over to cycle 2 with monotonic seq
    await MatchModel.updateOne({ _id: DEMO_MATCH_ID }, { $set: { oversLimit: 1 } });
    const seqBefore = (await MatchModel.findById(DEMO_MATCH_ID))!.seq;

    let lastCycle = 1;
    let rolledOver = false;
    for (let i = 0; i < 12; i++) {
      const step = await stepMatchSimulation(DEMO_MATCH_ID, {
        delivery: { runsBat: 2, extraType: 'NONE' },
        allowCycleRollover: true
      });
      expect(step.ballEvent.seq).toBe(seqBefore + i + 1);
      if (step.ballEvent.cycle > lastCycle) {
        rolledOver = true;
        lastCycle = step.ballEvent.cycle;
        break;
      }
    }
    expect(rolledOver).toBe(true);
    expect(lastCycle).toBe(2);
  });

  it('preserves exact GET /api/health response { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ status: 'ok' });
  });

  it('publishes updated batting and bowling player statistics via match_update on EVERY consecutive delivery within the same over', async () => {
    await ensureDemoMatch();
    const { matchEventBus } = await import('../src/services/matchEventBus.js');
    const updates: Array<{
      seq: number;
      batterRuns: number;
      batterBalls: number;
      batterFours: number;
      bowlerRuns: number;
      bowlerOvers: string;
    }> = [];

    const listener = (event: {
      match: {
        seq: number;
        innings: Array<{
          battingCard?: Array<{ runs: number; balls: number; fours: number }>;
          bowlingCard?: Array<{ runsConceded: number; overs: string }>;
        }>;
      };
    }) => {
      const inn = event.match.innings[0];
      const bat = inn?.battingCard?.[0];
      const bowl = inn?.bowlingCard?.[0];
      if (bat && bowl) {
        updates.push({
          seq: event.match.seq,
          batterRuns: bat.runs,
          batterBalls: bat.balls,
          batterFours: bat.fours,
          bowlerRuns: bowl.runsConceded,
          bowlerOvers: bowl.overs
        });
      }
    };

    matchEventBus.subscribeMatchUpdate(DEMO_MATCH_ID, listener);
    try {
      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 0, extraType: 'NONE' } });
      await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 6, extraType: 'NONE' } });
    } finally {
      matchEventBus.unsubscribeMatchUpdate(DEMO_MATCH_ID, listener);
    }

    expect(updates).toHaveLength(3);
    expect(updates[0]).toMatchObject({ seq: 1, batterRuns: 4, batterBalls: 1, batterFours: 1, bowlerRuns: 4, bowlerOvers: '0.1' });
    expect(updates[1]).toMatchObject({ seq: 2, batterRuns: 4, batterBalls: 2, batterFours: 1, bowlerRuns: 4, bowlerOvers: '0.2' });
    expect(updates[2]).toMatchObject({ seq: 3, batterRuns: 10, batterBalls: 3, batterFours: 1, bowlerRuns: 10, bowlerOvers: '0.3' });
  });
});
