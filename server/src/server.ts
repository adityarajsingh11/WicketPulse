import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './config/database.js';
import { env } from './config/env.js';
import { commentaryWorker } from './services/ai/aiRuntime.js';
import { matchEventBus } from './services/matchEventBus.js';
import { RedisPubSubService } from './services/redisPubSub.js';
import { simulatorManager } from './services/simulatorService.js';
import { WicketPulseWsServer } from './sockets/wsServer.js';
import { cricketSyncScheduler } from './workers/cricketSync.scheduler.js';
import { retentionCleanupScheduler } from './workers/retentionCleanup.scheduler.js';

const app = createApp(env);
const server = http.createServer(app);
const redisPubSub = env.isRedisConfigured ? new RedisPubSubService(env.redisUrl) : null;
let wsServer: WicketPulseWsServer | null = null;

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

  // Optional Redis Pub/Sub (falls back safely to single-instance broadcasting if unavailable)
  if (redisPubSub) {
    matchEventBus.attachTransport(redisPubSub);
    await redisPubSub.connect();
    const redisStatus = redisPubSub.getStatus();
    console.log(`[REDIS] Mode: ${redisStatus.mode} (connected=${redisStatus.connected}).`);
  } else {
    console.warn(
      '[REDIS] REDIS_URL is not configured. Running in single-instance local broadcast mode.'
    );
  }

  // Attach native WebSocket server (/ws?matchId=<id>&since=<seq>)
  wsServer = new WicketPulseWsServer(server, { env, eventBus: matchEventBus });

  // Start the continuous 5-over demo match simulator when MongoDB is connected
  if (env.demoSimAutostart && getDatabaseStatus().connected) {
    try {
      await simulatorManager.bootstrapDemoSimulator(env.simIntervalMs);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[SIM] Failed to bootstrap demo simulator: ${message}`);
    }
  } else if (env.demoSimAutostart) {
    console.warn('[SIM] Demo simulator deferred because MongoDB is not connected.');
  }

  // Start external real cricket data sync scheduler (~60s interval, safe if APIs unavailable)
  if (env.cricketData.syncEnabled && getDatabaseStatus().connected) {
    cricketSyncScheduler.start(60_000);
  } else if (env.cricketData.syncEnabled) {
    console.warn('[CRICKET_SYNC] Deferred because MongoDB is not connected.');
  }

  // Start once-daily completed match retention cleanup ONLY when explicitly enabled
  if (env.retention.enabled && getDatabaseStatus().connected) {
    retentionCleanupScheduler.start();
  }

  server.listen(env.port, () => {
    console.log(`[SERVER] Listening on http://localhost:${env.port}`);
    console.log(`[SERVER] Health endpoint: http://localhost:${env.port}/api/health`);
    console.log(`[SERVER] WebSocket endpoint: ws://localhost:${env.port}/ws?matchId=demo&since=0`);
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
        retentionCleanupScheduler.stop();
        cricketSyncScheduler.stop();
        commentaryWorker.stop();
        await simulatorManager.stopAll();
        if (wsServer) {
          await wsServer.close();
        }
        if (redisPubSub) {
          await redisPubSub.disconnect();
        }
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
