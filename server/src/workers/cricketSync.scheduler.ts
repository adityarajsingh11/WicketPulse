import { runCricketSyncCycle } from './cricketSync.worker.js';

const DEFAULT_SYNC_INTERVAL_MS = 60_000;

/**
 * Periodic scheduler honoring SportScore's ~60s live refresh window.
 * Safe to stop during graceful shutdown.
 */
export class CricketSyncScheduler {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  public start(intervalMs = DEFAULT_SYNC_INTERVAL_MS): void {
    if (this.timer) {
      return;
    }

    const safeInterval = Math.max(60_000, intervalMs);
    this.running = true;

    // Kick off initial background sync without blocking HTTP startup
    void runCricketSyncCycle().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[CRICKET_SYNC] Initial sync cycle failed: ${msg}`);
    });

    this.timer = setInterval(() => {
      void runCricketSyncCycle().catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[CRICKET_SYNC] Sync cycle failed: ${msg}`);
      });
    }, safeInterval);
    this.timer.unref?.();
    console.log(`[CRICKET_SYNC] Scheduler started (interval=${safeInterval}ms).`);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
  }

  public isRunning(): boolean {
    return this.running;
  }
}

export const cricketSyncScheduler = new CricketSyncScheduler();
