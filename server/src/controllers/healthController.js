import { getDatabaseStatus } from '../config/database.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

/**
 * Mandatory Phase 1 health endpoint.
 * MUST return exact body: { "status": "ok" }
 */
export function getHealth(_req, res) {
  res.status(HTTP_STATUS.OK).json({ status: 'ok' });
}

/**
 * Optional readiness endpoint for infrastructure diagnostics.
 * Never claims MongoDB is connected unless mongoose readyState === 1.
 */
export function createReadinessController(env) {
  return (_req, res) => {
    const database = getDatabaseStatus();
    const isReady = database.connected;

    res
      .status(isReady ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE)
      .json({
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
      });
  };
}
