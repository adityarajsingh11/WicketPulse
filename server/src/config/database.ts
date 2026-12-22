import mongoose from 'mongoose';
import type { DatabaseStatus } from '@shared/types';

const READY_STATE_MAP: Record<number, DatabaseStatus['state']> = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
});

let lastConnectionError: string | null = null;
let configuredFlag = false;

export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;

  if (!configuredFlag && readyState === 0) {
    return {
      configured: false,
      connected: false,
      state: 'unconfigured',
      error: null
    };
  }

  return {
    configured: configuredFlag,
    connected: readyState === 1,
    state: READY_STATE_MAP[readyState] ?? 'unknown',
    error: lastConnectionError
  };
}

export async function connectDatabase(mongodbUri: string): Promise<DatabaseStatus> {
  if (!mongodbUri) {
    configuredFlag = false;
    lastConnectionError = null;
    console.warn('[DB] MongoDB URI is not configured. Database remains disconnected.');
    return getDatabaseStatus();
  }

  configuredFlag = true;
  lastConnectionError = null;

  mongoose.connection.once('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('error', (err: Error) => {
    lastConnectionError = err.message;
    console.error(`[DB] MongoDB runtime error: ${err.message}`);
  });

  try {
    await mongoose.connect(mongodbUri, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10
    });
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name}).`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    lastConnectionError = message;
    console.error(`[DB] Failed to connect to MongoDB: ${message}`);
  }

  return getDatabaseStatus();
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
