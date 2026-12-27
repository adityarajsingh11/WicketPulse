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
import { simulatorManager } from '../src/services/simulatorService.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';
import {
  runCricketSyncCycle,
  runSportScoreFixturesSyncCycle
} from '../src/workers/cricketSync.worker.js';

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

  it('maps TEST/ODI/T20/T10/T5/CUSTOM formats, supports 4-innings Test matches, guards simulatorManager.start(), and enforces 10-hit scorecard cost & caching', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    let scorecardFetchCount = 0;

    const ssTest = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            matches: [
              {
                home: 'South Africa',
                away: 'England',
                status: 'live',
                status_text: 'Day 4',
                time: '2026-12-26T08:00:00+00:00',
                competition: 'England tour of South Africa Test Series',
                url: '/cricket/match/sa-vs-eng-test/',
                home_slug: 'south-africa',
                away_slug: 'england',
                home_innings: [
                  { runs: 310, wickets: 10, overs: '98.2', super_over: false },
                  { runs: 225, wickets: 6, overs: '71.4', super_over: false }
                ],
                away_innings: [
                  { runs: 280, wickets: 10, overs: '86.0', super_over: false },
                  { runs: 190, wickets: 10, overs: '62.5', super_over: false }
                ]
              }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });

    const cdProvider = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: 'fake-key',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async (url) => {
        const u = String(url);
        if (u.includes('match_scorecard')) {
          scorecardFetchCount += 1;
          await new Promise((r) => setTimeout(r, 25));
          return new Response(
            JSON.stringify(
              sampleCricketDataEnvelope(
                {
                  id: 'cd-t10-1',
                  name: 'T10 League Match',
                  matchType: 't10',
                  status: 'Team A won by 10 runs',
                  teams: ['Team Alpha', 'Team Beta'],
                  score: [{ r: 112, w: 4, o: 10, inning: 'Team Alpha Inning 1' }],
                  scorecard: [
                    {
                      inning: 'Team Alpha Inning 1',
                      batting: [
                        {
                          batsman: { id: 'p1', name: 'A. Batter' },
                          'dismissal-text': 'not out',
                          r: 55,
                          b: 28,
                          '4s': 5,
                          '6s': 3,
                          sr: 196.4
                        }
                      ],
                      bowling: [
                        {
                          bowler: { id: 'b1', name: 'B. Bowler' },
                          o: 2,
                          r: 22,
                          w: 1,
                          eco: 11.0
                        }
                      ],
                      extras: { w: 3, nb: 1, b: 0, lb: 2, r: 6 }
                    }
                  ],
                  matchStarted: true,
                  matchEnded: true
                },
                20,
                100
              )
            ),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify(sampleCricketDataEnvelope([])), { status: 200 });
      }
    });

    const service = new CricketDataService({
      sportScoreProvider: ssTest,
      cricketDataProvider: cdProvider,
      quotaManager: quota,
      healthMonitor: health
    });

    // 1. TEST format & 4 innings preserved (no 2-innings truncation, oversLimit is null)
    const testLive = await service.getLiveMatches();
    const testMatch = testLive.matches[0]!;
    expect(testMatch.format).toBe('TEST');
    expect(testMatch.oversLimit).toBeNull();
    expect(testMatch.innings).toHaveLength(4);
    expect(testMatch.currentInnings).toBe(4);

    // 2. simulatorManager.start() MUST reject real external API match with 409
    await expect(simulatorManager.start(testMatch.id)).rejects.toMatchObject({
      code: 'REAL_MATCH_SIMULATION_FORBIDDEN',
      statusCode: 409
    });
    expect(simulatorManager.isRunning(testMatch.id)).toBe(false);

    // 3. Seed completed CricketData T10 match without detailed scorecard
    await service.upsertExternalMatch({
      provider: 'cricketdata',
      providerMatchId: 'cd-t10-1',
      title: 'T10 League Match',
      format: 'T10',
      oversLimit: 10,
      status: 'COMPLETED',
      venue: 'Test Ground',
      startTime: null,
      seriesName: null,
      teams: [
        { code: 'TA', name: 'Team Alpha', players: [] },
        { code: 'TB', name: 'Team Beta', players: [] }
      ],
      innings: [],
      currentInnings: 1,
      resultText: 'Team A won by 10 runs',
      dataUpdatedAt: null,
      coverage: {
        liveScores: true,
        fixtures: true,
        scorecard: false,
        ballByBall: false,
        teams: true,
        players: true,
        series: false
      },
      attribution: null,
      deliveries: []
    });

    // 4. Concurrent scorecard requests deduplicate into EXACTLY 1 provider call (10 hits cost)
    const [sc1, sc2] = await Promise.all([
      service.getScorecard('cd-cd-t10-1'),
      service.getScorecard('cd-cd-t10-1')
    ]);
    expect(scorecardFetchCount).toBe(1);
    expect(sc1?.innings[0]?.battingCard?.[0]?.name).toBe('A. Batter');
    expect(sc1?.innings[0]?.bowlingCard?.[0]?.name).toBe('B. Bowler');
    expect(sc1?.innings[0]?.extras?.total).toBe(6);
    expect(sc2?.innings[0]?.extras?.wides).toBe(3);

    // 5. Completed match scorecard served from DB on subsequent call (0 extra provider calls)
    await service.getScorecard('cd-cd-t10-1');
    expect(scorecardFetchCount).toBe(1);

    // 6. Variable 10-hit cost check: when only 5 hits remain, scorecard call MUST be blocked
    quota.syncProviderReportedQuota('cricketdata', 95, 100);
    expect(quota.canConsume('cricketdata', 10)).toBe(false);
    expect(quota.canConsume('cricketdata', 1)).toBe(true);
  });

  it('enriches SportScore Test match scorecard & venue from existing CricketData record without fabricating missing data', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    let cdScorecardCalls = 0;

    const cdProvider = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: 'fake-key',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () => {
        cdScorecardCalls += 1;
        return new Response(
          JSON.stringify(
            sampleCricketDataEnvelope(
              {
                id: 'cd-sa-eng-test',
                name: 'South Africa vs England Test',
                matchType: 'test',
                status: 'Day 2 Stumps',
                venue: 'SuperSport Park, Centurion',
                teams: ['South Africa', 'England'],
                score: [
                  { r: 247, w: 10, o: 75.4, inning: 'South Africa Inning 1' },
                  { r: 8, w: 0, o: 4.0, inning: 'England Inning 1' }
                ],
                scorecard: [
                  {
                    inning: 'South Africa Inning 1',
                    batting: [
                      {
                        batsman: { id: 'sa1', name: 'T. Bavuma' },
                        'dismissal-text': 'c Root b Wood',
                        r: 72,
                        b: 140,
                        '4s': 8,
                        '6s': 0,
                        sr: 51.4
                      }
                    ],
                    bowling: [
                      {
                        bowler: { id: 'en1', name: 'M. Wood' },
                        o: 18,
                        r: 56,
                        w: 3,
                        eco: 3.1
                      }
                    ],
                    extras: { b: 4, lb: 2, w: 1, nb: 0, r: 7 }
                  },
                  {
                    inning: 'England Inning 1',
                    batting: [],
                    bowling: []
                  }
                ]
              },
              30,
              100
            )
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
    });

    const service = new CricketDataService({
      sportScoreProvider: new SportScoreProvider({
        baseUrl: 'https://sportscore.test',
        quotaManager: quota,
        healthMonitor: health,
        maxRetries: 0,
        fetchImpl: async () => new Response('[]', { status: 200 })
      }),
      cricketDataProvider: cdProvider,
      quotaManager: quota,
      healthMonitor: health
    });

    // Seed SportScore Test match (no venue, no batting/bowling cards)
    await service.upsertExternalMatch({
      provider: 'sportscore',
      providerMatchId: 'sa-eng-test-2026-12-26',
      title: 'South Africa vs England',
      format: 'TEST',
      oversLimit: null,
      status: 'INNINGS_BREAK',
      venue: '',
      startTime: new Date('2026-12-26T08:00:00Z'),
      seriesName: 'Test Series South Africa vs England',
      teams: [
        { code: 'SA', name: 'South Africa', players: [] },
        { code: 'ENG', name: 'England', players: [] }
      ],
      innings: [
        { number: 1, battingCode: 'SA', bowlingCode: 'ENG', runs: 247, wickets: 10, legalBalls: 454, overs: '75.4', runRate: 3.26 },
        { number: 2, battingCode: 'ENG', bowlingCode: 'SA', runs: 8, wickets: 0, legalBalls: 24, overs: '4.0', runRate: 2.0 }
      ],
      currentInnings: 2,
      resultText: null,
      dataUpdatedAt: null,
      coverage: {
        liveScores: true,
        fixtures: true,
        scorecard: true,
        ballByBall: false,
        teams: true,
        players: false,
        series: true
      },
      attribution: { label: 'Powered by SportScore', url: 'https://sportscore.com' },
      deliveries: []
    });

    // Seed matching CricketData record with venue
    await service.upsertExternalMatch({
      provider: 'cricketdata',
      providerMatchId: 'cd-sa-eng-test',
      title: 'South Africa vs England Test',
      format: 'TEST',
      oversLimit: null,
      status: 'INNINGS_BREAK',
      venue: 'SuperSport Park, Centurion',
      startTime: new Date('2026-12-26T08:00:00Z'),
      seriesName: null,
      teams: [
        { code: 'SA', name: 'South Africa', players: [] },
        { code: 'ENG', name: 'England', players: [] }
      ],
      innings: [],
      currentInnings: 1,
      resultText: null,
      dataUpdatedAt: null,
      coverage: {
        liveScores: true,
        fixtures: true,
        scorecard: false,
        ballByBall: false,
        teams: true,
        players: true,
        series: false
      },
      attribution: null,
      deliveries: []
    });

    // Cross-provider enrichment populates batting/bowling/extras AND copies verified venue
    const enriched = await service.getScorecard('ss-sa-eng-test-2026-12-26');
    expect(cdScorecardCalls).toBe(1);
    expect(enriched?.innings[0]?.battingCard?.[0]?.name).toBe('T. Bavuma');
    expect(enriched?.innings[0]?.bowlingCard?.[0]?.name).toBe('M. Wood');
    expect(enriched?.innings[0]?.extras?.total).toBe(7);

    // Venue persisted & preserved via REST API response
    const saved = await MatchModel.findById('ss-sa-eng-test-2026-12-26').lean();
    expect(saved?.venue).toBe('SuperSport Park, Centurion');

    const apiRes = await request(baseUrl).get('/api/matches/ss-sa-eng-test-2026-12-26');
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.match.venue).toBe('SuperSport Park, Centurion');
  });

  it('allows simulation on legacy demo match when provider/sourceType are missing (undefined) while still blocking real matches', async () => {
    await ensureDemoMatch();
    // Simulate a pre-integration legacy demo document in MongoDB with unset provider & sourceType
    await MatchModel.updateOne(
      { _id: DEMO_MATCH_ID },
      { $unset: { provider: 1, sourceType: 1 } }
    );

    const legacy = await MatchModel.findById(DEMO_MATCH_ID).lean();
    expect(legacy?.provider).toBeUndefined();
    expect(legacy?.sourceType).toBeUndefined();

    // Step 1 Ball succeeds
    const stepped = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 4, extraType: 'NONE' }
    });
    expect(stepped.ballEvent.matchId).toBe(DEMO_MATCH_ID);
    expect(stepped.ballEvent.runsBat).toBe(4);

    // Start Auto & Pause succeed
    const started = await simulatorManager.start(DEMO_MATCH_ID, 3000);
    expect(started.running).toBe(true);
    const paused = await simulatorManager.pause(DEMO_MATCH_ID);
    expect(paused.running).toBe(false);
  });

  it('syncs SportScore UPCOMING fixtures into MongoDB without calling CricketData, prevents duplicates, and protects LIVE/COMPLETED matches', async () => {
    const quota = new CricketDataQuotaManager();
    const health = new CricketDataHealthMonitor();
    let cricketDataCalls = 0;

    const ssProvider = new SportScoreProvider({
      baseUrl: 'https://sportscore.test',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            sport: 'cricket',
            date: '2026-12-27',
            matches: [
              {
                home: 'India',
                away: 'Sri Lanka',
                status: 'upcoming',
                status_text: 'Not started',
                time: '2026-12-27T13:30:00+00:00',
                competition: 'India vs Sri Lanka T20I',
                url: '/cricket/match/india-vs-sri-lanka/',
                home_slug: 'india',
                away_slug: 'sri-lanka'
              },
              {
                home: 'Australia',
                away: 'New Zealand',
                status: 'upcoming',
                status_text: 'Not started',
                time: '2026-12-25T23:30:00+00:00',
                competition: 'Test Series Australia vs New Zealand',
                url: '/cricket/match/australia-vs-new-zealand/',
                home_slug: 'australia',
                away_slug: 'new-zealand'
              },
              {
                home: 'Old A',
                away: 'Old B',
                status: 'finished',
                status_text: 'Finished',
                time: '2026-12-27T02:00:00+00:00',
                url: '/cricket/match/old-a-vs-old-b/',
                home_slug: 'old-a',
                away_slug: 'old-b'
              }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });

    const cdProvider = new CricketDataOrgProvider({
      baseUrl: 'https://api.cricapi.test/v1',
      apiKey: 'fake-key',
      quotaManager: quota,
      healthMonitor: health,
      maxRetries: 0,
      fetchImpl: async () => {
        cricketDataCalls += 1;
        return new Response(JSON.stringify(sampleCricketDataEnvelope([])), { status: 200 });
      }
    });

    const service = new CricketDataService({
      sportScoreProvider: ssProvider,
      cricketDataProvider: cdProvider,
      quotaManager: quota,
      healthMonitor: health
    });

    // Seed an existing LIVE match with same providerMatchId as the 2nd fixture -> MUST NOT be overwritten
    await service.upsertExternalMatch({
      provider: 'sportscore',
      providerMatchId: 'australia-vs-new-zealand-2026-12-25',
      title: 'Australia vs New Zealand',
      format: 'TEST',
      oversLimit: null,
      status: 'LIVE',
      venue: '',
      startTime: new Date('2026-12-25T23:30:00Z'),
      seriesName: 'Test Series Australia vs New Zealand',
      teams: [
        { code: 'AUS', name: 'Australia', players: [] },
        { code: 'NZ', name: 'New Zealand', players: [] }
      ],
      innings: [{ number: 1, battingCode: 'AUS', bowlingCode: 'NZ', runs: 81, wickets: 3, legalBalls: 174, overs: '29.0', runRate: 2.79 }],
      currentInnings: 1,
      resultText: null,
      dataUpdatedAt: null,
      coverage: { liveScores: true, fixtures: true, scorecard: true, ballByBall: false, teams: true, players: false, series: true },
      attribution: { label: 'Powered by SportScore', url: 'https://sportscore.com' },
      deliveries: []
    });

    const cycle1 = await runSportScoreFixturesSyncCycle(service);
    expect(cycle1.executed).toBe(true);
    expect(cycle1.fetched).toBe(3);
    expect(cycle1.upcomingNormalized).toBe(2);
    expect(cycle1.inserted).toBe(1);
    expect(cycle1.skipped).toBe(1);
    expect(cricketDataCalls).toBe(0);

    // Existing LIVE match stays LIVE with its runs intact
    const protectedLive = await MatchModel.findById('ss-australia-vs-new-zealand-2026-12-25').lean();
    expect(protectedLive?.status).toBe('LIVE');
    expect(protectedLive?.innings[0]?.runs).toBe(81);

    // Re-running sync updates existing UPCOMING record instead of duplicating
    quota.reset();
    const cycle2 = await runSportScoreFixturesSyncCycle(service);
    expect(cycle2.inserted).toBe(0);
    expect(cycle2.updated).toBe(1);
    expect(cycle2.skipped).toBe(1);
    expect(await MatchModel.countDocuments({ status: 'UPCOMING' })).toBe(1);

    // GET /api/matches returns the persisted UPCOMING match
    const apiRes = await request(baseUrl).get('/api/matches?status=UPCOMING');
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.matches).toHaveLength(1);
    expect(apiRes.body.matches[0].title).toBe('India vs Sri Lanka');
    expect(apiRes.body.matches[0].attribution?.label).toBe('Powered by SportScore');
    expect(cricketDataCalls).toBe(0);
  });
});
