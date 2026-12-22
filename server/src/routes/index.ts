import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import { createHealthRouter } from './healthRoutes.js';

export function createApiRouter(env: AppEnv): Router {
  const router = Router();

  router.use('/health', createHealthRouter(env));

  // Future phase routers will mount here without using /api/v1:
  // Phase 2: /auth, /matches
  // Phase 3: /matches/:id/simulate
  // Phase 5: /matches/:id/predictions, /matches/:id/leaderboard, /matches/:id/chat
  // Phase 6: /matches/:id/ask

  return router;
}
