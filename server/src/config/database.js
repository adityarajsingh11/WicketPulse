import mongoose from 'mongoose';

const READY_STATE_MAP = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
});

let lastConnectionError = null;
let configuredFlag = false;

export function getDatabaseStatus() {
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

export async function connectDatabase(mongodbUri) {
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

  mongoose.connection.on('error', (err) => {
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
    lastConnectionError = err.message;
    console.error(`[DB] Failed to connect to MongoDB: ${err.message}`);
  }

  return getDatabaseStatus();
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
