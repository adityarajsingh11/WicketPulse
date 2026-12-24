import type { BallEvent, CommentarySource, WsCommentaryMessage } from '@shared/types';
import { BallEventModel } from '../../models/BallEvent.js';
import { matchEventBus } from '../matchEventBus.js';
import { type AiService } from './aiService.js';
import { buildFallbackCommentary, normalizeOneLineCommentary } from './fallbackCommentary.js';

interface CommentaryJob {
  ball: BallEvent;
  attempt: number;
}

const MAX_JOB_RETRIES = 2;
const MAX_DEDUPE_ENTRIES = 500;

/**
 * M6-A: Asynchronous Ball-by-Ball Commentary Queue Worker.
 * - Fire-and-forget enqueue: NEVER blocks scoring, MongoDB persistence, or WebSocket `type: "ball"` delivery.
 * - Uses only the individual ball event data (no invented events).
 * - Deduplicates by `matchId:seq`, supports bounded concurrency, retries transient failures,
 *   and falls back cleanly with explicit `isAiGenerated: false` + `commentarySource: 'fallback'`.
 */
export class CommentaryWorker {
  private readonly aiService: AiService;
  private readonly maxConcurrency: number;
  private readonly queue: CommentaryJob[] = [];
  private readonly processedOrQueued = new Set<string>();
  private readonly retryTimers = new Set<NodeJS.Timeout>();
  private activeWorkers = 0;

  constructor(aiService: AiService, maxConcurrency = 2) {
    this.aiService = aiService;
    this.maxConcurrency = Math.max(1, maxConcurrency);
    this.aiService.setCommentaryQueueDepthProvider(() => this.queue.length + this.activeWorkers);
  }

  public getQueueDepth(): number {
    return this.queue.length + this.activeWorkers;
  }

  public enqueue(ball: BallEvent): boolean {
    const key = `${ball.matchId}:${ball.seq}`;
    if (this.processedOrQueued.has(key)) {
      return false;
    }

    this.processedOrQueued.add(key);
    if (this.processedOrQueued.size > MAX_DEDUPE_ENTRIES) {
      const oldest = this.processedOrQueued.values().next().value;
      if (oldest !== undefined) {
        this.processedOrQueued.delete(oldest);
      }
    }

    this.queue.push({ ball, attempt: 1 });
    this.drain();
    return true;
  }

  private drain(): void {
    while (this.activeWorkers < this.maxConcurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.activeWorkers += 1;
      void this.processJob(job).finally(() => {
        this.activeWorkers -= 1;
        this.drain();
      });
    }
  }

  private async processJob(job: CommentaryJob): Promise<void> {
    const { ball } = job;
    let commentary: string;
    let source: CommentarySource;
    let isAiGenerated: boolean;

    try {
      const result = await this.aiService.generate({
        task: 'commentary',
        tier: 'light',
        maxOutputTokens: 64,
        temperature: 0.6,
        systemInstruction:
          'You are a concise cricket commentator. Write EXACTLY ONE short, lively commentary sentence (max 22 words) describing ONLY the supplied delivery data. Do not invent fielders, venues, match history, or events not in the data.',
        prompt: JSON.stringify({
          over: `${ball.over}.${ball.ballInOver}`,
          batter: ball.batter,
          bowler: ball.bowler,
          runsBat: ball.runsBat,
          runsExtra: ball.runsExtra,
          extraType: ball.extraType,
          runsTotal: ball.runsTotal,
          wicket: ball.wicket,
          scoreAfter: `${ball.score.runs}/${ball.score.wickets} (${ball.score.overs})`
        })
      });

      const cleaned = normalizeOneLineCommentary(result.text);
      if (!cleaned) {
        throw new Error('Generated commentary was empty');
      }

      commentary = cleaned;
      source = result.provider;
      isAiGenerated = true;
    } catch {
      // Retry transient failures before emitting deterministic fallback
      if (job.attempt < MAX_JOB_RETRIES) {
        const delayMs = 300 * Math.pow(2, job.attempt - 1);
        const timer = setTimeout(() => {
          this.retryTimers.delete(timer);
          this.queue.push({ ball, attempt: job.attempt + 1 });
          this.drain();
        }, delayMs);
        timer.unref?.();
        this.retryTimers.add(timer);
        return;
      }

      this.aiService.recordFallbackUsed();
      commentary = buildFallbackCommentary(ball);
      source = 'fallback';
      isAiGenerated = false;
    }

    // Persist commentary onto the BallEvent document in MongoDB (guarded against shutdown races)
    try {
      await BallEventModel.updateOne(
        { matchId: ball.matchId, seq: ball.seq },
        {
          $set: {
            commentary,
            commentaryStatus: 'ready',
            commentarySource: source,
            isAiGenerated
          }
        }
      );

      // Push commentary update over existing WebSocket + Redis Pub/Sub
      const payload: WsCommentaryMessage = {
        type: 'commentary',
        matchId: ball.matchId,
        seq: ball.seq,
        commentary,
        commentaryStatus: 'ready',
        commentarySource: source,
        isAiGenerated,
        ts: new Date().toISOString()
      };

      await matchEventBus.publishCommentary(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[AI] Failed to persist/broadcast commentary for "${ball.matchId}" seq=${ball.seq}: ${msg}`
      );
    }
  }

  public stop(): void {
    for (const timer of this.retryTimers) {
      clearTimeout(timer);
    }
    this.retryTimers.clear();
    this.queue.length = 0;
  }

  public reset(): void {
    this.stop();
    this.processedOrQueued.clear();
  }
}
