import type { BallEvent, Match, Team } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { BallEventModel, toPublicBallEvent } from '../models/BallEvent.js';
import { MatchModel, toPublicMatch, type IMatch, type MatchDocument } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import { generateRandomDelivery } from './ballGenerator.js';
import {
  applyDelivery,
  beginSecondInnings,
  type DeliveryInput,
  type EngineMatchState,
  startNextCycle
} from './cricketEngine.js';
import { DEMO_MATCH_ID } from './demoFixture.js';
import { matchEventBus } from './matchEventBus.js';
import { aiService, commentaryWorker } from './ai/aiRuntime.js';
import { generateInningsSummary } from './ai/inningsSummaryService.js';
import { emitWicketNotification } from './wicketNotificationService.js';

function toEngineState(doc: MatchDocument): EngineMatchState {
  const plain = doc.toObject<IMatch>();
  const teamA = plain.teams[0];
  const teamB = plain.teams[1];
  if (!teamA || !teamB) {
    throw new AppError(
      `Match "${plain._id}" is missing required team definitions`,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'INVALID_MATCH_STATE'
    );
  }

  return {
    id: plain._id,
    oversLimit: plain.oversLimit ?? 5,
    status: plain.status,
    cycle: plain.cycle,
    teams: [
      {
        code: teamA.code,
        name: teamA.name,
        color: teamA.color,
        players: teamA.players.map((p) => ({ ...p }))
      },
      {
        code: teamB.code,
        name: teamB.name,
        color: teamB.color,
        players: teamB.players.map((p) => ({ ...p }))
      }
    ],
    currentInnings: plain.currentInnings === 2 ? 2 : 1,
    innings: plain.innings.map((inn) => ({
      number: inn.number,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: inn.overs,
      ...(inn.target !== undefined ? { target: inn.target } : {}),
      ...(inn.runRate !== undefined ? { runRate: inn.runRate } : {}),
      ...(inn.requiredRunRate !== undefined ? { requiredRunRate: inn.requiredRunRate } : {}),
      ...(inn.extras ? { extras: { ...inn.extras } } : {}),
      ...(inn.strikerId !== undefined ? { strikerId: inn.strikerId } : {}),
      ...(inn.nonStrikerId !== undefined ? { nonStrikerId: inn.nonStrikerId } : {}),
      ...(inn.bowlerId !== undefined ? { bowlerId: inn.bowlerId } : {}),
      ...(inn.nextBatterIndex !== undefined ? { nextBatterIndex: inn.nextBatterIndex } : {}),
      ...(inn.battingCard ? { battingCard: inn.battingCard.map((b) => ({ ...b })) } : {}),
      ...(inn.bowlingCard ? { bowlingCard: inn.bowlingCard.map((b) => ({ ...b })) } : {}),
      ...(inn.fallOfWickets ? { fallOfWickets: inn.fallOfWickets.map((f) => ({ ...f })) } : {})
    })),
    seq: plain.seq,
    resultText: plain.resultText
  };
}

function getBowlingTeam(teams: [Team, Team], state: EngineMatchState): Team {
  const active = state.innings.find((i) => i.number === state.currentInnings);
  if (!active) return teams[1];
  return teams.find((t) => t.code.toUpperCase() === active.bowlingCode.toUpperCase()) ?? teams[1];
}

/**
 * Retrieves persisted ball events strictly after `sinceSeq` in ascending sequence order.
 */
export async function getBallsSince(matchId: string, sinceSeq = 0): Promise<BallEvent[]> {
  const exists = await MatchModel.exists({ _id: matchId });
  if (!exists) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  const docs = await BallEventModel.find({
    matchId,
    seq: { $gt: sinceSeq }
  })
    .sort({ seq: 1 })
    .lean();

  return docs.map((doc) => toPublicBallEvent(doc));
}

export interface StepMatchOptions {
  delivery?: DeliveryInput;
  allowCycleRollover?: boolean;
  rng?: () => number;
  now?: Date;
}

export interface StepMatchResult {
  match: Match;
  ballEvent: BallEvent;
  overCompleted: boolean;
  inningsCompleted: boolean;
  matchCompleted: boolean;
}

/**
 * Advances a match by exactly one delivery using optimistic concurrency control on `version`
 * and a unique `{ matchId, seq }` index on `ball_events`.
 * Never resets `seq`, even when rolling over a completed demo match to its next cycle.
 */
export async function stepMatchSimulation(
  matchId: string,
  options: StepMatchOptions = {}
): Promise<StepMatchResult> {
  const allowCycleRollover = options.allowCycleRollover ?? matchId === DEMO_MATCH_ID;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const doc = await MatchModel.findById(matchId);
    if (!doc) {
      throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
    }

    // Strict source isolation: real external API matches MUST NEVER receive fabricated simulator deliveries
    // Use Boolean(doc.provider) so legacy documents where `provider` is undefined are treated as simulator matches
    if (
      Boolean(doc.provider) ||
      doc.sourceType === 'REAL_API' ||
      doc.sourceType === 'API_UNAVAILABLE'
    ) {
      throw new AppError(
        `Match "${matchId}" is backed by an external real cricket data provider and cannot be simulated`,
        HTTP_STATUS.CONFLICT,
        'REAL_MATCH_SIMULATION_FORBIDDEN'
      );
    }

    let state = toEngineState(doc);

    if (state.status === 'COMPLETED') {
      if (!allowCycleRollover) {
        throw new AppError(
          `Match "${matchId}" is already completed`,
          HTTP_STATUS.CONFLICT,
          'MATCH_COMPLETED'
        );
      }
      state = startNextCycle(state);
    } else if (state.status === 'INNINGS_BREAK') {
      state = beginSecondInnings(state);
    }

    // Re-align seq safety check against latest persisted BallEvent (guards crash-between-writes recovery)
    const latestBall = await BallEventModel.findOne({ matchId })
      .sort({ seq: -1 })
      .select('seq')
      .lean();
    if (latestBall && latestBall.seq > state.seq) {
      state.seq = latestBall.seq;
    }

    const bowlingTeam = getBowlingTeam(state.teams, state);
    const delivery = options.delivery ?? generateRandomDelivery(bowlingTeam, options.rng);
    const now = options.now ?? new Date();

    const applied = applyDelivery(state, delivery, now);

    // Atomic conditional update guarded by `version` so concurrent writers never stomp state
    const updatedDoc = await MatchModel.findOneAndUpdate(
      { _id: matchId, version: doc.version },
      {
        $set: {
          status: applied.nextState.status,
          cycle: applied.nextState.cycle,
          currentInnings: applied.nextState.currentInnings,
          innings: applied.nextState.innings,
          seq: applied.nextState.seq,
          resultText: applied.nextState.resultText,
          'simulator.lastTickAt': now
        },
        $inc: { version: 1 }
      },
      { new: true }
    );

    if (!updatedDoc) {
      // Optimistic lock conflict — retry on latest version
      if (attempt < maxAttempts) continue;
      throw new AppError(
        `Concurrent update conflict while advancing match "${matchId}"`,
        HTTP_STATUS.CONFLICT,
        'CONCURRENCY_CONFLICT'
      );
    }

    try {
      await BallEventModel.create({
        matchId: applied.ballEvent.matchId,
        seq: applied.ballEvent.seq,
        cycle: applied.ballEvent.cycle,
        innings: applied.ballEvent.innings,
        over: applied.ballEvent.over,
        ballInOver: applied.ballEvent.ballInOver,
        isLegalDelivery: applied.ballEvent.isLegalDelivery,
        runsBat: applied.ballEvent.runsBat,
        runsExtra: applied.ballEvent.runsExtra,
        extraType: applied.ballEvent.extraType,
        runsTotal: applied.ballEvent.runsTotal,
        wicket: applied.ballEvent.wicket,
        score: applied.ballEvent.score,
        batter: applied.ballEvent.batter,
        bowler: applied.ballEvent.bowler,
        commentary: applied.ballEvent.commentary,
        commentaryStatus: applied.ballEvent.commentaryStatus,
        commentarySource: applied.ballEvent.commentarySource,
        isAiGenerated: applied.ballEvent.isAiGenerated,
        ts: now
      });
    } catch (err) {
      const code = (err as { code?: number }).code;
      if (code === 11000) {
        if (attempt < maxAttempts) continue;
        throw new AppError(
          `Duplicate ball sequence ${applied.ballEvent.seq} detected for match "${matchId}"`,
          HTTP_STATUS.CONFLICT,
          'DUPLICATE_BALL_SEQ'
        );
      }
      throw err;
    }

    const publicMatch = toPublicMatch(updatedDoc);

    // Publish ONLY after MongoDB persistence succeeds (never broadcast uncommitted events)
    await matchEventBus.publishBallEvent(applied.ballEvent, publicMatch);
    // Push full updated match snapshot (battingCard, bowlingCard, striker/nonStriker, bowler, CRR/RRR) on EVERY delivery
    matchEventBus.publishMatchUpdate(publicMatch);

    // Wicket Notification System: emit unique live wicket alert (+ optional Web Push when VAPID configured)
    if (applied.ballEvent.wicket) {
      await emitWicketNotification(publicMatch, applied.ballEvent);
    }

    // M6-A: Fire-and-forget async AI commentary (skip background enqueue inside NODE_ENV=test unless explicitly invoked)
    if (process.env.NODE_ENV !== 'test') {
      commentaryWorker.enqueue(applied.ballEvent);
    }

    // G2: Fire-and-forget async AI innings summary on innings completion
    if (
      applied.inningsCompleted &&
      (applied.ballEvent.innings === 1 || applied.ballEvent.innings === 2) &&
      process.env.NODE_ENV !== 'test'
    ) {
      void generateInningsSummary(
        applied.ballEvent.matchId,
        applied.ballEvent.cycle,
        applied.ballEvent.innings,
        aiService
      ).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[AI] Innings summary generation failed: ${msg}`);
      });
    }

    return {
      match: publicMatch,
      ballEvent: applied.ballEvent,
      overCompleted: applied.overCompleted,
      inningsCompleted: applied.inningsCompleted,
      matchCompleted: applied.matchCompleted
    };
  }

  throw new AppError(
    `Failed to advance match "${matchId}" after retries`,
    HTTP_STATUS.CONFLICT,
    'CONCURRENCY_CONFLICT'
  );
}
