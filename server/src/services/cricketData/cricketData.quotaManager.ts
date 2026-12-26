import type { CricketDataProviderName } from '@shared/types';
import { matchEventBus } from '../matchEventBus.js';
import type { ProviderQuotaReport } from './cricketData.types.js';

export const SPORTSCORE_DAILY_ESTIMATED_LIMIT = 10_000;
export const CRICKETDATA_DAILY_HARD_LIMIT = 100;
export const CRICKETDATA_SCORECARD_COST = 10;
export const DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS = 60;
export const DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS = 300;
export const COMPLETED_SCORECARD_CACHE_TTL_SECONDS = 86_400;

interface QuotaCounter {
  dayKey: string;
  localUsed: number;
  providerHitsToday: number | null;
  providerHitsLimit: number | null;
}

function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Quota-aware cache and distributed lock manager for external cricket providers.
 * - SportScore: anonymous free tier ~10,000 req/24h per IP (estimated locally; >=60s caching).
 * - CricketData: hard 100 hits/day budget synchronized with provider `info.hitsToday` & `info.hitsLimit`.
 * - Uses Redis cache when available, with safe bounded in-memory fallback.
 */
export class CricketDataQuotaManager {
  private readonly counters: Record<CricketDataProviderName, QuotaCounter>;
  private readonly memoryCache = new Map<string, { value: string; expiresAt: number }>();
  private readonly memoryLocks = new Map<string, number>();

  constructor() {
    const today = getUtcDayKey();
    this.counters = {
      sportscore: {
        dayKey: today,
        localUsed: 0,
        providerHitsToday: null,
        providerHitsLimit: SPORTSCORE_DAILY_ESTIMATED_LIMIT
      },
      cricketdata: {
        dayKey: today,
        localUsed: 0,
        providerHitsToday: null,
        providerHitsLimit: CRICKETDATA_DAILY_HARD_LIMIT
      }
    };
  }

  private ensureCurrentDay(provider: CricketDataProviderName, now = new Date()): QuotaCounter {
    const counter = this.counters[provider];
    const today = getUtcDayKey(now);
    if (counter.dayKey !== today) {
      counter.dayKey = today;
      counter.localUsed = 0;
      counter.providerHitsToday = null;
      counter.providerHitsLimit =
        provider === 'cricketdata'
          ? CRICKETDATA_DAILY_HARD_LIMIT
          : SPORTSCORE_DAILY_ESTIMATED_LIMIT;
    }
    return counter;
  }

  public canConsume(provider: CricketDataProviderName, cost = 1, now = new Date()): boolean {
    const safeCost = Math.max(1, Math.floor(cost));
    const report = this.getQuotaReport(provider, now);
    if (report.remainingToday === null) {
      return !report.exhausted;
    }
    return report.remainingToday >= safeCost;
  }

  public recordRequest(provider: CricketDataProviderName, cost = 1, now = new Date()): void {
    const counter = this.ensureCurrentDay(provider, now);
    counter.localUsed += Math.max(1, Math.floor(cost));
  }

  public syncProviderReportedQuota(
    provider: CricketDataProviderName,
    hitsToday?: number,
    hitsLimit?: number,
    now = new Date()
  ): void {
    const counter = this.ensureCurrentDay(provider, now);
    if (typeof hitsToday === 'number' && Number.isFinite(hitsToday) && hitsToday >= 0) {
      counter.providerHitsToday = Math.floor(hitsToday);
      // Keep local counter at least as high as provider-reported usage
      counter.localUsed = Math.max(counter.localUsed, counter.providerHitsToday);
    }
    if (typeof hitsLimit === 'number' && Number.isFinite(hitsLimit) && hitsLimit > 0) {
      counter.providerHitsLimit = Math.floor(hitsLimit);
    }
  }

  public markExhausted(provider: CricketDataProviderName, now = new Date()): void {
    const counter = this.ensureCurrentDay(provider, now);
    const limit =
      counter.providerHitsLimit ??
      (provider === 'cricketdata'
        ? CRICKETDATA_DAILY_HARD_LIMIT
        : SPORTSCORE_DAILY_ESTIMATED_LIMIT);
    counter.localUsed = Math.max(counter.localUsed, limit);
    counter.providerHitsToday = Math.max(counter.providerHitsToday ?? 0, limit);
  }

  public getQuotaReport(provider: CricketDataProviderName, now = new Date()): ProviderQuotaReport {
    const counter = this.ensureCurrentDay(provider, now);
    const isCricketData = provider === 'cricketdata';
    const configuredLimit = isCricketData
      ? Math.min(counter.providerHitsLimit ?? CRICKETDATA_DAILY_HARD_LIMIT, CRICKETDATA_DAILY_HARD_LIMIT)
      : counter.providerHitsLimit ?? SPORTSCORE_DAILY_ESTIMATED_LIMIT;

    const usedToday = Math.max(counter.localUsed, counter.providerHitsToday ?? 0);
    const remainingToday = Math.max(0, configuredLimit - usedToday);
    const hasProviderInfo = counter.providerHitsToday !== null;

    return {
      dailyLimit: configuredLimit,
      usedToday,
      remainingToday,
      isExact: isCricketData && hasProviderInfo,
      source: hasProviderInfo
        ? 'provider_reported'
        : isCricketData
          ? 'local_counter'
          : 'estimated',
      exhausted: remainingToday <= 0
    };
  }

  public async getCached<T>(key: string): Promise<T | null> {
    const transport = matchEventBus.getTransport();
    if (transport?.isAvailable() && transport.getCache) {
      try {
        const raw = await transport.getCache(key);
        if (raw) {
          return JSON.parse(raw) as T;
        }
      } catch {
        // Fall through to local memory cache
      }
    }

    const entry = this.memoryCache.get(key);
    if (entry && entry.expiresAt > Date.now()) {
      try {
        return JSON.parse(entry.value) as T;
      } catch {
        this.memoryCache.delete(key);
      }
    } else if (entry) {
      this.memoryCache.delete(key);
    }

    return null;
  }

  public async setCached<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (this.memoryCache.size >= 500) {
      const oldest = this.memoryCache.keys().next().value;
      if (oldest !== undefined) {
        this.memoryCache.delete(oldest);
      }
    }
    this.memoryCache.set(key, {
      value: serialized,
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000
    });

    const transport = matchEventBus.getTransport();
    if (transport?.isAvailable() && transport.setCache) {
      await transport.setCache(key, serialized, Math.max(1, ttlSeconds));
    }
  }

  /**
   * Acquires a short-lived lock (best-effort via Redis cache or in-process memory)
   * so multiple backend instances do not redundantly poll external cricket APIs.
   */
  public async acquireLock(lockKey: string, ttlSeconds: number): Promise<boolean> {
    const now = Date.now();
    const existingMem = this.memoryLocks.get(lockKey);
    if (existingMem && existingMem > now) {
      return false;
    }

    const transport = matchEventBus.getTransport();
    if (transport?.isAvailable() && transport.getCache && transport.setCache) {
      try {
        const held = await transport.getCache(lockKey);
        if (held) {
          return false;
        }
        await transport.setCache(lockKey, matchEventBus.instanceId, Math.max(5, ttlSeconds));
      } catch {
        // Proceed with local lock fallback
      }
    }

    this.memoryLocks.set(lockKey, now + Math.max(5, ttlSeconds) * 1000);
    return true;
  }

  public async releaseLock(lockKey: string): Promise<void> {
    this.memoryLocks.delete(lockKey);
    const transport = matchEventBus.getTransport();
    if (transport?.isAvailable() && transport.deleteCache) {
      try {
        await transport.deleteCache(lockKey);
      } catch {
        // Lock expires naturally via TTL
      }
    }
  }

  public reset(): void {
    this.memoryCache.clear();
    this.memoryLocks.clear();
    const today = getUtcDayKey();
    this.counters.sportscore = {
      dayKey: today,
      localUsed: 0,
      providerHitsToday: null,
      providerHitsLimit: SPORTSCORE_DAILY_ESTIMATED_LIMIT
    };
    this.counters.cricketdata = {
      dayKey: today,
      localUsed: 0,
      providerHitsToday: null,
      providerHitsLimit: CRICKETDATA_DAILY_HARD_LIMIT
    };
  }
}
