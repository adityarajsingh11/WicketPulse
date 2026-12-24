import type { AiCircuitState, AiProvider, AiProviderUsage } from '@shared/types';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 60_000;

interface TokenEntry {
  ts: number;
  tokens: number;
}

interface ProviderMetricsState {
  requestTimestamps: number[];
  tokenEntries: TokenEntry[];
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  rateLimitHits: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  consecutiveFailures: number;
  circuitState: AiCircuitState;
  circuitOpenedAt: number | null;
  lastError: string | null;
}

function createInitialState(): ProviderMetricsState {
  return {
    requestTimestamps: [],
    tokenEntries: [],
    totalRequests: 0,
    totalSuccesses: 0,
    totalFailures: 0,
    rateLimitHits: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    consecutiveFailures: 0,
    circuitState: 'CLOSED',
    circuitOpenedAt: null,
    lastError: null
  };
}

export interface TokenUsageRecord {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

/**
 * Tracks sliding-window RPM, RPD, TPM, token totals, failures, rate-limit hits,
 * and per-provider circuit breaker state for free-tier optimization.
 */
export class AiUsageTracker {
  private readonly state: Record<AiProvider, ProviderMetricsState> = {
    gemini: createInitialState(),
    groq: createInitialState()
  };
  private totalFallbacks = 0;

  private prune(metrics: ProviderMetricsState, nowMs: number): void {
    const dayCutoff = nowMs - DAY_MS;
    const minCutoff = nowMs - MINUTE_MS;

    if (metrics.requestTimestamps.length > 0) {
      metrics.requestTimestamps = metrics.requestTimestamps.filter((ts) => ts >= dayCutoff);
    }
    if (metrics.tokenEntries.length > 0) {
      metrics.tokenEntries = metrics.tokenEntries.filter((entry) => entry.ts >= minCutoff);
    }
  }

  public canAttempt(provider: AiProvider, nowMs: number = Date.now()): boolean {
    const metrics = this.state[provider];
    if (metrics.circuitState === 'CLOSED') {
      return true;
    }
    if (metrics.circuitState === 'OPEN') {
      if (metrics.circuitOpenedAt !== null && nowMs - metrics.circuitOpenedAt >= CIRCUIT_COOLDOWN_MS) {
        metrics.circuitState = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    // HALF_OPEN allows probe attempt
    return true;
  }

  public recordAttempt(provider: AiProvider, nowMs: number = Date.now()): void {
    const metrics = this.state[provider];
    this.prune(metrics, nowMs);
    metrics.requestTimestamps.push(nowMs);
    metrics.totalRequests += 1;
  }

  public recordSuccess(
    provider: AiProvider,
    usage?: TokenUsageRecord,
    nowMs: number = Date.now()
  ): void {
    const metrics = this.state[provider];
    this.prune(metrics, nowMs);
    metrics.totalSuccesses += 1;
    metrics.consecutiveFailures = 0;
    metrics.circuitState = 'CLOSED';
    metrics.circuitOpenedAt = null;
    metrics.lastError = null;

    const prompt = Math.max(0, usage?.promptTokens ?? 0);
    const completion = Math.max(0, usage?.completionTokens ?? 0);
    const total = Math.max(prompt + completion, usage?.totalTokens ?? 0);

    metrics.promptTokens += prompt;
    metrics.completionTokens += completion;
    metrics.totalTokens += total;
    if (total > 0) {
      metrics.tokenEntries.push({ ts: nowMs, tokens: total });
    }
  }

  public recordFailure(
    provider: AiProvider,
    errorMessage: string,
    isRateLimit: boolean,
    nowMs: number = Date.now()
  ): void {
    const metrics = this.state[provider];
    this.prune(metrics, nowMs);
    metrics.totalFailures += 1;
    if (isRateLimit) {
      metrics.rateLimitHits += 1;
    }
    metrics.consecutiveFailures += 1;
    metrics.lastError = errorMessage.slice(0, 240);

    if (metrics.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD || isRateLimit) {
      metrics.circuitState = 'OPEN';
      metrics.circuitOpenedAt = nowMs;
    }
  }

  public recordFallback(): void {
    this.totalFallbacks += 1;
  }

  public getTotalFallbacks(): number {
    return this.totalFallbacks;
  }

  public getProviderSnapshot(
    provider: AiProvider,
    configured: boolean,
    nowMs: number = Date.now()
  ): AiProviderUsage {
    const metrics = this.state[provider];
    this.prune(metrics, nowMs);
    if (
      metrics.circuitState === 'OPEN' &&
      metrics.circuitOpenedAt !== null &&
      nowMs - metrics.circuitOpenedAt >= CIRCUIT_COOLDOWN_MS
    ) {
      metrics.circuitState = 'HALF_OPEN';
    }
    const minCutoff = nowMs - MINUTE_MS;

    const rpm = metrics.requestTimestamps.filter((ts) => ts >= minCutoff).length;
    const rpd = metrics.requestTimestamps.length;
    const tpm = metrics.tokenEntries.reduce((sum, entry) => sum + entry.tokens, 0);

    return {
      provider,
      configured,
      circuitState: metrics.circuitState,
      rpm,
      rpd,
      tpm,
      totalRequests: metrics.totalRequests,
      totalSuccesses: metrics.totalSuccesses,
      totalFailures: metrics.totalFailures,
      rateLimitHits: metrics.rateLimitHits,
      promptTokens: metrics.promptTokens,
      completionTokens: metrics.completionTokens,
      totalTokens: metrics.totalTokens,
      lastError: metrics.lastError
    };
  }

  public resetProvider(provider: AiProvider): void {
    const metrics = this.state[provider];
    metrics.consecutiveFailures = 0;
    metrics.circuitState = 'CLOSED';
    metrics.circuitOpenedAt = null;
    metrics.lastError = null;
  }

  public reset(): void {
    this.state.gemini = createInitialState();
    this.state.groq = createInitialState();
    this.totalFallbacks = 0;
  }
}
