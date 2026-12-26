import type {
  BallEvent,
  CricketCoverageInfo,
  CricketDataProviderName,
  InningsSummary,
  MatchFormat,
  MatchStatus,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedScorecard,
  NormalizedSeries,
  NormalizedTeam,
  ProviderAttribution,
  Team
} from '@shared/types';

export interface ProviderQuotaReport {
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
  isExact: boolean;
  source: 'provider_reported' | 'local_counter' | 'estimated';
  exhausted: boolean;
}

export interface ProviderErrorInfo {
  code:
    | 'TIMEOUT'
    | 'RATE_LIMITED'
    | 'QUOTA_EXHAUSTED'
    | 'INVALID_CREDENTIALS'
    | 'HTTP_ERROR'
    | 'NETWORK_ERROR'
    | 'INVALID_RESPONSE'
    | 'NOT_CONFIGURED'
    | 'UNSUPPORTED';
  message: string;
  statusCode?: number;
  retryable: boolean;
}

export class CricketProviderError extends Error {
  public readonly provider: CricketDataProviderName;
  public readonly info: ProviderErrorInfo;

  constructor(provider: CricketDataProviderName, info: ProviderErrorInfo) {
    super(`[${provider}] ${info.message}`);
    this.name = 'CricketProviderError';
    this.provider = provider;
    this.info = info;
  }
}

export interface ExternalMatchSnapshot {
  provider: CricketDataProviderName;
  providerMatchId: string;
  title: string;
  format: MatchFormat;
  oversLimit: number | null;
  status: MatchStatus;
  venue: string;
  startTime: Date | null;
  seriesName: string | null;
  teams: [Team, Team];
  innings: InningsSummary[];
  currentInnings: 1 | 2 | 3 | 4;
  resultText: string | null;
  dataUpdatedAt: Date | null;
  coverage: CricketCoverageInfo;
  attribution: ProviderAttribution | null;
  /** Only populated when genuinely provided by the external API */
  deliveries: Array<Omit<BallEvent, 'matchId' | 'cycle'>>;
}

export interface ExternalScorecardResult {
  provider: CricketDataProviderName;
  providerMatchId: string;
  innings: InningsSummary[];
  dataUpdatedAt: Date | null;
  attribution: ProviderAttribution | null;
}

export interface ProviderFetchResult<T> {
  data: T;
  latencyMs: number;
  fromCache: boolean;
  quotaInfo?: {
    hitsToday?: number;
    hitsLimit?: number;
  };
}

export interface CricketDataProvider {
  readonly name: CricketDataProviderName;
  readonly anonymousAccessSupported: boolean;
  isConfigured(): boolean;
  getLiveMatches(): Promise<ExternalMatchSnapshot[]>;
  getFixtures(offset?: number): Promise<NormalizedFixture[]>;
  getMatchDetails(providerMatchId: string): Promise<ExternalMatchSnapshot | null>;
  getScorecard(
    providerMatchId: string,
    options?: { cacheTtlSeconds?: number }
  ): Promise<ExternalScorecardResult | null>;
  getTeams(query?: string): Promise<NormalizedTeam[]>;
  getPlayer(providerPlayerId: string): Promise<NormalizedPlayer | null>;
  getSeries(offset?: number): Promise<NormalizedSeries[]>;
  getBallByBall(providerMatchId: string): Promise<Array<Omit<BallEvent, 'matchId' | 'cycle'>>>;
}

export interface ScorecardSyncPayload {
  scorecard: NormalizedScorecard;
}
