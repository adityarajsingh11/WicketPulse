import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { type AppEnv, env as defaultEnv } from './config/env.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createApiRouter } from './routes/index.js';

export function createApp(runtimeEnv: AppEnv = defaultEnv): Express {
  const app = express();

  if (runtimeEnv.isProduction) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl, health probes, server-to-server)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (runtimeEnv.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS_ORIGIN_DENIED'));
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: runtimeEnv.jsonBodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: runtimeEnv.jsonBodyLimit }));

  if (!runtimeEnv.isTest) {
    app.use(morgan(runtimeEnv.isProduction ? 'combined' : 'dev'));
  }

  // Mount mandatory API routes under /api (never /api/v1)
  app.use('/api', createApiRouter(runtimeEnv));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: runtimeEnv.isProduction, isTest: runtimeEnv.isTest }));

  return app;
}
