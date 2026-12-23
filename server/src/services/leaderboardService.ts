import { Types } from 'mongoose';
import type {
  LeaderboardEntry,
  LeaderboardResponse,
  LeaderboardScope,
  User,
  UserProfileStats
} from '@shared/types';
import { PredictionModel, toPublicPrediction } from '../models/Prediction.js';
import { getUserAchievements } from './achievementService.js';
import { matchEventBus } from './matchEventBus.js';

const LEADERBOARD_CACHE_TTL_SECONDS = 60;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function getLeaderboardCacheKey(scope: LeaderboardScope, matchId?: string): string {
  if (matchId) {
    return `wicketpulse:leaderboard:match:${matchId}`;
  }
  return `wicketpulse:leaderboard:${scope}`;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

interface RawAggEntry {
  _id: Types.ObjectId;
  userName: string;
  points: number;
  wonCount: number;
  lostCount: number;
  totalPredictions: number;
}

async function computeLeaderboardEntries(
  scope: LeaderboardScope,
  limit: number,
  matchId?: string
): Promise<LeaderboardEntry[]> {
  const matchStage: Record<string, unknown> = {
    status: { $in: ['WON', 'LOST'] }
  };

  if (matchId) {
    matchStage.matchId = matchId;
  } else if (scope === 'weekly') {
    matchStage.settledAt = { $gte: new Date(Date.now() - WEEK_MS) };
  }

  const rows = await PredictionModel.aggregate<RawAggEntry>([
    { $match: matchStage },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        points: { $sum: '$pointsAwarded' },
        wonCount: {
          $sum: { $cond: [{ $eq: ['$status', 'WON'] }, 1, 0] }
        },
        lostCount: {
          $sum: { $cond: [{ $eq: ['$status', 'LOST'] }, 1, 0] }
        },
        totalPredictions: { $sum: 1 }
      }
    },
    { $sort: { points: -1, wonCount: -1, totalPredictions: 1, userName: 1 } },
    { $limit: limit }
  ]);

  return rows.map((row, index) => {
    const decided = row.wonCount + row.lostCount;
    return {
      rank: index + 1,
      userId: row._id.toString(),
      userName: row.userName,
      points: row.points,
      wonCount: row.wonCount,
      lostCount: row.lostCount,
      totalPredictions: row.totalPredictions,
      accuracy: decided > 0 ? round1((row.wonCount / decided) * 100) : 0
    };
  });
}

export async function getLeaderboard(
  scope: LeaderboardScope,
  limit = 50,
  matchId?: string
): Promise<LeaderboardResponse> {
  const cacheKey = getLeaderboardCacheKey(scope, matchId);
  const transport = matchEventBus.getTransport();

  // Read from Redis cache when available (MongoDB remains source of truth)
  if (transport?.isAvailable() && transport.getCache) {
    const cachedRaw = await transport.getCache(cacheKey);
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw) as LeaderboardResponse;
        if (Array.isArray(parsed.entries)) {
          return {
            ...parsed,
            cached: true,
            entries: parsed.entries.slice(0, limit)
          };
        }
      } catch {
        // Ignore corrupted cache entry and recompute from MongoDB
      }
    }
  }

  const entries = await computeLeaderboardEntries(scope, limit, matchId);
  const response: LeaderboardResponse = {
    scope,
    ...(matchId ? { matchId } : {}),
    cached: false,
    generatedAt: new Date().toISOString(),
    entries
  };

  if (transport?.isAvailable() && transport.setCache) {
    await transport.setCache(cacheKey, JSON.stringify(response), LEADERBOARD_CACHE_TTL_SECONDS);
  }

  return response;
}

export async function invalidateLeaderboardCaches(matchId?: string): Promise<void> {
  const transport = matchEventBus.getTransport();
  if (!transport?.isAvailable() || !transport.deleteCache) {
    return;
  }

  const keys = [
    getLeaderboardCacheKey('global'),
    getLeaderboardCacheKey('weekly'),
    ...(matchId ? [getLeaderboardCacheKey('global', matchId)] : [])
  ];
  await transport.deleteCache(...keys);
}

export async function getUserProfileStats(user: User): Promise<UserProfileStats> {
  const userId = new Types.ObjectId(user.id);

  const [predictions, achievements, globalBoard, weeklyBoard] = await Promise.all([
    PredictionModel.find({ userId }).sort({ createdAt: -1 }).limit(50).lean(),
    getUserAchievements(user.id),
    getLeaderboard('global', 100),
    getLeaderboard('weekly', 100)
  ]);

  let totalPoints = 0;
  let wonCount = 0;
  let lostCount = 0;
  let voidCount = 0;
  let pendingCount = 0;

  for (const p of predictions) {
    if (p.status === 'WON') {
      wonCount += 1;
      totalPoints += p.pointsAwarded;
    } else if (p.status === 'LOST') {
      lostCount += 1;
      totalPoints += p.pointsAwarded;
    } else if (p.status === 'VOID') {
      voidCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const decided = wonCount + lostCount;
  const accuracy = decided > 0 ? round1((wonCount / decided) * 100) : 0;

  const globalEntry = globalBoard.entries.find((e) => e.userId === user.id);
  const weeklyEntry = weeklyBoard.entries.find((e) => e.userId === user.id);

  return {
    user,
    totalPoints,
    totalPredictions: predictions.length,
    wonCount,
    lostCount,
    voidCount,
    pendingCount,
    accuracy,
    globalRank: globalEntry?.rank ?? null,
    weeklyRank: weeklyEntry?.rank ?? null,
    achievements,
    recentPredictions: predictions.slice(0, 20).map((doc) => toPublicPrediction(doc))
  };
}
