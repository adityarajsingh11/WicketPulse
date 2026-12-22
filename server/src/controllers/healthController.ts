import type { Request, RequestHandler, Response } from 'express';
import type { HealthResponse, ReadinessResponse } from '@shared/types';
import { getDatabaseStatus } from '../config/database.js';
import type { AppEnv } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

/**
 * Mandatory Phase 1 health endpoint.
 * MUST return exact body: { "status": "ok" }
 */
export function getHealth(_req: Request, res: Response<HealthResponse>): void {
  res.status(HTTP_STATUS.OK).json({ status: 'ok' });
}

/**
 * Optional readiness endpoint for infrastructure diagnostics.
 * Never claims MongoDB is connected unless mongoose readyState === 1.
 */
export function createReadinessController(env: AppEnv): RequestHandler {
  return (_req, res: Response<ReadinessResponse>) => {
    const database = getDatabaseStatus();
    const isReady = database.connected;

    const payload: ReadinessResponse = {
      status: isReady ? 'ready' : 'not_ready',
      environment: env.nodeEnv,
      uptimeSeconds: Math.floor(process.uptime()),
      database,
      integrations: {
        jwt: env.integrations.jwtConfigured ? 'configured' : 'not_configured',
        redis: env.integrations.redisConfigured ? 'configured_pending_phase_4' : 'not_configured',
        gemini: env.integrations.geminiConfigured ? 'configured_pending_phase_6' : 'not_configured',
        groq: env.integrations.groqConfigured ? 'configured_pending_phase_6' : 'not_configured'
      }
    };

    res
      .status(isReady ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE)
      .json(payload);
  };
}
