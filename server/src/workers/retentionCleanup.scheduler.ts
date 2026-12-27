import { env } from '../config/env.js';
import { runCompletedMatchRetentionCleanup } from '../services/retentionService.js';

const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Once-daily scheduler for completed match retention cleanup.
 * Disabled by default (`MATCH_RETENTION_ENABLED=false`) and defaults to dry-run (`MATCH_RETENTION_DRY_RUN=true`).
 */
export class RetentionCleanupScheduler {
  private timer: NodeJS.Timeout | null = null;

  public start(): void {
    if (this.timer) return;

    const execute = () => {
      void runCompletedMatchRetentionCleanup({
        retentionDays: env.retention.days,
        dryRun: env.retention.dryRun
      })
        .then((report) => {
          console.log(
            `[RETENTION] Cleanup ${report.dryRun ? '(DRY RUN)' : '(APPLIED)'}: eligible=${report.eligibleCount}, balls=${report.ballEventsAffected}, summaries=${report.inningsSummariesAffected}, chat=${report.chatMessagesAffected}, scorecardsCleared=${report.scorecardsCleared}, protected=${report.protectedMatchesCount}`
          );
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[RETENTION] Cleanup failed: ${msg}`);
        });
    };

    execute();
    this.timer = setInterval(execute, DAILY_INTERVAL_MS);
    this.timer.unref?.();
    console.log(
      `[RETENTION] Daily scheduler started (days=${env.retention.days}, dryRun=${env.retention.dryRun}).`
    );
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const retentionCleanupScheduler = new RetentionCleanupScheduler();
