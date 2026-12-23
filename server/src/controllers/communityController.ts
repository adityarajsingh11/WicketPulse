import type { RequestHandler } from 'express';
import type {
  ChatHistoryResponse,
  ChatPostResponse,
  LeaderboardResponse,
  LeaderboardScope,
  MatchPredictionsResponse,
  SettlePredictionsResponse,
  UserProfileStats
} from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { getMatchChatHistory, postMatchChatMessage } from '../services/chatService.js';
import { getLeaderboard, getUserProfileStats } from '../services/leaderboardService.js';
import {
  getMatchPredictions,
  settleMatchPredictions,
  upsertPrediction
} from '../services/predictionService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type {
  ChatMessageBody,
  SettlePredictionsBody,
  SubmitPredictionBody
} from '../utils/validation.js';

export const getMatchPredictionsHandler: RequestHandler = asyncHandler(async (req, res) => {
  const matchId = String(req.params.id);
  const payload: MatchPredictionsResponse = await getMatchPredictions(matchId, req.user);
  res.status(HTTP_STATUS.OK).json(payload);
});

export const submitPredictionHandler: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED');
  }
  const matchId = String(req.params.id);
  const result = await upsertPrediction(matchId, req.user, req.body as SubmitPredictionBody);
  res.status(result.updated ? HTTP_STATUS.OK : HTTP_STATUS.CREATED).json(result);
});

export const settlePredictionsHandler: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED');
  }
  const matchId = String(req.params.id);
  const payload: SettlePredictionsResponse = await settleMatchPredictions(
    matchId,
    req.user,
    req.body as SettlePredictionsBody
  );
  res.status(HTTP_STATUS.OK).json(payload);
});

export const getMatchLeaderboardHandler: RequestHandler = asyncHandler(async (req, res) => {
  const matchId = String(req.params.id);
  const scope = (req.query.scope as LeaderboardScope | undefined) ?? 'global';
  const limit = Number(req.query.limit ?? 50);
  const payload: LeaderboardResponse = await getLeaderboard(scope, limit, matchId);
  res.status(HTTP_STATUS.OK).json(payload);
});

export const getGlobalLeaderboardHandler: RequestHandler = asyncHandler(async (req, res) => {
  const scope = (req.query.scope as LeaderboardScope | undefined) ?? 'global';
  const limit = Number(req.query.limit ?? 50);
  const payload: LeaderboardResponse = await getLeaderboard(scope, limit);
  res.status(HTTP_STATUS.OK).json(payload);
});

export const getMyProfileStatsHandler: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED');
  }
  const payload: UserProfileStats = await getUserProfileStats(req.user);
  res.status(HTTP_STATUS.OK).json(payload);
});

export const getMatchChatHandler: RequestHandler = asyncHandler(async (req, res) => {
  const matchId = String(req.params.id);
  const limit = Number(req.query.limit ?? 30);
  const before = typeof req.query.before === 'string' ? req.query.before : undefined;
  const payload: ChatHistoryResponse = await getMatchChatHistory(matchId, limit, before);
  res.status(HTTP_STATUS.OK).json(payload);
});

export const postMatchChatHandler: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED');
  }
  const matchId = String(req.params.id);
  const message = await postMatchChatMessage(matchId, req.user, req.body as ChatMessageBody);
  const payload: ChatPostResponse = { message };
  res.status(HTTP_STATUS.CREATED).json(payload);
});
