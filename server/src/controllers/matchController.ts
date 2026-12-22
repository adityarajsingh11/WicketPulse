import type { RequestHandler } from 'express';
import type { MatchesResponse, MatchResponse, MatchStatus } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  createMatch,
  deleteMatch,
  getMatchById,
  listMatches,
  updateMatch
} from '../services/matchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { CreateMatchBody, UpdateMatchBody } from '../utils/validation.js';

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
  await deleteMatch(id);
  res.status(HTTP_STATUS.OK).json({ deleted: true, id });
});
