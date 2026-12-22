import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

const app = createApp(env);
const server = http.createServer(app);

let isShuttingDown = false;

async function start() {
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

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);

  server.close(async () => {
    try {
      await disconnectDatabase();
      console.log('[SERVER] Shutdown complete.');
      process.exit(0);
    } catch (err) {
      console.error(`[SERVER] Error during shutdown: ${err.message}`);
      process.exit(1);
    }
  });

  // Safety timeout if open sockets linger
  setTimeout(() => {
    console.error('[SERVER] Forced shutdown after timeout.');
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[SERVER] Unhandled promise rejection:', reason);
});

start().catch((err) => {
  console.error(`[SERVER] Fatal startup failure: ${err.message}`);
  process.exit(1);
});
