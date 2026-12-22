import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import { createAuthControllers } from '../controllers/authController.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, signupSchema } from '../utils/validation.js';

export function createAuthRouter(env: AppEnv): Router {
  const router = Router();
  const controllers = createAuthControllers(env);
  const { requireAuth } = createAuthMiddleware(env);

  router.post('/signup', validateBody(signupSchema), controllers.signup);
  router.post('/login', validateBody(loginSchema), controllers.login);
  router.get('/me', requireAuth, controllers.me);

  return router;
}
