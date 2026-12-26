import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { WsServerMessage } from '@shared/types';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { REDIS_CRICKET_SYNC_LOCK_KEY } from '../src/config/redis.js';
import { BallEventModel } from '../src/models/BallEvent.js';
import { MatchModel } from '../src/models/Match.js';
import { CricketDataHealthMonitor } from '../src/services/cricketData/cricketData.health.js';
import { CricketDataQuotaManager } from '../src/services/cricketData/cricketData.quotaManager.js';
import { CricketDataService } from '../src/services/cricketData/cricketData.service.js';
import { CricketDataOrgProvider } from '../src/services/cricketData/providers/cricketData.provider.js';
import { SportScoreProvider } from '../src/services/cricketData/providers/sportScore.provider.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from '../src/services/demoFixture.js';
import { stepMatchSimulation } from '../src/services/liveMatchService.js';
import { matchEventBus } from '../src/services/matchEventBus.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';
import { runCricketSyncCycle } from '../src/workers/cricketSync.worker.js';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-only-cricket-data-jwt-secret-1234567890',
  JWT_EXPIRES_IN: '1h',
  DEMO_SIM_AUTOSTART: 'false',
  CRICKET_SYNC_ENABLED: 'false'
});

function sampleSportScoreMatch(overrides: Record<string, unknown> = {}) {
  return {
    id: 'match-101',
    title: 'India vs England 1st T20I',
    status: 'LIVE',
    format: 'T20',
    venue: 'Wankhede Stadium',
    updated_at: '2026-12-27T10:00:00.000Z',
    series: 'England Tour of India 2026',
    home_team: { id: 'ind', name: 'India', short_name: 'IND' },
    away_team: { id: 'eng', name: 'England', short_name: 'ENG' },
    innings: [
      {
        number: 1,
        team: 'India',
        runs: 142,
        wickets: 3,
        overs: '15.2'
      }
    ],
    ...overrides
  };
}

function sampleCricketDataEnvelope(data: unknown, hitsToday = 12, hitsLimit = 100) {
  return {
    status: 'success',
    data,
    info: {
      hitsToday,
      hitsLimit,
      credits: 0
    }
  };
}

describe('Real Cricket Data Integration (SportScore + CricketData)', () => {
  let mongod: MongoMemoryServer;
  let httpServer: http.Server;
  let wsServer: WicketPulseWsServer;
  let baseUrl = '';
  let baseWsUrl = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([MatchModel.init(), BallEventModel.init()]);

    const app = createApp(testEnv);
    httpServer = http.createServer(app);
    wsServer = new WicketPulseWsServer(httpServer, { env: testEnv, eventBus: matchEventBus });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as AddressInfo).port;
    baseUrl = `http://localhost:${port}`;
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
    await Promise.all([MatchModel.deleteMany({}), BallEventModel.deleteMany({})]);
  });

  it('fetches & normalizes SportScore live matches anonymously with attribution, prevents duplicates, and protects stale data', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    let payload = [sampleSportScoreMatch()];

    const ssProvider = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(JSON.stringify({ data: payload }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
    });

    const cdProvider = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: '',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0
    });

    const service = new CricketDataService({
      sportScoreProvider: ssProvider,
      cricketDataProvider: cdProvider,
      quotaManager: quota,
      healthMonitor: health
    });

    const res1 = await service.getLiveMatches();
    expect(res1.sourceType).toBe('REAL_API');
    expect(res1.provider).toBe('sportscore');
    expect(res1.attribution?.label).toBe('Powered by SportScore');
    expect(res1.matches).toHaveLength(1);
    expect(res1.matches[0]?.id).toBe('ss-match-101');
    expect(res1.matches[0]?.ballByBallAvailable).toBe(false);

    // Re-sync same providerMatchId must upsert instead of duplicating
    payload = [sampleSportScoreMatch({ updated_at: '2026-12-27T10:05:00.000Z' })];
    quota.reset();
    await service.getLiveMatches();
    expect(await MatchModel.countDocuments({ provider: 'sportscore' })).toBe(1);

    // Stale snapshot (older updated_at) must NOT overwrite newer data
    const stale = sampleSportScoreMatch({
      title: 'STALE TITLE',
      updated_at: '2026-12-27T09:00:00.000Z'
    });
    const staleResult = await service.upsertExternalMatch({
      provider: 'sportscore',
      providerMatchId: 'match-101',
      title: stale.title,
      format: 'T20',
      oversLimit: 20,
      status: 'LIVE',
      venue: 'Wankhede Stadium',
      startTime: null,
      seriesName: 'Test',
      teams: [
        { code: 'IND', name: 'India', players: [] },
        { code: 'ENG', name: 'England', players: [] }
      ],
      innings: [],
      currentInnings: 1,
      resultText: null,
      dataUpdatedAt: new Date('2026-12-27T09:00:00.000Z'),
      coverage: {
        liveScores: true,
        fixtures: true,
        scorecard: false,
        ballByBall: false,
        teams: true,
        players: false,
        series: true
      },
      attribution: { label: 'Powered by SportScore', url: 'https://sportscore.com' },
      deliveries: []
    });
    expect(staleResult.match.title).toBe('India vs England 1st T20I');
  });

  it('tracks CricketData hitsToday/hitsLimit, falls back when SportScore fails, and enforces 100/day hard budget', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();

    const failingSs = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () => new Response('rate limit', { status: 429 })
    });

    const cd = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: 'fake-test-key',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(
          JSON.stringify(
            sampleCricketDataEnvelope(
              [
                {
                  id: 'cd-uuid-1',
                  name: 'Australia vs South Africa',
                  matchType: 'odi',
                  status: 'Australia batting',
                  venue: 'MCG',
                  teams: ['Australia', 'South Africa'],
                  score: [{ r: 88, w: 2, o: 16.4, inning: 'Australia Inning 1' }],
                  matchStarted: true,
                  matchEnded: false
                }
              ],
              99,
              100
            )
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });

    const service = new CricketDataService({
      sportScoreProvider: failingSs,
      cricketDataProvider: cd,
      quotaManager: quota,
      healthMonitor: health
    });

    const res = await service.getLiveMatches();
    expect(res.sourceType).toBe('REAL_API');
    expect(res.provider).toBe('cricketdata');
    expect(res.matches[0]?.id).toBe('cd-cd-uuid-1');

    const cdQuota = quota.getQuotaReport('cricketdata');
    expect(cdQuota.usedToday).toBe(99);
    expect(cdQuota.remainingToday).toBe(1);
    expect(cdQuota.isExact).toBe(true);

    // Exhaust budget -> subsequent CricketData call refused cleanly
    quota.markExhausted('cricketdata');
    expect(quota.canConsume('cricketdata')).toBe(false);
    expect(service.getHealthStatus().overallSourceState).toBe('API_UNAVAILABLE');
  });

  it('handles invalid responses, timeouts, and both-providers-unavailable without crashing', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();

    const invalidSs = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(JSON.stringify({ totallyInvalid: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
    });

    const timeoutCd = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: 'fake-key',
      quotaManager: quota,
      healthMonitor: health,
      timeoutMs: 30,
      maxRetries: 0,
      fetchImpl: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    });

    const service = new CricketDataService({
      sportScoreProvider: invalidSs,
      cricketDataProvider: timeoutCd,
      quotaManager: quota,
      healthMonitor: health
    });

    const res = await service.getLiveMatches();
    expect(res.sourceType).toBe('API_UNAVAILABLE');
    expect(res.matches).toHaveLength(0);

    // Verify timeout error recorded on CricketData
    expect(service.getHealthStatus().providers.cricketdata.lastError).toMatch(/timed out/i);
  });

  it('isolates demo simulator match, blocks simulating real matches, deduplicates deliveries, and broadcasts WS match_update', async () => {
    await ensureDemoMatch();

    // 1. Demo match continues simulating normally
    const demoStep = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 4, extraType: 'NONE' }
    });
    expect(demoStep.ballEvent.matchId).toBe(DEMO_MATCH_ID);

    // 2. Real match persisted from SportScore
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    const ss = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(
          JSON.stringify([
            sampleSportScoreMatch({
              deliveries: [
                {
                  seq: 1,
                  innings: 1,
                  over: 1,
                  ball: 1,
                  runs: 4,
                  batter: 'V. Kohli',
                  bowler: 'J. Archer'
                }
              ]
            })
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });

    const service = new CricketDataService({
      sportScoreProvider: ss,
      cricketDataProvider: new CricketDataOrgProvider({
        baseUrl: 'https://api.cricapi.test/v1',
        apiKey: '',
        quotaManager: quota,
        healthMonitor: health
      }),
      quotaManager: quota,
      healthMonitor: health
    });

    const live = await service.getLiveMatches();
    const realId = live.matches[0]!.id;

    // Real match MUST reject simulator step with 409 REAL_MATCH_SIMULATION_FORBIDDEN
    await expect(stepMatchSimulation(realId)).rejects.toMatchObject({
      code: 'REAL_MATCH_SIMULATION_FORBIDDEN',
      statusCode: 409
    });

    // Duplicate delivery seq must not create duplicate BallEvent rows
    quota.reset();
    await service.getLiveMatches();
    expect(await BallEventModel.countDocuments({ matchId: realId })).toBe(1);

    // WebSocket receives match_update event when external match updates
    const socket = new WebSocket(`${baseWsUrl}?matchId=${realId}&since=0`);
    const receivedTypes: string[] = [];
    const gotUpdate = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`WS timeout: ${receivedTypes.join(',')}`)), 4000);
      socket.on('message', (raw) => {
        const msg = JSON.parse(raw.toString('utf8')) as WsServerMessage;
        receivedTypes.push(msg.type);
        if (msg.type === 'replay_complete') {
          matchEventBus.publishMatchUpdate(live.matches[0]!);
        }
        if (msg.type === 'match_update') {
          clearTimeout(timer);
          resolve();
        }
      });
    });

    await gotUpdate;
    socket.close();
  });

  it('respects distributed sync lock and exposes safe /api/cricket/data-health without leaking keys', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    const service = new CricketDataService({
      sportScoreProvider: new SportScoreProvider({
        baseUrl: 'https://sportscore.test',
        quotaManager: quota,
        healthMonitor: health,
        maxRetries: 0,
        fetchImpl: async () => new Response('[]', { status: 200 })
      }),
      cricketDataProvider: new CricketDataOrgProvider({
        baseUrl: 'https://api.cricapi.test/v1',
        apiKey: 'SUPER_SECRET_KEY',
        quotaManager: quota,
        healthMonitor: health,
        maxRetries: 0
      }),
      quotaManager: quota,
      healthMonitor: health
    });

    // Lock already held -> worker skips cycle cleanly
    await quota.acquireLock(REDIS_CRICKET_SYNC_LOCK_KEY, 30);
    const skipped = await runCricketSyncCycle(service);
    expect(skipped.executed).toBe(false);
    expect(skipped.reason).toBe('lock_held');

    await quota.releaseLock(REDIS_CRICKET_SYNC_LOCK_KEY);
    const ran = await runCricketSyncCycle(service);
    expect(ran.executed).toBe(true);

    // Health endpoint never leaks API key
    const healthRes = await request(baseUrl).get('/api/cricket/data-health');
    expect(healthRes.status).toBe(200);
    expect(JSON.stringify(healthRes.body)).not.toContain('SUPER_SECRET_KEY');
    expect(healthRes.body).toHaveProperty('overallSourceState');
    expect(healthRes.body).toHaveProperty('providers.sportscore');
    expect(healthRes.body).toHaveProperty('providers.cricketdata');
  });

  it('validates & normalizes the actual live SportScore payload shape (home/away/home_innings/url/status_text)', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();

    const realShapePayload = {
      sport: 'cricket',
      date: '2026-12-27',
      count: 2,
      matches: [
        {
          home: 'Australia',
          away: 'New Zealand',
          home_logo: 'https://img.thesports.com/v2/team/home.png',
          away_logo: 'https://img.thesports.com/v2/team/away.png',
          home_score: '81/3',
          away_score: '0/0',
          status: 'live',
          status_text: 'End of day',
          coverage_mlive: true,
          live_minute: null,
          time: '2026-12-25T23:30:00+00:00',
          competition: 'Test Series Australia vs New Zealand',
          url: '/cricket/match/australia-vs-new-zealand/',
          home_slug: 'australia',
          away_slug: 'new-zealand',
          home_score_text: '81/3',
          away_score_text: '0/0',
          home_innings: [{ runs: 81, wickets: 3, overs: '29', super_over: false }],
          away_innings: [{ runs: 0, wickets: 0, overs: '0', super_over: false }],
          result_text: '',
          winner: ''
        },
        {
          home: 'India',
          away: 'England',
          status: 'finished',
          status_text: 'Completed',
          time: '2026-12-26T10:00:00+00:00',
          competition: 'India vs England T20I',
          url: '/cricket/match/india-vs-england/',
          home_slug: 'india',
          away_slug: 'england',
          home_innings: [{ runs: 180, wickets: 5, overs: '20', super_over: false }],
          away_innings: [{ runs: 165, wickets: 8, overs: '20', super_over: false }],
          result_text: 'India won by 15 runs',
          winner: 'home'
        }
      ]
    };

    const ssProvider = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(JSON.stringify(realShapePayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
    });

    const service = new CricketDataService({
      sportScoreProvider: ssProvider,
      cricketDataProvider: new CricketDataOrgProvider({
        baseUrl: 'https://api.cricapi.test/v1',
        apiKey: '',
        quotaManager: quota,
        healthMonitor: health
      }),
      quotaManager: quota,
      healthMonitor: health
    });

    const res = await service.getLiveMatches();
    expect(res.sourceType).toBe('REAL_API');
    expect(res.provider).toBe('sportscore');
    expect(res.matches).toHaveLength(2);

    const testMatch = res.matches[0]!;
    // Stable ID derived from url + scheduled start date (never bare team names)
    expect(testMatch.providerMatchId).toBe('australia-vs-new-zealand-2026-12-25');
    expect(testMatch.id).toBe('ss-australia-vs-new-zealand-2026-12-25');
    expect(testMatch.title).toBe('Australia vs New Zealand');
    expect(testMatch.teams[0].name).toBe('Australia');
    expect(testMatch.teams[1].name).toBe('New Zealand');
    // End of day must NOT be blindly treated as active LIVE play
    expect(testMatch.status).toBe('INNINGS_BREAK');
    // Empty away_innings (0/0 in 0 ov) skipped so currentInnings remains 1
    expect(testMatch.innings).toHaveLength(1);
    expect(testMatch.innings[0]?.runs).toBe(81);
    expect(testMatch.innings[0]?.wickets).toBe(3);
    expect(testMatch.innings[0]?.overs).toBe('29.0');
    expect(testMatch.currentInnings).toBe(1);
    // No deliveries supplied -> explicitly unavailable even with coverage_mlive: true
    expect(testMatch.ballByBallAvailable).toBe(false);
    expect(testMatch.attribution?.label).toBe('Powered by SportScore');

    const completedMatch = res.matches[1]!;
    expect(completedMatch.status).toBe('COMPLETED');
    expect(completedMatch.innings).toHaveLength(2);
    expect(completedMatch.resultText).toBe('India won by 15 runs');

    // Reject payload missing all stable identifiers (no id, no url, no time)
    const unsafeSs = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: new CricketDataQuotaManager(),
      healthMonitor: new CricketDataHealthMonitor(),
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ matches: [{ home: 'Team X', away: 'Team Y', status: 'live' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });
    await expect(unsafeSs.getLiveMatches()).rejects.toThrow(/schema validation/i);
  });
});
