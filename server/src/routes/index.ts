import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import { createAuthRouter } from './authRoutes.js';
import { createHealthRouter } from './healthRoutes.js';
import { createMatchRouter } from './matchRoutes.js';

export function createApiRouter(env: AppEnv): Router {
  const router = Router();

  router.use('/health', createHealthRouter(env));
  router.use('/auth', createAuthRouter(env));
  router.use('/matches', createMatchRouter(env));

  // Future phase routers will mount here without using /api/v1:
  // Phase 3: /matches/:id/balls, /matches/:id/simulate
  // Phase 5: /matches/:id/predictions, /matches/:id/leaderboard, /matches/:id/chat
  // Phase 6: /matches/:id/ask

  return router;
}
