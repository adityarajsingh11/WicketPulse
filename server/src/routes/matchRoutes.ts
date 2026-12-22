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
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  ballsQuerySchema,
  createMatchSchema,
  listMatchesQuerySchema,
  matchIdParamSchema,
  simulateBodySchema,
  updateMatchSchema
} from '../utils/validation.js';

export function createMatchRouter(env: AppEnv): Router {
  const router = Router();
  const { requireAuth, requireAdmin } = createAuthMiddleware(env);

  // Public match & ball reads
  router.get('/', validateQuery(listMatchesQuerySchema), getMatches);
  router.get('/:id', validateParams(matchIdParamSchema), getMatch);
  router.get(
    '/:id/balls',
    validateParams(matchIdParamSchema),
    validateQuery(ballsQuerySchema),
    getMatchBalls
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
