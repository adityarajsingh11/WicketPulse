import type {
  BallEvent,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedSeries,
  NormalizedTeam
} from '@shared/types';
import { REDIS_SPORTSCORE_CACHE_PREFIX } from '../../../config/redis.js';
import { fetchProviderJson } from '../cricketData.adapter.js';
import type { CricketDataHealthMonitor } from '../cricketData.health.js';
import {
  normalizeSportScoreFixture,
  normalizeSportScoreMatch,
  normalizeSportScoreTeam,
  SPORTSCORE_ATTRIBUTION
} from '../cricketData.normalizer.js';
import {
  type CricketDataQuotaManager,
  DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS
} from '../cricketData.quotaManager.js';
import {
  type CricketDataProvider,
  CricketProviderError,
  type ExternalMatchSnapshot,
  type ExternalScorecardResult
} from '../cricketData.types.js';
import {
  sportScoreListResponseSchema,
  sportScoreMatchSchema,
  sportScoreTeamListResponseSchema
} from '../cricketData.validator.js';

export interface SportScoreProviderOptions {
  baseUrl: string;
  apiKey?: string;
  quotaManager: CricketDataQuotaManager;
  healthMonitor: CricketDataHealthMonitor;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

function extractMatchArray(parsed: unknown): ReturnType<typeof sportScoreListResponseSchema.parse> {
  return sportScoreListResponseSchema.parse(parsed);
}

function unwrapMatchList(
  parsed: ReturnType<typeof extractMatchArray>
) {
  if (Array.isArray(parsed)) return parsed;
  return parsed.data ?? parsed.matches ?? parsed.fixtures ?? parsed.results ?? [];
}

/**
 * Primary external cricket provider: SportScore.
 * - Base URL: https://sportscore.com
 * - Documented endpoints: /api/v1/cricket/live/, /api/v1/fixtures/, /api/v1/match/, /api/v1/team/, /api/v1/search/
 * - Works anonymously (~10,000 req/24h per IP); optional key header only added when supplied.
 * - Enforces >=60s cache window and Attribution link requirement.
 */
export class SportScoreProvider implements CricketDataProvider {
  public readonly name = 'sportscore' as const;
  public readonly anonymousAccessSupported = true;

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly quotaManager: CricketDataQuotaManager;
  private readonly healthMonitor: CricketDataHealthMonitor;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl?: typeof fetch;

  constructor(options: SportScoreProviderOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = (options.apiKey ?? '').trim();
    this.quotaManager = options.quotaManager;
    this.healthMonitor = options.healthMonitor;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.maxRetries = options.maxRetries ?? 1;
    this.fetchImpl = options.fetchImpl;
  }

  public isConfigured(): boolean {
    return Boolean(this.baseUrl);
  }

  private buildHeaders(): Record<string, string> {
    if (!this.apiKey) {
      return {};
    }
    return { Authorization: `Bearer ${this.apiKey}` };
  }

  private async requestJson(path: string, cacheKey: string, ttlSeconds: number): Promise<unknown> {
    const cached = await this.quotaManager.getCached<unknown>(cacheKey);
    if (cached !== null) {
      return cached;
    }

    if (!this.healthMonitor.canAttempt(this.name)) {
      throw new CricketProviderError(this.name, {
        code: 'HTTP_ERROR',
        message: 'SportScore temporarily unavailable (circuit cooldown)',
        retryable: false
      });
    }

    if (!this.quotaManager.canConsume(this.name)) {
      throw new CricketProviderError(this.name, {
        code: 'QUOTA_EXHAUSTED',
        message: 'SportScore estimated daily quota exhausted',
        retryable: false
      });
    }

    const url = `${this.baseUrl}${path}`;
    this.quotaManager.recordRequest(this.name);

    try {
      const result = await fetchProviderJson({
        provider: this.name,
        url,
        headers: this.buildHeaders(),
        timeoutMs: this.timeoutMs,
        maxRetries: this.maxRetries,
        fetchImpl: this.fetchImpl
      });
      this.healthMonitor.recordSuccess(this.name, result.latencyMs);
      await this.quotaManager.setCached(cacheKey, result.data, ttlSeconds);
      return result.data;
    } catch (err) {
      if (err instanceof CricketProviderError) {
        if (err.info.code === 'RATE_LIMITED') {
          this.quotaManager.markExhausted(this.name);
        }
        this.healthMonitor.recordFailure(this.name, err.info.message);
        throw err;
      }
      const message = err instanceof Error ? err.message : 'SportScore request failed';
      this.healthMonitor.recordFailure(this.name, message);
      throw new CricketProviderError(this.name, {
        code: 'NETWORK_ERROR',
        message,
        retryable: true
      });
    }
  }

  public async getLiveMatches(): Promise<ExternalMatchSnapshot[]> {
    const raw = await this.requestJson(
      '/api/v1/cricket/live/',
      `${REDIS_SPORTSCORE_CACHE_PREFIX}live`,
      DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS
    );
    const parsed = sportScoreListResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'SportScore live matches payload failed schema validation',
        retryable: false
      });
    }
    return unwrapMatchList(parsed.data).map((m) => normalizeSportScoreMatch(m));
  }

  public async getFixtures(): Promise<NormalizedFixture[]> {
    const raw = await this.requestJson(
      '/api/v1/fixtures/?sport=cricket',
      `${REDIS_SPORTSCORE_CACHE_PREFIX}fixtures`,
      DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS
    );
    const parsed = sportScoreListResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'SportScore fixtures payload failed schema validation',
        retryable: false
      });
    }
    return unwrapMatchList(parsed.data).map((m) => normalizeSportScoreFixture(m));
  }

  public async getMatchDetails(providerMatchId: string): Promise<ExternalMatchSnapshot | null> {
    const raw = await this.requestJson(
      `/api/v1/match/?sport=cricket&id=${encodeURIComponent(providerMatchId)}`,
      `${REDIS_SPORTSCORE_CACHE_PREFIX}match:${providerMatchId}`,
      DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS
    );

    const candidate =
      raw && typeof raw === 'object' && 'data' in (raw as Record<string, unknown>)
        ? (raw as { data: unknown }).data
        : raw;

    const parsed = sportScoreMatchSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'SportScore match detail payload failed schema validation',
        retryable: false
      });
    }
    return normalizeSportScoreMatch(parsed.data);
  }

  public async getScorecard(providerMatchId: string): Promise<ExternalScorecardResult | null> {
    const details = await this.getMatchDetails(providerMatchId);
    if (!details) return null;
    return {
      provider: this.name,
      providerMatchId: details.providerMatchId,
      innings: details.innings,
      dataUpdatedAt: details.dataUpdatedAt,
      attribution: SPORTSCORE_ATTRIBUTION
    };
  }

  public async getTeams(query?: string): Promise<NormalizedTeam[]> {
    const path = query
      ? `/api/v1/search/?sport=cricket&q=${encodeURIComponent(query)}`
      : '/api/v1/team/?sport=cricket';
    const cacheKey = `${REDIS_SPORTSCORE_CACHE_PREFIX}teams:${query ?? 'all'}`;
    const raw = await this.requestJson(path, cacheKey, DEFAULT_SPORTSCORE_CACHE_TTL_SECONDS * 5);

    const parsed = sportScoreTeamListResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new CricketProviderError(this.name, {
        code: 'INVALID_RESPONSE',
        message: 'SportScore teams payload failed schema validation',
        retryable: false
      });
    }

    const list = Array.isArray(parsed.data)
      ? parsed.data
      : parsed.data.data ?? parsed.data.teams ?? parsed.data.results ?? [];

    return list.map((t, idx) => normalizeSportScoreTeam(t, idx));
  }

  public async getPlayer(_providerPlayerId: string): Promise<NormalizedPlayer | null> {
    // Player-profile endpoint is not verified on SportScore anonymous free tier
    return null;
  }

  public async getSeries(): Promise<NormalizedSeries[]> {
    // Standalone series listing is not verified on SportScore anonymous free tier
    return [];
  }

  public async getBallByBall(
    providerMatchId: string
  ): Promise<Array<Omit<BallEvent, 'matchId' | 'cycle'>>> {
    const details = await this.getMatchDetails(providerMatchId);
    return details?.deliveries ?? [];
  }
}
