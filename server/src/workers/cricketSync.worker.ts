import {
  REDIS_CRICKET_FIXTURES_LOCK_KEY,
  REDIS_CRICKET_SYNC_LOCK_KEY
} from '../config/redis.js';
import {
  type CricketDataService,
  cricketDataService as defaultCricketDataService
} from '../services/cricketData/cricketData.service.js';

const SYNC_LOCK_TTL_SECONDS = 55;
const FIXTURES_SYNC_LOCK_TTL_SECONDS = 240;

export interface SyncCycleResult {
  executed: boolean;
  reason?: 'lock_held' | 'already_running';
  syncedCount: number;
  sourceType?: 'REAL_API' | 'SIMULATOR' | 'API_UNAVAILABLE';
}

export interface FixturesSyncCycleResult {
  executed: boolean;
  reason?: 'lock_held';
  fetched: number;
  upcomingNormalized: number;
  inserted: number;
  updated: number;
  skipped: number;
}

/**
 * Runs a single quota-aware live synchronization cycle protected by a distributed Redis lock
 * (with in-memory fallback when Redis is unavailable).
 */
export async function runCricketSyncCycle(
  service: CricketDataService = defaultCricketDataService
): Promise<SyncCycleResult> {
  const locked = await service.quotaManager.acquireLock(
    REDIS_CRICKET_SYNC_LOCK_KEY,
    SYNC_LOCK_TTL_SECONDS
  );
  if (!locked) {
    return { executed: false, reason: 'lock_held', syncedCount: 0 };
  }

  service.setSyncRunning(true);
  try {
    const res = await service.getLiveMatches();
    return {
      executed: true,
      syncedCount: res.matches.length,
      sourceType: res.sourceType
    };
  } finally {
    service.setSyncRunning(false);
    await service.quotaManager.releaseLock(REDIS_CRICKET_SYNC_LOCK_KEY);
  }
}

/**
 * Runs a SportScore-only upcoming fixtures synchronization cycle.
 * Never calls CricketData.
 */
export async function runSportScoreFixturesSyncCycle(
  service: CricketDataService = defaultCricketDataService
): Promise<FixturesSyncCycleResult> {
  const locked = await service.quotaManager.acquireLock(
    REDIS_CRICKET_FIXTURES_LOCK_KEY,
    FIXTURES_SYNC_LOCK_TTL_SECONDS
  );
  if (!locked) {
    return {
      executed: false,
      reason: 'lock_held',
      fetched: 0,
      upcomingNormalized: 0,
      inserted: 0,
      updated: 0,
      skipped: 0
    };
  }

  try {
    const summary = await service.syncSportScoreFixtures(0);
    return {
      executed: true,
      ...summary
    };
  } finally {
    await service.quotaManager.releaseLock(REDIS_CRICKET_FIXTURES_LOCK_KEY);
  }
}
