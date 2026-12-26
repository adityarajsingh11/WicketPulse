import type {
  CricketDataProviderName,
  MatchSourceType,
  ProviderHealthSnapshot
} from '@shared/types';
import type { ProviderQuotaReport } from './cricketData.types.js';

const FAILURE_THRESHOLD = 3;
const RECOVERY_COOLDOWN_MS = 60_000;

interface ProviderHealthState {
  status: 'available' | 'degraded' | 'unavailable';
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastError: string | null;
  consecutiveFailures: number;
  lastLatencyMs: number | null;
}

function createInitialState(): ProviderHealthState {
  return {
    status: 'available',
    lastSuccessAt: null,
    lastFailureAt: null,
    lastError: null,
    consecutiveFailures: 0,
    lastLatencyMs: null
  };
}

/**
 * Tracks availability, failure counts, latency, and recovery cooldowns
 * for SportScore (primary) and CricketData (secondary).
 */
export class CricketDataHealthMonitor {
  private readonly states: Record<CricketDataProviderName, ProviderHealthState> = {
    sportscore: createInitialState(),
    cricketdata: createInitialState()
  };

  public recordSuccess(provider: CricketDataProviderName, latencyMs: number, nowMs = Date.now()): void {
    const state = this.states[provider];
    state.status = 'available';
    state.lastSuccessAt = nowMs;
    state.lastError = null;
    state.consecutiveFailures = 0;
    state.lastLatencyMs = Math.max(0, Math.round(latencyMs));
  }

  public recordFailure(
    provider: CricketDataProviderName,
    errorMessage: string,
    nowMs = Date.now()
  ): void {
    const state = this.states[provider];
    state.lastFailureAt = nowMs;
    state.lastError = errorMessage.slice(0, 240);
    state.consecutiveFailures += 1;
    state.status = state.consecutiveFailures >= FAILURE_THRESHOLD ? 'unavailable' : 'degraded';
  }

  public canAttempt(provider: CricketDataProviderName, nowMs = Date.now()): boolean {
    const state = this.states[provider];
    if (state.status !== 'unavailable') {
      return true;
    }
    if (state.lastFailureAt !== null && nowMs - state.lastFailureAt >= RECOVERY_COOLDOWN_MS) {
      // Allow a single recovery probe after cooldown
      return true;
    }
    return false;
  }

  public getSnapshot(
    provider: CricketDataProviderName,
    configured: boolean,
    anonymousAccessSupported: boolean,
    quota: ProviderQuotaReport
  ): ProviderHealthSnapshot {
    const state = this.states[provider];
    const effectiveUnavailable =
      (!configured && !anonymousAccessSupported) ||
      quota.exhausted ||
      state.status === 'unavailable';

    const status: ProviderHealthSnapshot['status'] = effectiveUnavailable
      ? 'unavailable'
      : state.status;

    const sourceState: MatchSourceType =
      status === 'unavailable' ? 'API_UNAVAILABLE' : 'REAL_API';

    return {
      provider,
      configured,
      anonymousAccessSupported,
      status,
      sourceState,
      lastSuccessAt: state.lastSuccessAt ? new Date(state.lastSuccessAt).toISOString() : null,
      lastFailureAt: state.lastFailureAt ? new Date(state.lastFailureAt).toISOString() : null,
      lastError: !configured && !anonymousAccessSupported
        ? 'API key not configured'
        : quota.exhausted
          ? 'Daily API quota exhausted'
          : state.lastError,
      consecutiveFailures: state.consecutiveFailures,
      lastLatencyMs: state.lastLatencyMs,
      quota
    };
  }

  public reset(): void {
    this.states.sportscore = createInitialState();
    this.states.cricketdata = createInitialState();
  }
}
