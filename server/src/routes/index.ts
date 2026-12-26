import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import {
  getGlobalLeaderboardHandler,
  getMyProfileStatsHandler
} from '../controllers/communityController.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { leaderboardQuerySchema } from '../utils/validation.js';
import { createAuthRouter } from './authRoutes.js';
import { createCricketDataRouter } from './cricketData.routes.js';
import { createHealthRouter } from './healthRoutes.js';
import { createMatchRouter } from './matchRoutes.js';
import { createNotificationRouter } from './notificationRoutes.js';

export function createApiRouter(env: AppEnv): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware(env);

  router.use('/health', createHealthRouter(env));
  router.use('/auth', createAuthRouter(env));
  router.use('/matches', createMatchRouter(env));
  router.use('/cricket', createCricketDataRouter());
  router.use('/notifications', createNotificationRouter(env));

  // Phase 5: Global/weekly leaderboards & user gamification profile
  router.get('/leaderboard', validateQuery(leaderboardQuerySchema), getGlobalLeaderboardHandler);
  router.get('/users/me/profile', requireAuth, getMyProfileStatsHandler);

  // Future phase routers:
  // Phase 6: /matches/:id/ask, AI commentary & AI moderation

  return router;
}
