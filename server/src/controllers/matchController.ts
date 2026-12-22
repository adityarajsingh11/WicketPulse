import type { RequestHandler } from 'express';
import type {
  BallEvent,
  BallsResponse,
  MatchesResponse,
  MatchResponse,
  MatchStatus,
  SimulateResponse
} from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { DEMO_MATCH_ID } from '../services/demoFixture.js';
import { getBallsSince, stepMatchSimulation } from '../services/liveMatchService.js';
import {
  createMatch,
  deleteMatch,
  getMatchById,
  listMatches,
  updateMatch
} from '../services/matchService.js';
import { simulatorManager } from '../services/simulatorService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { CreateMatchBody, SimulateBody, UpdateMatchBody } from '../utils/validation.js';

export const getMatches: RequestHandler = asyncHandler(async (req, res) => {
  const status = req.query.status as MatchStatus | undefined;
  const matches = await listMatches(status);
  const payload: MatchesResponse = { matches };
  res.status(HTTP_STATUS.OK).json(payload);
});

export const getMatch: RequestHandler = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const match = await getMatchById(id);
  const payload: MatchResponse = { match };
  res.status(HTTP_STATUS.OK).json(payload);
});

/**
 * Mandatory contract: GET /api/matches/:id/balls?since=<seq>
 * MUST return exact top-level shape: { "balls": [...] }
 */
export const getMatchBalls: RequestHandler = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const sinceRaw = req.query.since;
  const since = typeof sinceRaw === 'number' ? sinceRaw : Number(sinceRaw ?? 0);
  const balls = await getBallsSince(id, Number.isInteger(since) && since >= 0 ? since : 0);
  const payload: BallsResponse = { balls };
  res.status(HTTP_STATUS.OK).json(payload);
});

export const createMatchHandler: RequestHandler = asyncHandler(async (req, res) => {
  const match = await createMatch(req.body as CreateMatchBody, req.user?.id);
  const payload: MatchResponse = { match };
  res.status(HTTP_STATUS.CREATED).json(payload);
});

export const updateMatchHandler: RequestHandler = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const match = await updateMatch(id, req.body as UpdateMatchBody);
  const payload: MatchResponse = { match };
  res.status(HTTP_STATUS.OK).json(payload);
});

export const deleteMatchHandler: RequestHandler = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  await simulatorManager.pause(id);
  await deleteMatch(id);
  res.status(HTTP_STATUS.OK).json({ deleted: true, id });
});

/**
 * Admin-only simulator control: POST /api/matches/:id/simulate
 */
export const simulateMatchHandler: RequestHandler = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const body = req.body as SimulateBody;
  const simulatedBalls: BallEvent[] = [];

  if (body.action === 'start') {
    const simStatus = await simulatorManager.start(id, body.intervalMs ?? 3000);
    const match = await simulatorManager.getMatchSnapshot(id);
    const payload: SimulateResponse = { match, simulatedBalls, simulator: simStatus };
    res.status(HTTP_STATUS.OK).json(payload);
    return;
  }

  if (body.action === 'pause') {
    const simStatus = await simulatorManager.pause(id);
    const match = await simulatorManager.getMatchSnapshot(id);
    const payload: SimulateResponse = { match, simulatedBalls, simulator: simStatus };
    res.status(HTTP_STATUS.OK).json(payload);
    return;
  }

  if (body.action === 'status') {
    const match = await simulatorManager.getMatchSnapshot(id);
    const payload: SimulateResponse = {
      match,
      simulatedBalls,
      simulator: simulatorManager.getStatus(id)
    };
    res.status(HTTP_STATUS.OK).json(payload);
    return;
  }

  // Default: action === 'step'
  let latestMatch = await getMatchById(id);
  for (let i = 0; i < body.count; i++) {
    const step = await stepMatchSimulation(id, {
      delivery: i === 0 ? body.delivery : undefined,
      allowCycleRollover: id === DEMO_MATCH_ID
    });
    latestMatch = step.match;
    simulatedBalls.push(step.ballEvent);
  }

  const payload: SimulateResponse = {
    match: latestMatch,
    simulatedBalls,
    simulator: simulatorManager.getStatus(id)
  };
  res.status(HTTP_STATUS.OK).json(payload);
});
