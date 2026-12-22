import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

const app = createApp(env);
const server = http.createServer(app);

let isShuttingDown = false;

async function start(): Promise<void> {
  console.log(`[SERVER] Starting WicketPulse API (${env.nodeEnv})...`);

  // Attempt MongoDB connection cleanly; never pretend connected if unconfigured or unreachable
  if (env.isMongoConfigured) {
    await connectDatabase(env.mongodbUri);
  } else {
    console.warn(
      '[DB] MONGODB_URI is missing or still a placeholder. Configure server/.env to enable MongoDB Atlas.'
    );
  }

  server.listen(env.port, () => {
    console.log(`[SERVER] Listening on http://localhost:${env.port}`);
    console.log(`[SERVER] Health endpoint: http://localhost:${env.port}/api/health`);
    console.log(`[SERVER] Allowed CORS origins: ${env.allowedOrigins.join(', ')}`);
  });
}

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);

  server.close(() => {
    void (async () => {
      try {
        await disconnectDatabase();
        console.log('[SERVER] Shutdown complete.');
        process.exit(0);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[SERVER] Error during shutdown: ${message}`);
        process.exit(1);
      }
    })();
  });

  // Safety timeout if open sockets linger
  setTimeout(() => {
    console.error('[SERVER] Forced shutdown after timeout.');
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason: unknown) => {
  console.error('[SERVER] Unhandled promise rejection:', reason);
});

start().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[SERVER] Fatal startup failure: ${message}`);
  process.exit(1);
});
