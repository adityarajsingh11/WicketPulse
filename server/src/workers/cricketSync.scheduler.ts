import {
  runCricketSyncCycle,
  runSportScoreFixturesSyncCycle
} from './cricketSync.worker.js';

const DEFAULT_SYNC_INTERVAL_MS = 60_000;
const DEFAULT_FIXTURES_SYNC_INTERVAL_MS = 10 * 60_000;

/**
 * Periodic scheduler honoring SportScore's ~60s live refresh window
 * and an independent ~10m upcoming fixtures sync (SportScore only; zero CricketData calls).
 * Safe to stop during graceful shutdown.
 */
export class CricketSyncScheduler {
  private timer: NodeJS.Timeout | null = null;
  private fixturesTimer: NodeJS.Timeout | null = null;
  private running = false;

  public start(
    intervalMs = DEFAULT_SYNC_INTERVAL_MS,
    fixturesIntervalMs = DEFAULT_FIXTURES_SYNC_INTERVAL_MS
  ): void {
    if (this.timer) {
      return;
    }

    const safeInterval = Math.max(60_000, intervalMs);
    const safeFixturesInterval = Math.max(5 * 60_000, fixturesIntervalMs);
    this.running = true;

    // Kick off initial background live + upcoming fixture sync without blocking HTTP startup
    void runCricketSyncCycle().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[CRICKET_SYNC] Initial live sync cycle failed: ${msg}`);
    });
    void runSportScoreFixturesSyncCycle().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[CRICKET_SYNC] Initial fixtures sync cycle failed: ${msg}`);
    });

    this.timer = setInterval(() => {
      void runCricketSyncCycle().catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[CRICKET_SYNC] Sync cycle failed: ${msg}`);
      });
    }, safeInterval);
    this.timer.unref?.();

    this.fixturesTimer = setInterval(() => {
      void runSportScoreFixturesSyncCycle().catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[CRICKET_SYNC] Fixtures sync cycle failed: ${msg}`);
      });
    }, safeFixturesInterval);
    this.fixturesTimer.unref?.();

    console.log(
      `[CRICKET_SYNC] Scheduler started (live=${safeInterval}ms, fixtures=${safeFixturesInterval}ms).`
    );
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.fixturesTimer) {
      clearInterval(this.fixturesTimer);
      this.fixturesTimer = null;
    }
    this.running = false;
  }

  public isRunning(): boolean {
    return this.running;
  }
}

export const cricketSyncScheduler = new CricketSyncScheduler();
