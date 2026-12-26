/**
 * WicketPulse — Shared TypeScript domain & API contract definitions.
 * Pure declaration file (zero runtime emission; safe across client and server builds).
 */

/* -------------------- Auth & Users -------------------- */

export type UserRole = 'fan' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface SignupInput extends AuthCredentials {
  name: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

/* -------------------- Matches & Teams -------------------- */

export type MatchFormat = 'TEST' | 'ODI' | 'T20' | 'T10' | 'T5' | 'CUSTOM';

export type MatchStatus = 'UPCOMING' | 'LIVE' | 'INNINGS_BREAK' | 'COMPLETED';

export type CricketDataProviderName = 'sportscore' | 'cricketdata';

export type MatchSourceType = 'REAL_API' | 'SIMULATOR' | 'API_UNAVAILABLE';

export type MatchSourceStatus = 'ok' | 'stale' | 'unavailable';

export interface CricketCoverageInfo {
  liveScores: boolean;
  fixtures: boolean;
  scorecard: boolean;
  ballByBall: boolean;
  teams: boolean;
  players: boolean;
  series: boolean;
}

export interface ProviderAttribution {
  label: string;
  url: string;
}

export interface ExternalMatchSourceMeta {
  provider: CricketDataProviderName;
  providerMatchId: string;
  internalMatchId: string;
  sourceType: MatchSourceType;
  lastSyncedAt: string | null;
  dataUpdatedAt: string | null;
  sourceStatus: MatchSourceStatus;
  coverage: CricketCoverageInfo;
  attribution: ProviderAttribution | null;
}

export interface NormalizedFixture {
  id: string;
  provider: CricketDataProviderName;
  providerMatchId: string;
  title: string;
  status: MatchStatus;
  format: MatchFormat;
  venue: string;
  startTime: string | null;
  seriesName: string | null;
  teams: [Team, Team];
  sourceType: MatchSourceType;
  dataUpdatedAt: string | null;
  attribution: ProviderAttribution | null;
}

export interface NormalizedTeam {
  id: string;
  provider: CricketDataProviderName;
  providerTeamId: string;
  name: string;
  code: string;
  country?: string | null;
  logoUrl?: string | null;
}

export interface NormalizedPlayer {
  id: string;
  provider: CricketDataProviderName;
  providerPlayerId: string;
  name: string;
  country?: string | null;
  role?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  dateOfBirth?: string | null;
}

export interface NormalizedSeries {
  id: string;
  provider: CricketDataProviderName;
  providerSeriesId: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  matchCount?: number | null;
}

export interface NormalizedScorecard {
  matchId: string;
  provider: CricketDataProviderName | 'simulator';
  sourceType: MatchSourceType;
  sourceStatus: MatchSourceStatus;
  innings: InningsSummary[];
  lastSyncedAt: string | null;
  dataUpdatedAt: string | null;
  attribution: ProviderAttribution | null;
}

export interface ProviderHealthSnapshot {
  provider: CricketDataProviderName;
  configured: boolean;
  anonymousAccessSupported: boolean;
  status: 'available' | 'degraded' | 'unavailable';
  sourceState: MatchSourceType;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  lastLatencyMs: number | null;
  quota: {
    dailyLimit: number | null;
    usedToday: number;
    remainingToday: number | null;
    isExact: boolean;
    source: 'provider_reported' | 'local_counter' | 'estimated';
    exhausted: boolean;
  };
}

export interface CricketDataHealthResponse {
  overallSourceState: MatchSourceType;
  providers: Record<CricketDataProviderName, ProviderHealthSnapshot>;
  lastSyncAt: string | null;
  syncRunning: boolean;
  checkedAt: string;
}

export interface TeamPlayer {
  id: string;
  name: string;
  role?: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
}

export interface Team {
  code: string;
  name: string;
  color?: string;
  players: TeamPlayer[];
}

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  total: number;
}

export interface BatterScorecardEntry {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  dismissal: string;
  isOut: boolean;
  isOnStrike: boolean;
}

export interface BowlerScorecardEntry {
  playerId: string;
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  batterName: string;
  seq: number;
}

export interface InningsSummary {
  number: 1 | 2 | 3 | 4;
  battingCode: string;
  bowlingCode: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  target?: number;
  runRate?: number;
  requiredRunRate?: number | null;
  extras?: ExtrasBreakdown;
  strikerId?: string | null;
  nonStrikerId?: string | null;
  bowlerId?: string | null;
  nextBatterIndex?: number;
  battingCard?: BatterScorecardEntry[];
  bowlingCard?: BowlerScorecardEntry[];
  fallOfWickets?: FallOfWicket[];
}

export interface TossInfo {
  winnerCode: string;
  decision: 'BAT' | 'BOWL';
}

export interface SimulatorMetadata {
  active: boolean;
  intervalMs: number;
  lastTickAt?: string | null;
}

export interface Match {
  id: string;
  title: string;
  format: MatchFormat;
  oversLimit: number | null;
  status: MatchStatus;
  venue?: string;
  startTime?: string | null;
  predictionDeadline?: string | null;
  isDemo?: boolean;
  sourceType?: MatchSourceType;
  provider?: CricketDataProviderName | null;
  providerMatchId?: string | null;
  lastSyncedAt?: string | null;
  dataUpdatedAt?: string | null;
  sourceStatus?: MatchSourceStatus;
  seriesName?: string | null;
  coverage?: CricketCoverageInfo;
  ballByBallAvailable?: boolean;
  attribution?: ProviderAttribution | null;
  cycle: number;
  teams: [Team, Team];
  toss?: TossInfo | null;
  currentInnings: 1 | 2 | 3 | 4;
  innings: InningsSummary[];
  seq: number;
  version?: number;
  resultText?: string | null;
  simulator?: SimulatorMetadata;
  createdAt?: string;
  updatedAt?: string;
}

export type SimulateAction = 'step' | 'start' | 'pause' | 'status';

export interface SimulateResponse {
  match: Match;
  simulatedBalls: BallEvent[];
  simulator: {
    matchId: string;
    running: boolean;
    intervalMs: number;
  };
}

export interface CreateMatchInput {
  id?: string;
  title: string;
  format?: MatchFormat;
  oversLimit?: number | null;
  status?: MatchStatus;
  venue?: string;
  startTime?: string | null;
  predictionDeadline?: string | null;
  isDemo?: boolean;
  teams: [Team, Team];
  toss?: TossInfo | null;
  currentInnings?: 1 | 2 | 3 | 4;
  innings?: InningsSummary[];
  resultText?: string | null;
}

export interface UpdateMatchInput {
  title?: string;
  format?: MatchFormat;
  oversLimit?: number | null;
  status?: MatchStatus;
  venue?: string;
  startTime?: string | null;
  predictionDeadline?: string | null;
  isDemo?: boolean;
  teams?: [Team, Team];
  toss?: TossInfo | null;
  currentInnings?: 1 | 2 | 3 | 4;
  innings?: InningsSummary[];
  resultText?: string | null;
}

export interface MatchesResponse {
  matches: Match[];
}

export interface MatchResponse {
  match: Match;
}

export interface MeResponse {
  user: User;
}

/* -------------------- Balls & Commentary -------------------- */

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';

export type CommentarySource = 'gemini' | 'groq' | 'fallback';

export type CommentaryStatus = 'pending' | 'ready';

export interface WicketInfo {
  kind: 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED' | 'HIT_WICKET';
  dismissedPlayer: string;
  fielder?: string | null;
}

export interface WicketAlertEvent {
  type: 'wicket';
  /** Globally unique identifier `${matchId}:${cycle}:${seq}` for cross-instance deduplication */
  eventId: string;
  matchId: string;
  matchTitle: string;
  teamCode: string;
  teamName: string;
  dismissedPlayer: string;
  dismissalKind: WicketInfo['kind'];
  fielder?: string | null;
  bowler: string;
  score: ScoreSnapshot;
  seq: number;
  cycle: number;
  /** 1..4 for Test matches, 1..2 for limited-overs matches */
  innings: 1 | 2 | 3 | 4;
  ts: string;
}

export interface WicketEventEnvelope {
  eventId: string;
  originInstanceId: string;
  matchId: string;
  seq: number;
  wicket: WicketAlertEvent;
  publishedAt: string;
}

export interface PushConfigResponse {
  configured: boolean;
  publicKey: string | null;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  matchId?: string;
}

export interface ScoreSnapshot {
  runs: number;
  wickets: number;
  overs: string;
  legalBalls: number;
}

export interface BallEvent {
  type: 'ball';
  matchId: string;
  seq: number;
  cycle: number;
  /** 1..4 for Test matches, 1..2 for limited-overs matches */
  innings: 1 | 2 | 3 | 4;
  /** 1-based over number (e.g., 1..5 for demo match) */
  over: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  runsBat: number;
  runsExtra: number;
  extraType: ExtraType;
  runsTotal: number;
  wicket: WicketInfo | null;
  score: ScoreSnapshot;
  batter: string;
  bowler: string;
  commentary: string | null;
  commentaryStatus: CommentaryStatus;
  commentarySource: CommentarySource | null;
  isAiGenerated: boolean;
  ts: string;
}

/** Mandatory top-level response for GET /api/matches/:id/balls?since=<seq> */
export interface BallsResponse {
  balls: BallEvent[];
}

/* -------------------- Predictions & Leaderboard (Phase 5) -------------------- */

export type PredictionType = 'MATCH_WINNER' | 'TOSS_WINNER' | 'FIRST_INNINGS_SCORE';

export type PredictionStatus = 'PENDING' | 'WON' | 'LOST' | 'VOID';

export type MatchOutcomeType = 'NORMAL' | 'TIE' | 'ABANDONED' | 'NO_RESULT';

export type LeaderboardScope = 'global' | 'weekly';

export interface ScoringRulesConfig {
  matchWinnerPoints: number;
  tossWinnerPoints: number;
  scoreExactPoints: number;
  scoreWithin5Points: number;
  scoreWithin15Points: number;
}

export interface MatchPrediction {
  id: string;
  matchId: string;
  cycle: number;
  isDemo: boolean;
  userId: string;
  userName: string;
  type: PredictionType;
  value: string;
  status: PredictionStatus;
  pointsAwarded: number;
  actualValue: string | null;
  settledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitPredictionRequest {
  type: PredictionType;
  value: string | number;
}

export interface PredictionTypeSummary {
  type: PredictionType;
  totalCount: number;
  countsByValue: Record<string, number>;
}

export interface MatchPredictionsResponse {
  matchId: string;
  cycle: number;
  isDemo: boolean;
  predictionDeadline: string | null;
  locked: boolean;
  scoringRules: ScoringRulesConfig;
  summaries: PredictionTypeSummary[];
  userPredictions: MatchPrediction[];
}

export interface SettlePredictionsRequest {
  outcome: MatchOutcomeType;
  verified: boolean;
  source?: 'official' | 'simulator';
  winnerCode?: string;
  tossWinnerCode?: string;
  firstInningsScore?: number;
}

export interface SettlePredictionsResponse {
  matchId: string;
  cycle: number;
  outcome: MatchOutcomeType;
  settledCount: number;
  wonCount: number;
  lostCount: number;
  voidCount: number;
  totalPointsAwarded: number;
  settledAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  wonCount: number;
  lostCount: number;
  totalPredictions: number;
  accuracy: number;
}

export interface LeaderboardResponse {
  scope: LeaderboardScope;
  matchId?: string;
  cached: boolean;
  generatedAt: string;
  entries: LeaderboardEntry[];
}

/* -------------------- Gamification & Profile (Phase 5) -------------------- */

export type AchievementCode =
  | 'FIRST_PREDICTION'
  | 'FIRST_WIN'
  | 'FIVE_WINS'
  | 'CENTURION'
  | 'SHARPSHOOTER'
  | 'CHAT_STARTER';

export interface AchievementBadge {
  code: AchievementCode;
  title: string;
  description: string;
  awardedAt: string;
}

export interface UserProfileStats {
  user: User;
  totalPoints: number;
  totalPredictions: number;
  wonCount: number;
  lostCount: number;
  voidCount: number;
  pendingCount: number;
  accuracy: number;
  globalRank: number | null;
  weeklyRank: number | null;
  achievements: AchievementBadge[];
  recentPredictions: MatchPrediction[];
}

/* -------------------- Chat & Ask the Match -------------------- */

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  role: UserRole;
  text: string;
  clientMessageId?: string | null;
  createdAt: string;
}

/** Mandatory request body for POST /api/matches/:id/chat */
export interface ChatRequest {
  text: string;
  clientMessageId?: string;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ChatPostResponse {
  message: ChatMessage;
}

export interface AskRequest {
  question: string;
}

/** Mandatory public response for POST /api/matches/:id/ask */
export interface AskResponse {
  answer: string;
}

/* -------------------- API Health & Errors -------------------- */

/** Mandatory exact response for GET /api/health */
export interface HealthResponse {
  status: 'ok';
}

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  state: 'unconfigured' | 'disconnected' | 'connected' | 'connecting' | 'disconnecting' | 'unknown';
  error: string | null;
}

export interface RedisStatus {
  configured: boolean;
  connected: boolean;
  mode: 'redis_pubsub' | 'local_fallback';
  publisherState: string;
  subscriberState: string;
  error: string | null;
}

export interface IntegrationStatuses {
  jwt: 'configured' | 'not_configured';
  redis: 'connected' | 'disconnected' | 'not_configured';
  gemini: 'configured' | 'not_configured';
  groq: 'configured' | 'not_configured';
}

export interface ReadinessResponse {
  status: 'ready' | 'not_ready';
  environment: 'development' | 'test' | 'production';
  uptimeSeconds: number;
  database: DatabaseStatus;
  redis?: RedisStatus;
  ai?: AiUsageSnapshot;
  integrations: IntegrationStatuses;
}

/* -------------------- AI Intelligence (Phase 6) -------------------- */

export type AiProvider = 'gemini' | 'groq';
export type AiTaskTier = 'light' | 'advanced';
export type AiCircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface AiProviderUsage {
  provider: AiProvider;
  configured: boolean;
  circuitState: AiCircuitState;
  rpm: number;
  rpd: number;
  tpm: number;
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  rateLimitHits: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  lastError: string | null;
}

export interface AiUsageSnapshot {
  providers: Record<AiProvider, AiProviderUsage>;
  totalFallbacks: number;
  commentaryQueueDepth: number;
}

export interface InningsAiSummary {
  id: string;
  matchId: string;
  cycle: number;
  /** 1..4 for Test matches, 1..2 for limited-overs matches */
  innings: 1 | 2 | 3 | 4;
  battingCode: string;
  bowlingCode: string;
  runs: number;
  wickets: number;
  overs: string;
  summary: string;
  highlights: [string, string, string];
  source: CommentarySource;
  isAiGenerated: boolean;
  model: string | null;
  generatedAt: string;
}

export interface InningsSummariesResponse {
  matchId: string;
  summaries: InningsAiSummary[];
}

/* -------------------- WebSocket Protocol (Phase 4) -------------------- */

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface WsConnectedMessage {
  type: 'connected';
  matchId: string;
  match: Match;
  latestSeq: number;
  authenticated: boolean;
  broadcastMode: 'redis_pubsub' | 'local_fallback';
  ts: string;
}

export interface WsReplayCompleteMessage {
  type: 'replay_complete';
  matchId: string;
  sinceSeq: number;
  replayedCount: number;
  latestSeq: number;
  ts: string;
}

export interface WsErrorMessage {
  type: 'error';
  code: string;
  message: string;
  matchId?: string;
  ts: string;
}

export interface WsPongMessage {
  type: 'pong';
  ts: string;
}

export interface WsChatMessage {
  type: 'chat';
  matchId: string;
  message: ChatMessage;
  ts: string;
}

export interface WsPredictionSettledMessage {
  type: 'prediction_settled';
  matchId: string;
  cycle: number;
  outcome: MatchOutcomeType;
  settledCount: number;
  ts: string;
}

export interface WsCommentaryMessage {
  type: 'commentary';
  matchId: string;
  seq: number;
  commentary: string;
  commentaryStatus: 'ready';
  commentarySource: CommentarySource;
  isAiGenerated: boolean;
  ts: string;
}

export interface WsInningsSummaryMessage {
  type: 'innings_summary';
  matchId: string;
  summary: InningsAiSummary;
  ts: string;
}

export interface WsMatchUpdateMessage {
  type: 'match_update';
  matchId: string;
  match: Match;
  sourceType: MatchSourceType;
  provider: CricketDataProviderName | null;
  ts: string;
}

export interface WsProviderHealthMessage {
  type: 'provider_health';
  overallSourceState: MatchSourceType;
  providers: Record<CricketDataProviderName, ProviderHealthSnapshot>;
  ts: string;
}

export type WsServerMessage =
  | WsConnectedMessage
  | BallEvent
  | WicketAlertEvent
  | WsCommentaryMessage
  | WsInningsSummaryMessage
  | WsMatchUpdateMessage
  | WsProviderHealthMessage
  | WsReplayCompleteMessage
  | WsChatMessage
  | WsPredictionSettledMessage
  | WsErrorMessage
  | WsPongMessage;

export interface WsPingMessage {
  type: 'ping';
}

export type WsClientMessage = WsPingMessage;

export interface MatchEventEnvelope {
  eventId: string;
  originInstanceId: string;
  matchId: string;
  seq: number;
  event: BallEvent;
  match?: Match;
  publishedAt: string;
}

export interface ChatEventEnvelope {
  eventId: string;
  originInstanceId: string;
  matchId: string;
  message: ChatMessage;
  publishedAt: string;
}

export interface CommentaryEventEnvelope {
  eventId: string;
  originInstanceId: string;
  matchId: string;
  seq: number;
  commentary: WsCommentaryMessage;
  publishedAt: string;
}

export interface ApiErrorResponse {
  error: string;
  code: string;
  details?: unknown;
}

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
}
