import type { RequestHandler } from 'express';
import type { AskResponse, InningsSummariesResponse } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { aiService as defaultAiService } from '../services/ai/aiRuntime.js';
import type { AiService } from '../services/ai/aiService.js';
import { askTheMatch } from '../services/ai/askMatchService.js';
import { getMatchInningsSummaries } from '../services/ai/inningsSummaryService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { AskQuestionBody } from '../utils/validation.js';

let activeAiService: AiService = defaultAiService;

export function setAskAiServiceForTesting(service: AiService | null): void {
  activeAiService = service ?? defaultAiService;
}

/**
 * Mandatory M6-B contract: POST /api/matches/:id/ask
 * Body: { "question": "..." }
 * Returns EXACT top-level structure: { "answer": "..." }
 */
export const askMatchHandler: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED');
  }
  const matchId = String(req.params.id);
  const { question } = req.body as AskQuestionBody;
  const payload: AskResponse = await askTheMatch(matchId, req.user.id, question, activeAiService);
  res.status(HTTP_STATUS.OK).json(payload);
});

/**
 * G2: Persisted AI innings summaries (each with exactly 3 highlights).
 */
export const getMatchSummariesHandler: RequestHandler = asyncHandler(async (req, res) => {
  const matchId = String(req.params.id);
  const summaries = await getMatchInningsSummaries(matchId);
  const payload: InningsSummariesResponse = { matchId, summaries };
  res.status(HTTP_STATUS.OK).json(payload);
});
