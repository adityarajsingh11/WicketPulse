import { z } from 'zod';
import type {
  BallEvent,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedSeries,
  NormalizedTeam
} from '@shared/types';
import { REDIS_CRICKETDATA_CACHE_PREFIX } from '../../../config/redis.js';
import { fetchProviderJson } from '../cricketData.adapter.js';
import type { CricketDataHealthMonitor } from '../cricketData.health.js';
import {
  buildInternalRealMatchId,
  normalizeCricketDataMatch,
  normalizeCricketDataPlayer,
  normalizeCricketDataScorecard,
  normalizeCricketDataSeries
} from '../cricketData.normalizer.js';
import {
  type CricketDataQuotaManager,
  CRICKETDATA_SCORECARD_COST,
  DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS
} from '../cricketData.quotaManager.js';
import {
  type CricketDataProvider,
  CricketProviderError,
  type ExternalMatchSnapshot,
  type ExternalScorecardResult
} from '../cricketData.types.js';
import {
  cricketDataEnvelopeSchema,
  cricketDataMatchSchema,
  cricketDataPlayerSchema,
  cricketDataScorecardSchema,
  cricketDataSeriesSchema
} from '../cricketData.validator.js';

export interface CricketDataOrgProviderOptions {
  baseUrl: string;
  apiKey?: string;
  quotaManager: CricketDataQuotaManager;
  healthMonitor: CricketDataHealthMonitor;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Secondary external cricket provider: CricketData / CricAPI v1.
 * - Base URL: https://api.cricapi.com/v1
 * - Requires free API key (`apikey` query param).
 * - Hard daily budget: 100 hits/day; tracks `info.hitsToday` & `info.hitsLimit` on every response.
 * - Never exposes API key in errors, logs, or responses.
 */
export class CricketDataOrgProvider implements CricketDataProvider {
  public readonly name = 'cricketdata' as const;
  public readonly anonymousAccessSupported = false;

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly quotaManager: CricketDataQuotaManager;
  private readonly healthMonitor: CricketDataHealthMonitor;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl?: typeof fetch;

  constructor(options: CricketDataOrgProviderOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = (options.apiKey ?? '').trim();
    this.quotaManager = options.quotaManager;
    this.healthMonitor = options.healthMonitor;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.maxRetries = options.maxRetries ?? 1;
    this.fetchImpl = options.fetchImpl;
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private async requestEndpoint(
    endpoint: string,
    params: Record<string, string | number>,
    cacheKey: string,
    ttlSeconds: number,
    hitCost = 1
  ): Promise<unknown> {
    if (!this.isConfigured()) {
      throw new CricketProviderError(this.name, {
        code: 'NOT_CONFIGURED',
        message: 'CRICKETDATA_API_KEY is not configured',
        retryable: false
      });
    }

    const cached = await this.quotaManager.getCached<unknown>(cacheKey);
    if (cached !== null) {
      return cached;
    }

    if (!this.healthMonitor.canAttempt(this.name)) {
      throw new CricketProviderError(this.name, {
        code: 'HTTP_ERROR',
        message: 'CricketData temporarily unavailable (circuit cooldown)',
        retryable: false
      });
    }

    if (!this.quotaManager.canConsume(this.name, hitCost)) {
      throw new CricketProviderError(this.name, {
        code: 'QUOTA_EXHAUSTED',
        message: `CricketData daily free-tier budget insufficient (requires ${hitCost} hits)`,
        retryable: false
      });
    }

    const urlObj = new URL(`${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`);
    urlObj.searchParams.set('apikey', this.apiKey);
    for (const [k, v] of Object.entries(params)) {
      urlObj.searchParams.set(k, String(v));
    }

    this.quotaManager.recordRequest(this.name, hitCost);

    try {
      const result = await fetchProviderJson({
        provider: this.name,
        url: urlObj.toString(),
        timeoutMs: this.timeoutMs,
        maxRetries: this.maxRetries,
        fetchImpl: this.fetchImpl
      });

      const envelope = cricketDataEnvelopeSchema.safeParse(result.data);
      if (!envelope.success) {
        throw new CricketProviderError(this.name, {
          code: 'INVALID_RESPONSE',
          message: 'CricketData envelope failed validation',
          retryable: false
        });
      }

      if (envelope.data.info) {
        this.quotaManager.syncProviderReportedQuota(
          this.name,
          envelope.data.info.hitsToday ?? envelope.data.info.hitsUsed,
          envelope.data.info.hitsLimit
        );
      }

      if (envelope.data.status && envelope.data.status.toLowerCase() !== 'success') {
        const reason = envelope.data.reason ?? `Provider status: ${envelope.data.status}`;
        if (/limit|hits|quota|blocked/i.test(reason)) {
          this.quotaManager.markExhausted(this.name);
          throw new CricketProviderError(this.name, {
            code: 'QUOTA_EXHAUSTED',
            message: reason,
            retryable: false
          });
        }
        if (/apikey|invalid key|unauthorized/i.test(reason)) {
          throw new CricketProviderError(this.name, {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid CricketData API key',
            retryable: false
          });
        }
        throw new CricketProviderError(this.name, {
          code: 'HTTP_ERROR',
          message: reason,
          retryable: false
        });
      }

      this.healthMonitor.recordSuccess(this.name, result.latencyMs);
      const payload = envelope.data.data;
      await this.quotaManager.setCached(cacheKey, payload, ttlSeconds);
      return payload;
    } catch (err) {
      if (err instanceof CricketProviderError) {
        if (err.info.code === 'RATE_LIMITED') {
          this.quotaManager.markExhausted(this.name);
        }
        if (err.info.code !== 'NOT_CONFIGURED') {
          this.healthMonitor.recordFailure(this.name, err.info.message);
        }
        throw err;
      }
      const message = err instanceof Error ? err.message : 'CricketData request failed';
      this.healthMonitor.recordFailure(this.name, message);
      throw new CricketProviderError(this.name, {
        code: 'NETWORK_ERROR',
        message,
        retryable: true
      });
    }
  }

  public async getLiveMatches(): Promise<ExternalMatchSnapshot[]> {
    const data = await this.requestEndpoint(
      'currentMatches',
      { offset: 0 },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}currentMatches:0`,
      DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS
    );
    const parsed = z.array(cricketDataMatchSchema).safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData currentMatches payload failed schema validation',
        retryable: false
      });
    }
    return parsed.data.map((m) => normalizeCricketDataMatch(m));
  }

  public async getFixtures(offset = 0): Promise<NormalizedFixture[]> {
    const data = await this.requestEndpoint(
      'matches',
      { offset },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}matches:${offset}`,
      DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS
    );
    const parsed = z.array(cricketDataMatchSchema).safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData matches payload failed schema validation',
        retryable: false
      });
    }
    return parsed.data.map((m) => {
      const snap = normalizeCricketDataMatch(m);
      return {
        id: buildInternalRealMatchId('cricketdata', snap.providerMatchId),
        provider: 'cricketdata',
        providerMatchId: snap.providerMatchId,
        title: snap.title,
        status: snap.status,
        format: snap.format,
        venue: snap.venue,
        startTime: snap.startTime ? snap.startTime.toISOString() : null,
        seriesName: snap.seriesName,
        teams: snap.teams,
        sourceType: 'REAL_API',
        dataUpdatedAt: null,
        attribution: null
      };
    });
  }

  public async getMatchDetails(providerMatchId: string): Promise<ExternalMatchSnapshot | null> {
    const data = await this.requestEndpoint(
      'match_info',
      { id: providerMatchId },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}match_info:${providerMatchId}`,
      DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS
    );
    const parsed = cricketDataMatchSchema.safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData match_info payload failed schema validation',
        retryable: false
      });
    }
    return normalizeCricketDataMatch(parsed.data);
  }

  public async getScorecard(
    providerMatchId: string,
    options?: { cacheTtlSeconds?: number }
  ): Promise<ExternalScorecardResult | null> {
    const ttlSeconds = options?.cacheTtlSeconds ?? DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS;
    const data = await this.requestEndpoint(
      'match_scorecard',
      { id: providerMatchId },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}match_scorecard:${providerMatchId}`,
      ttlSeconds,
      CRICKETDATA_SCORECARD_COST
    );
    const parsed = cricketDataScorecardSchema.safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData match_scorecard payload failed schema validation',
        retryable: false
      });
    }
    return normalizeCricketDataScorecard(parsed.data);
  }

  public async getTeams(): Promise<NormalizedTeam[]> {
    // CricketData v1 does not expose a standalone teams list endpoint on free tier
    return [];
  }

  public async getPlayer(providerPlayerId: string): Promise<NormalizedPlayer | null> {
    const data = await this.requestEndpoint(
      'players_info',
      { id: providerPlayerId },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}player:${providerPlayerId}`,
      DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS * 2
    );
    const parsed = cricketDataPlayerSchema.safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData players_info payload failed schema validation',
        retryable: false
      });
    }
    return normalizeCricketDataPlayer(parsed.data);
  }

  public async getSeries(offset = 0): Promise<NormalizedSeries[]> {
    const data = await this.requestEndpoint(
      'series',
      { offset },
      `${REDIS_CRICKETDATA_CACHE_PREFIX}series:${offset}`,
      DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS * 4
    );
    const parsed = z.array(cricketDataSeriesSchema).safeParse(data);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'CricketData series payload failed schema validation',
        retryable: false
      });
    }
    return parsed.data.map((s) => normalizeCricketDataSeries(s));
  }

  public async getBallByBall(
    _providerMatchId: string
  ): Promise<Array<Omit<BallEvent, 'matchId' | 'cycle'>>> {
    // Free-tier CricketData / CricAPI v1 does not guarantee ball-by-ball feed access
    return [];
  }
}
