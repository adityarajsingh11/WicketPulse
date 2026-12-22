import { Router } from 'express';
import { createReadinessController, getHealth } from '../controllers/healthController.js';

export function createHealthRouter(env) {
  const router = Router();

  router.get('/', getHealth);
  router.get('/ready', createReadinessController(env));

  return router;
}
