import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import {
  getNotificationConfigHandler,
  pushSubscriptionSchema,
  pushUnsubscribeSchema,
  subscribePushHandler,
  unsubscribePushHandler
} from '../controllers/notificationController.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

export function createNotificationRouter(env: AppEnv): Router {
  const router = Router();
  const { optionalAuth } = createAuthMiddleware(env);

  router.get('/config', getNotificationConfigHandler);
  router.post('/subscribe', optionalAuth, validateBody(pushSubscriptionSchema), subscribePushHandler);
  router.post('/unsubscribe', optionalAuth, validateBody(pushUnsubscribeSchema), unsubscribePushHandler);

  return router;
}
