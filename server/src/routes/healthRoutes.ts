import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import { createReadinessController, getHealth } from '../controllers/healthController.js';

export function createHealthRouter(env: AppEnv): Router {
  const router = Router();

  router.get('/', getHealth);
  router.get('/ready', createReadinessController(env));

  return router;
}
