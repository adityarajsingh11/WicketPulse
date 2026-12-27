import { BallEventModel } from '../models/BallEvent.js';
import { ChatMessageModel } from '../models/ChatMessage.js';
import { InningsSummaryModel } from '../models/InningsSummaryDoc.js';
import { MatchModel } from '../models/Match.js';
import { DEMO_MATCH_ID } from './demoFixture.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface RetentionCleanupOptions {
  retentionDays?: number;
  dryRun?: boolean;
  now?: Date;
}

export interface RetentionCleanupReport {
  dryRun: boolean;
  retentionDays: number;
  cutoffIso: string;
  eligibleMatchIds: string[];
  eligibleCount: number;
  ballEventsAffected: number;
  inningsSummariesAffected: number;
  chatMessagesAffected: number;
  scorecardsCleared: number;
  protectedMatchesCount: number;
  ranAt: string;
}

/**
 * Safely cleans heavy completed match details older than `retentionDays` (default 30)
 * using `completedAt` (NEVER `updatedAt`).
 *
 * Strictly protected (NEVER deleted or cleared):
 * - Demo match (`_id === "demo"` or `isDemo === true`)
 * - Admin-created / simulator matches (`provider === null` / unset or `sourceType === "SIMULATOR"`)
 * - `UPCOMING`, `LIVE`, and `INNINGS_BREAK` matches
 * - Completed matches younger than `retentionDays` or missing `completedAt`
 * - Permanent user records: `predictions`, `predictionsettlements`, `users`, `userachievements`
 *
 * Idempotent: running repeatedly clears each match's detailed arrays/events at most once.
 */
export async function runCompletedMatchRetentionCleanup(
  options: RetentionCleanupOptions = {}
): Promise<RetentionCleanupReport> {
  const retentionDays = Math.max(1, Math.floor(options.retentionDays ?? 30));
  const dryRun = options.dryRun ?? true;
  const now = options.now ?? new Date();
  const cutoff = new Date(now.getTime() - retentionDays * MS_PER_DAY);

  const eligibleFilter = {
    _id: { $ne: DEMO_MATCH_ID },
    isDemo: { $ne: true },
    provider: { $in: ['sportscore', 'cricketdata'] },
    sourceType: { $ne: 'SIMULATOR' },
    status: 'COMPLETED',
    completedAt: { $ne: null, $lt: cutoff }
  };

  const [eligibleDocs, totalMatches] = await Promise.all([
    MatchModel.find(eligibleFilter).select('_id innings').lean(),
    MatchModel.countDocuments()
  ]);

  const eligibleMatchIds = eligibleDocs.map((doc) => doc._id);
  const protectedMatchesCount = Math.max(0, totalMatches - eligibleMatchIds.length);

  if (eligibleMatchIds.length === 0) {
    return {
      dryRun,
      retentionDays,
      cutoffIso: cutoff.toISOString(),
      eligibleMatchIds: [],
      eligibleCount: 0,
      ballEventsAffected: 0,
      inningsSummariesAffected: 0,
      chatMessagesAffected: 0,
      scorecardsCleared: 0,
      protectedMatchesCount,
      ranAt: now.toISOString()
    };
  }

  const docsWithScorecards = eligibleDocs.filter((doc) =>
    doc.innings.some(
      (inn) =>
        (inn.battingCard?.length ?? 0) > 0 ||
        (inn.bowlingCard?.length ?? 0) > 0 ||
        (inn.fallOfWickets?.length ?? 0) > 0
    )
  );

  if (dryRun) {
    const [ballCount, summaryCount, chatCount] = await Promise.all([
      BallEventModel.countDocuments({ matchId: { $in: eligibleMatchIds } }),
      InningsSummaryModel.countDocuments({ matchId: { $in: eligibleMatchIds } }),
      ChatMessageModel.countDocuments({ matchId: { $in: eligibleMatchIds } })
    ]);

    return {
      dryRun: true,
      retentionDays,
      cutoffIso: cutoff.toISOString(),
      eligibleMatchIds,
      eligibleCount: eligibleMatchIds.length,
      ballEventsAffected: ballCount,
      inningsSummariesAffected: summaryCount,
      chatMessagesAffected: chatCount,
      scorecardsCleared: docsWithScorecards.length,
      protectedMatchesCount,
      ranAt: now.toISOString()
    };
  }

  const [ballRes, summaryRes, chatRes] = await Promise.all([
    BallEventModel.deleteMany({ matchId: { $in: eligibleMatchIds } }),
    InningsSummaryModel.deleteMany({ matchId: { $in: eligibleMatchIds } }),
    ChatMessageModel.deleteMany({ matchId: { $in: eligibleMatchIds } })
  ]);

  let scorecardsCleared = 0;
  for (const doc of docsWithScorecards) {
    const strippedInnings = doc.innings.map((inn) => ({
      number: inn.number,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: inn.overs,
      ...(inn.target !== undefined ? { target: inn.target } : {}),
      ...(inn.runRate !== undefined ? { runRate: inn.runRate } : {})
    }));

    await MatchModel.updateOne(
      { _id: doc._id },
      { $set: { innings: strippedInnings } }
    );
    scorecardsCleared += 1;
  }

  return {
    dryRun: false,
    retentionDays,
    cutoffIso: cutoff.toISOString(),
    eligibleMatchIds,
    eligibleCount: eligibleMatchIds.length,
    ballEventsAffected: ballRes.deletedCount,
    inningsSummariesAffected: summaryRes.deletedCount,
    chatMessagesAffected: chatRes.deletedCount,
    scorecardsCleared,
    protectedMatchesCount,
    ranAt: now.toISOString()
  };
}
