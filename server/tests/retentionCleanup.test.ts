import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BallEventModel } from '../src/models/BallEvent.js';
import { ChatMessageModel } from '../src/models/ChatMessage.js';
import { InningsSummaryModel } from '../src/models/InningsSummaryDoc.js';
import { MatchModel } from '../src/models/Match.js';
import { PredictionModel } from '../src/models/Prediction.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from '../src/services/demoFixture.js';
import { runCompletedMatchRetentionCleanup } from '../src/services/retentionService.js';

function baseTeams() {
  return [
    { code: 'IND', name: 'India', players: [] },
    { code: 'AUS', name: 'Australia', players: [] }
  ];
}

describe('30-Day Completed Match Data Retention', () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      MatchModel.init(),
      BallEventModel.init(),
      ChatMessageModel.init(),
      InningsSummaryModel.init(),
      PredictionModel.init()
    ]);
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      MatchModel.deleteMany({}),
      BallEventModel.deleteMany({}),
      ChatMessageModel.deleteMany({}),
      InningsSummaryModel.deleteMany({}),
      PredictionModel.deleteMany({})
    ]);
  });

  it('reports eligible old completed matches in dry-run, cleans ONLY eligible details when applied, preserves demo/live/upcoming/recent/admin/predictions, and is idempotent', async () => {
    const now = new Date('2026-12-27T12:00:00Z');
    const oldCompletedAt = new Date('2026-11-20T12:00:00Z'); // 37 days ago
    const recentCompletedAt = new Date('2026-12-10T12:00:00Z'); // 17 days ago
    const fakeUserId = new Types.ObjectId();

    await ensureDemoMatch();

    // 1. Eligible: real completed match > 30 days old
    await MatchModel.create({
      _id: 'cd-old-completed',
      title: 'Old Completed Match',
      format: 'T20',
      oversLimit: 20,
      status: 'COMPLETED',
      isDemo: false,
      sourceType: 'REAL_API',
      provider: 'cricketdata',
      providerMatchId: 'old-1',
      completedAt: oldCompletedAt,
      teams: baseTeams(),
      innings: [
        {
          number: 1,
          battingCode: 'IND',
          bowlingCode: 'AUS',
          runs: 180,
          wickets: 5,
          legalBalls: 120,
          overs: '20.0',
          battingCard: [{ playerId: 'p1', name: 'Batter', runs: 50, balls: 30, fours: 5, sixes: 2, strikeRate: 166.7, dismissal: 'not out', isOut: false, isOnStrike: false }],
          bowlingCard: [{ playerId: 'b1', name: 'Bowler', legalBalls: 24, overs: '4.0', runsConceded: 32, wickets: 2, economy: 8.0, wides: 1, noBalls: 0 }]
        }
      ]
    });

    await BallEventModel.create({
      matchId: 'cd-old-completed',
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
      batter: 'Batter',
      bowler: 'Bowler',
      commentary: null,
      commentaryStatus: 'pending',
      commentarySource: null,
      isAiGenerated: false,
      ts: oldCompletedAt
    });

    await ChatMessageModel.create({
      matchId: 'cd-old-completed',
      userId: fakeUserId,
      userName: 'Fan',
      role: 'fan',
      text: 'Great match!',
      createdAt: oldCompletedAt
    });

    await InningsSummaryModel.create({
      matchId: 'cd-old-completed',
      cycle: 1,
      innings: 1,
      battingCode: 'IND',
      bowlingCode: 'AUS',
      runs: 180,
      wickets: 5,
      overs: '20.0',
      summary: 'Strong innings.',
      highlights: ['Highlight 1', 'Highlight 2', 'Highlight 3'],
      source: 'fallback',
      isAiGenerated: false,
      generatedAt: oldCompletedAt
    });

    // User prediction MUST survive permanently!
    await PredictionModel.create({
      matchId: 'cd-old-completed',
      cycle: 1,
      isDemo: false,
      userId: fakeUserId,
      userName: 'Fan',
      type: 'MATCH_WINNER',
      value: 'IND',
      status: 'WON',
      pointsAwarded: 25
    });

    // 2. Protected: completed < 30 days ago
    await MatchModel.create({
      _id: 'cd-recent-completed',
      title: 'Recent Completed Match',
      format: 'T20',
      oversLimit: 20,
      status: 'COMPLETED',
      isDemo: false,
      sourceType: 'REAL_API',
      provider: 'cricketdata',
      providerMatchId: 'recent-1',
      completedAt: recentCompletedAt,
      teams: baseTeams(),
      innings: []
    });

    // 3. Protected: LIVE match
    await MatchModel.create({
      _id: 'ss-live-1',
      title: 'Live Match',
      format: 'T20',
      oversLimit: 20,
      status: 'LIVE',
      isDemo: false,
      sourceType: 'REAL_API',
      provider: 'sportscore',
      providerMatchId: 'live-1',
      teams: baseTeams(),
      innings: []
    });

    // 4. Protected: UPCOMING match
    await MatchModel.create({
      _id: 'ss-upcoming-1',
      title: 'Upcoming Match',
      format: 'T20',
      oversLimit: 20,
      status: 'UPCOMING',
      isDemo: false,
      sourceType: 'REAL_API',
      provider: 'sportscore',
      providerMatchId: 'upcoming-1',
      teams: baseTeams(),
      innings: []
    });

    // 5. Protected: admin-created completed match > 30 days old (provider: null)
    await MatchModel.create({
      _id: 'admin-custom-old',
      title: 'Admin Match',
      format: 'CUSTOM',
      oversLimit: 10,
      status: 'COMPLETED',
      isDemo: false,
      sourceType: 'SIMULATOR',
      provider: null,
      completedAt: oldCompletedAt,
      teams: baseTeams(),
      innings: []
    });

    // Dry run MUST report counts WITHOUT deleting anything
    const dryReport = await runCompletedMatchRetentionCleanup({
      retentionDays: 30,
      dryRun: true,
      now
    });
    expect(dryReport.eligibleMatchIds).toStrictEqual(['cd-old-completed']);
    expect(dryReport.ballEventsAffected).toBe(1);
    expect(dryReport.inningsSummariesAffected).toBe(1);
    expect(dryReport.chatMessagesAffected).toBe(1);
    expect(dryReport.scorecardsCleared).toBe(1);
    expect(dryReport.protectedMatchesCount).toBe(5);
    expect(await BallEventModel.countDocuments({ matchId: 'cd-old-completed' })).toBe(1);

    // Real cleanup deletes ONLY old external details, preserves predictions & all protected matches
    const applied = await runCompletedMatchRetentionCleanup({
      retentionDays: 30,
      dryRun: false,
      now
    });
    expect(applied.ballEventsAffected).toBe(1);
    expect(applied.inningsSummariesAffected).toBe(1);
    expect(applied.chatMessagesAffected).toBe(1);
    expect(applied.scorecardsCleared).toBe(1);

    expect(await BallEventModel.countDocuments({ matchId: 'cd-old-completed' })).toBe(0);
    expect(await InningsSummaryModel.countDocuments({ matchId: 'cd-old-completed' })).toBe(0);
    expect(await ChatMessageModel.countDocuments({ matchId: 'cd-old-completed' })).toBe(0);
    // Compact match summary survives, detailed scorecard arrays cleared
    const cleaned = await MatchModel.findById('cd-old-completed').lean();
    expect(cleaned?.innings[0]?.runs).toBe(180);
    expect(cleaned?.innings[0]?.battingCard).toBeUndefined();
    expect(cleaned?.innings[0]?.bowlingCard).toBeUndefined();

    // User predictions & leaderboard source data preserved permanently
    expect(await PredictionModel.countDocuments({ matchId: 'cd-old-completed' })).toBe(1);
    // Demo, live, upcoming, recent, and admin matches all preserved
    expect(await MatchModel.findById(DEMO_MATCH_ID)).not.toBeNull();
    expect(await MatchModel.findById('cd-recent-completed')).not.toBeNull();
    expect(await MatchModel.findById('ss-live-1')).not.toBeNull();
    expect(await MatchModel.findById('ss-upcoming-1')).not.toBeNull();
    expect(await MatchModel.findById('admin-custom-old')).not.toBeNull();

    // Idempotent second run reports 0 deletions
    const secondRun = await runCompletedMatchRetentionCleanup({
      retentionDays: 30,
      dryRun: false,
      now
    });
    expect(secondRun.ballEventsAffected).toBe(0);
    expect(secondRun.inningsSummariesAffected).toBe(0);
    expect(secondRun.chatMessagesAffected).toBe(0);
    expect(secondRun.scorecardsCleared).toBe(0);
  });
});
