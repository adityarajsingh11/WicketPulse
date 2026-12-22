import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import {
  createMatchHandler,
  deleteMatchHandler,
  getMatch,
  getMatches,
  updateMatchHandler
} from '../controllers/matchController.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  createMatchSchema,
  listMatchesQuerySchema,
  matchIdParamSchema,
  updateMatchSchema
} from '../utils/validation.js';

export function createMatchRouter(env: AppEnv): Router {
  const router = Router();
  const { requireAuth, requireAdmin } = createAuthMiddleware(env);

  // Public match reads
  router.get('/', validateQuery(listMatchesQuerySchema), getMatches);
  router.get('/:id', validateParams(matchIdParamSchema), getMatch);

  // Admin-only match management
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
