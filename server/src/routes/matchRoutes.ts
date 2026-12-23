import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import {
  createMatchHandler,
  deleteMatchHandler,
  getMatch,
  getMatchBalls,
  getMatches,
  simulateMatchHandler,
  updateMatchHandler
} from '../controllers/matchController.js';
import {
  getMatchChatHandler,
  getMatchLeaderboardHandler,
  getMatchPredictionsHandler,
  postMatchChatHandler,
  settlePredictionsHandler,
  submitPredictionHandler
} from '../controllers/communityController.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  ballsQuerySchema,
  chatHistoryQuerySchema,
  chatMessageBodySchema,
  createMatchSchema,
  leaderboardQuerySchema,
  listMatchesQuerySchema,
  matchIdParamSchema,
  settlePredictionsSchema,
  simulateBodySchema,
  submitPredictionSchema,
  updateMatchSchema
} from '../utils/validation.js';

export function createMatchRouter(env: AppEnv): Router {
  const router = Router();
  const { requireAuth, optionalAuth, requireRole, requireAdmin } = createAuthMiddleware(env);

  // Public match & ball reads
  router.get('/', validateQuery(listMatchesQuerySchema), getMatches);
  router.get('/:id', validateParams(matchIdParamSchema), getMatch);
  router.get(
    '/:id/balls',
    validateParams(matchIdParamSchema),
    validateQuery(ballsQuerySchema),
    getMatchBalls
  );

  // Phase 5: Predictions, match leaderboard & live chat
  router.get(
    '/:id/predictions',
    optionalAuth,
    validateParams(matchIdParamSchema),
    getMatchPredictionsHandler
  );
  router.post(
    '/:id/predictions',
    requireAuth,
    requireRole('fan'),
    validateParams(matchIdParamSchema),
    validateBody(submitPredictionSchema),
    submitPredictionHandler
  );
  router.post(
    '/:id/predictions/settle',
    requireAuth,
    requireAdmin,
    validateParams(matchIdParamSchema),
    validateBody(settlePredictionsSchema),
    settlePredictionsHandler
  );
  router.get(
    '/:id/leaderboard',
    validateParams(matchIdParamSchema),
    validateQuery(leaderboardQuerySchema),
    getMatchLeaderboardHandler
  );
  router.get(
    '/:id/chat',
    validateParams(matchIdParamSchema),
    validateQuery(chatHistoryQuerySchema),
    getMatchChatHandler
  );
  router.post(
    '/:id/chat',
    requireAuth,
    validateParams(matchIdParamSchema),
    validateBody(chatMessageBodySchema),
    postMatchChatHandler
  );

  // Admin-only match management & simulator control
  router.post(
    '/:id/simulate',
    requireAuth,
    requireAdmin,
    validateParams(matchIdParamSchema),
    validateBody(simulateBodySchema),
    simulateMatchHandler
  );
  router.post('/', requireAuth, requireAdmin, validateBody(createMatchSchema), createMatchHandler);
  router.patch(
    '/:id',
    requireAuth,
    requireAdmin,
    validateParams(matchIdParamSchema),
    validateBody(updateMatchSchema),
    updateMatchHandler
  );
  router.delete(
    '/:id',
    requireAuth,
    requireAdmin,
    validateParams(matchIdParamSchema),
    deleteMatchHandler
  );

  return router;
}
