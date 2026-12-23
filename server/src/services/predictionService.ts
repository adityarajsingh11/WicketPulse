import { Types } from 'mongoose';
import type {
  MatchPrediction,
  MatchPredictionsResponse,
  PredictionType,
  PredictionTypeSummary,
  SettlePredictionsResponse,
  User
} from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MatchModel, type MatchDocument } from '../models/Match.js';
import { PredictionModel, toPublicPrediction } from '../models/Prediction.js';
import { PredictionSettlementModel } from '../models/PredictionSettlement.js';
import { AppError } from '../utils/AppError.js';
import type { SettlePredictionsBody, SubmitPredictionBody } from '../utils/validation.js';
import { evaluatePredictionAchievements } from './achievementService.js';
import { invalidateLeaderboardCaches } from './leaderboardService.js';
import { matchEventBus } from './matchEventBus.js';
import { SCORING_RULES } from './predictionConfig.js';

function getEffectiveDeadline(match: MatchDocument): Date | null {
  if (match.predictionDeadline) {
    return new Date(match.predictionDeadline);
  }
  if (match.startTime) {
    return new Date(match.startTime);
  }
  return null;
}

function isMatchDemo(match: MatchDocument): boolean {
  return match.isDemo === true || match._id === 'demo';
}

export function isPredictionLocked(match: MatchDocument, now: Date = new Date()): boolean {
  if (match.status === 'COMPLETED' || match.status === 'INNINGS_BREAK') {
    return true;
  }

  const deadline = getEffectiveDeadline(match);
  if (deadline && now.getTime() >= deadline.getTime()) {
    return true;
  }

  // Real (non-demo) matches lock automatically once play begins if no future explicit deadline is set
  if (!isMatchDemo(match) && !deadline && match.status === 'LIVE') {
    return true;
  }

  return false;
}

function normalizeAndValidatePredictionValue(
  match: MatchDocument,
  type: PredictionType,
  rawValue: string | number
): string {
  const validTeamCodes = new Set(match.teams.map((t) => t.code.toUpperCase()));

  if (type === 'MATCH_WINNER' || type === 'TOSS_WINNER') {
    if (typeof rawValue !== 'string') {
      throw new AppError(
        `Prediction value for ${type} must be a team code string`,
        HTTP_STATUS.BAD_REQUEST,
        'VALIDATION_ERROR'
      );
    }
    const normalized = rawValue.trim().toUpperCase();
    if (!validTeamCodes.has(normalized)) {
      throw new AppError(
        `Invalid team code "${normalized}". Must be one of: ${[...validTeamCodes].join(', ')}`,
        HTTP_STATUS.BAD_REQUEST,
        'INVALID_PREDICTION_VALUE'
      );
    }
    return normalized;
  }

  // FIRST_INNINGS_SCORE
  const numeric = typeof rawValue === 'number' ? rawValue : Number(rawValue);
  if (!Number.isInteger(numeric) || numeric < 0 || numeric > 600) {
    throw new AppError(
      'FIRST_INNINGS_SCORE prediction must be an integer between 0 and 600',
      HTTP_STATUS.BAD_REQUEST,
      'INVALID_PREDICTION_VALUE'
    );
  }
  return String(numeric);
}

export async function getMatchPredictions(
  matchId: string,
  user?: User
): Promise<MatchPredictionsResponse> {
  const match = await MatchModel.findById(matchId);
  if (!match) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  const deadline = getEffectiveDeadline(match);
  const locked = isPredictionLocked(match);

  const aggRows = await PredictionModel.aggregate<{
    _id: { type: PredictionType; value: string };
    count: number;
  }>([
    { $match: { matchId, cycle: match.cycle } },
    {
      $group: {
        _id: { type: '$type', value: '$value' },
        count: { $sum: 1 }
      }
    }
  ]);

  const types: PredictionType[] = ['MATCH_WINNER', 'TOSS_WINNER', 'FIRST_INNINGS_SCORE'];
  const summaryMap = new Map<PredictionType, PredictionTypeSummary>();
  for (const t of types) {
    summaryMap.set(t, { type: t, totalCount: 0, countsByValue: {} });
  }

  for (const row of aggRows) {
    const entry = summaryMap.get(row._id.type);
    if (entry) {
      entry.totalCount += row.count;
      entry.countsByValue[row._id.value] = row.count;
    }
  }

  let userPredictions: MatchPrediction[] = [];
  if (user && Types.ObjectId.isValid(user.id)) {
    const docs = await PredictionModel.find({
      matchId,
      cycle: match.cycle,
      userId: new Types.ObjectId(user.id)
    })
      .sort({ createdAt: -1 })
      .lean();
    userPredictions = docs.map((d) => toPublicPrediction(d));
  }

  return {
    matchId: match._id,
    cycle: match.cycle,
    isDemo: isMatchDemo(match),
    predictionDeadline: deadline ? deadline.toISOString() : null,
    locked,
    scoringRules: { ...SCORING_RULES },
    summaries: types.map((t) => summaryMap.get(t)!),
    userPredictions
  };
}

export async function upsertPrediction(
  matchId: string,
  user: User,
  body: SubmitPredictionBody
): Promise<{ prediction: MatchPrediction; updated: boolean }> {
  const match = await MatchModel.findById(matchId);
  if (!match) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  if (isPredictionLocked(match)) {
    throw new AppError(
      'Predictions are locked for this match because the deadline has passed or the match is underway',
      HTTP_STATUS.CONFLICT,
      'PREDICTIONS_LOCKED'
    );
  }

  const existingSettlement = await PredictionSettlementModel.exists({
    matchId,
    cycle: match.cycle
  });
  if (existingSettlement) {
    throw new AppError(
      'Predictions for this match cycle have already been settled',
      HTTP_STATUS.CONFLICT,
      'ALREADY_SETTLED'
    );
  }

  const normalizedValue = normalizeAndValidatePredictionValue(match, body.type, body.value);
  const userId = new Types.ObjectId(user.id);

  const existing = await PredictionModel.findOne({
    matchId,
    cycle: match.cycle,
    userId,
    type: body.type
  });

  if (existing) {
    if (existing.status !== 'PENDING') {
      throw new AppError(
        'Cannot modify a prediction that has already been settled',
        HTTP_STATUS.CONFLICT,
        'ALREADY_SETTLED'
      );
    }
    existing.value = normalizedValue;
    existing.userName = user.name;
    await existing.save();
    return { prediction: toPublicPrediction(existing), updated: true };
  }

  const created = await PredictionModel.create({
    matchId,
    cycle: match.cycle,
    isDemo: isMatchDemo(match),
    userId,
    userName: user.name,
    type: body.type,
    value: normalizedValue,
    status: 'PENDING',
    pointsAwarded: 0,
    actualValue: null,
    settledAt: null
  });

  await evaluatePredictionAchievements(user.id);
  return { prediction: toPublicPrediction(created), updated: false };
}

function scoreFirstInningsPrediction(predicted: number, actual: number): {
  status: 'WON' | 'LOST';
  points: number;
} {
  const diff = Math.abs(predicted - actual);
  if (diff === 0) return { status: 'WON', points: SCORING_RULES.scoreExactPoints };
  if (diff <= 5) return { status: 'WON', points: SCORING_RULES.scoreWithin5Points };
  if (diff <= 15) return { status: 'WON', points: SCORING_RULES.scoreWithin15Points };
  return { status: 'LOST', points: 0 };
}

/**
 * Atomically settles predictions for a match cycle using verified results.
 * Guarantees idempotency (never settles twice / never awards duplicate points).
 * Blocks simulated results from ever settling real (non-demo) matches.
 */
export async function settleMatchPredictions(
  matchId: string,
  adminUser: User,
  body: SettlePredictionsBody
): Promise<SettlePredictionsResponse> {
  const match = await MatchModel.findById(matchId);
  if (!match) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  if (!body.verified) {
    throw new AppError(
      'Predictions can only be settled using verified results',
      HTTP_STATUS.BAD_REQUEST,
      'RESULT_NOT_VERIFIED'
    );
  }

  const demoMatch = isMatchDemo(match);
  if (body.source === 'simulator' && !demoMatch) {
    throw new AppError(
      'Simulated results cannot be used to settle real-match predictions',
      HTTP_STATUS.FORBIDDEN,
      'SIMULATED_RESULT_FORBIDDEN'
    );
  }

  const validTeamCodes = new Set(match.teams.map((t) => t.code.toUpperCase()));
  if (body.outcome === 'NORMAL') {
    if (!body.winnerCode || !validTeamCodes.has(body.winnerCode.toUpperCase())) {
      throw new AppError(
        'A valid winnerCode matching one of the match teams is required for NORMAL outcome',
        HTTP_STATUS.BAD_REQUEST,
        'VALIDATION_ERROR'
      );
    }
  }
  if (body.tossWinnerCode && !validTeamCodes.has(body.tossWinnerCode.toUpperCase())) {
    throw new AppError(
      'tossWinnerCode must match one of the match teams',
      HTTP_STATUS.BAD_REQUEST,
      'VALIDATION_ERROR'
    );
  }

  const settledAt = new Date();

  // Atomically claim the settlement lock via unique index `{ matchId, cycle }`
  try {
    await PredictionSettlementModel.create({
      matchId,
      cycle: match.cycle,
      isDemo: demoMatch,
      outcome: body.outcome,
      verified: true,
      source: body.source,
      winnerCode: body.winnerCode?.toUpperCase() ?? null,
      tossWinnerCode: body.tossWinnerCode?.toUpperCase() ?? null,
      firstInningsScore: body.firstInningsScore ?? null,
      settledCount: 0,
      wonCount: 0,
      lostCount: 0,
      voidCount: 0,
      totalPointsAwarded: 0,
      settledBy: Types.ObjectId.isValid(adminUser.id) ? new Types.ObjectId(adminUser.id) : null,
      settledAt
    });
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code === 11000) {
      throw new AppError(
        `Predictions for match "${matchId}" (cycle ${match.cycle}) have already been settled`,
        HTTP_STATUS.CONFLICT,
        'ALREADY_SETTLED'
      );
    }
    throw err;
  }

  const pendingPredictions = await PredictionModel.find({
    matchId,
    cycle: match.cycle,
    status: 'PENDING'
  });

  let wonCount = 0;
  let lostCount = 0;
  let voidCount = 0;
  let totalPointsAwarded = 0;
  const affectedUsers = new Set<string>();

  for (const pred of pendingPredictions) {
    affectedUsers.add(pred.userId.toString());

    if (body.outcome === 'ABANDONED' || body.outcome === 'NO_RESULT') {
      pred.status = 'VOID';
      pred.pointsAwarded = 0;
      pred.actualValue = body.outcome;
      pred.settledAt = settledAt;
      voidCount += 1;
      await pred.save();
      continue;
    }

    if (pred.type === 'MATCH_WINNER') {
      if (body.outcome === 'TIE') {
        pred.status = 'VOID';
        pred.pointsAwarded = 0;
        pred.actualValue = 'TIE';
        voidCount += 1;
      } else if (pred.value.toUpperCase() === body.winnerCode?.toUpperCase()) {
        pred.status = 'WON';
        pred.pointsAwarded = SCORING_RULES.matchWinnerPoints;
        pred.actualValue = body.winnerCode.toUpperCase();
        wonCount += 1;
        totalPointsAwarded += pred.pointsAwarded;
      } else {
        pred.status = 'LOST';
        pred.pointsAwarded = 0;
        pred.actualValue = body.winnerCode?.toUpperCase() ?? null;
        lostCount += 1;
      }
      pred.settledAt = settledAt;
      await pred.save();
      continue;
    }

    if (pred.type === 'TOSS_WINNER') {
      if (!body.tossWinnerCode) {
        pred.status = 'VOID';
        pred.pointsAwarded = 0;
        pred.actualValue = 'UNAVAILABLE';
        voidCount += 1;
      } else if (pred.value.toUpperCase() === body.tossWinnerCode.toUpperCase()) {
        pred.status = 'WON';
        pred.pointsAwarded = SCORING_RULES.tossWinnerPoints;
        pred.actualValue = body.tossWinnerCode.toUpperCase();
        wonCount += 1;
        totalPointsAwarded += pred.pointsAwarded;
      } else {
        pred.status = 'LOST';
        pred.pointsAwarded = 0;
        pred.actualValue = body.tossWinnerCode.toUpperCase();
        lostCount += 1;
      }
      pred.settledAt = settledAt;
      await pred.save();
      continue;
    }

    // FIRST_INNINGS_SCORE
    if (body.firstInningsScore === undefined) {
      pred.status = 'VOID';
      pred.pointsAwarded = 0;
      pred.actualValue = 'UNAVAILABLE';
      voidCount += 1;
    } else {
      const scored = scoreFirstInningsPrediction(Number(pred.value), body.firstInningsScore);
      pred.status = scored.status;
      pred.pointsAwarded = scored.points;
      pred.actualValue = String(body.firstInningsScore);
      if (scored.status === 'WON') {
        wonCount += 1;
        totalPointsAwarded += scored.points;
      } else {
        lostCount += 1;
      }
    }
    pred.settledAt = settledAt;
    await pred.save();
  }

  const settledCount = wonCount + lostCount + voidCount;
  await PredictionSettlementModel.updateOne(
    { matchId, cycle: match.cycle },
    {
      $set: {
        settledCount,
        wonCount,
        lostCount,
        voidCount,
        totalPointsAwarded
      }
    }
  );

  // Evaluate achievement badges for every impacted user
  await Promise.all([...affectedUsers].map((uid) => evaluatePredictionAchievements(uid)));

  // Invalidate Redis leaderboard caches after scoring changes
  await invalidateLeaderboardCaches(matchId);

  // Broadcast live settlement notification via existing WebSocket + Redis Pub/Sub
  await matchEventBus.publishPredictionSettled(matchId, match.cycle, body.outcome, settledCount);

  return {
    matchId,
    cycle: match.cycle,
    outcome: body.outcome,
    settledCount,
    wonCount,
    lostCount,
    voidCount,
    totalPointsAwarded,
    settledAt: settledAt.toISOString()
  };
}
