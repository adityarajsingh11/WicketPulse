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

export type MatchFormat = 'T5' | 'T20' | 'ODI' | 'CUSTOM';

export type MatchStatus = 'UPCOMING' | 'LIVE' | 'INNINGS_BREAK' | 'COMPLETED';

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
  number: 1 | 2;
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
  oversLimit: number;
  status: MatchStatus;
  venue?: string;
  startTime?: string | null;
  cycle: number;
  teams: [Team, Team];
  toss?: TossInfo | null;
  currentInnings: 1 | 2;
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
  oversLimit?: number;
  status?: MatchStatus;
  venue?: string;
  startTime?: string | null;
  teams: [Team, Team];
  toss?: TossInfo | null;
  currentInnings?: 1 | 2;
  innings?: InningsSummary[];
  resultText?: string | null;
}

export interface UpdateMatchInput {
  title?: string;
  format?: MatchFormat;
  oversLimit?: number;
  status?: MatchStatus;
  venue?: string;
  startTime?: string | null;
  teams?: [Team, Team];
  toss?: TossInfo | null;
  currentInnings?: 1 | 2;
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
  innings: 1 | 2;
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

/* -------------------- Predictions & Leaderboard -------------------- */

export type PredictionBucket = '0-5' | '6-10' | '11+';

export type PredictionOutcome = 'PENDING' | 'EXACT' | 'ADJACENT' | 'MISS';

export interface PredictionRequest {
  innings: 1 | 2;
  /** 1-based over number */
  over: number;
  bucket: PredictionBucket;
}

export interface Prediction {
  id: string;
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  userId: string;
  bucket: PredictionBucket;
  actualRuns?: number | null;
  actualBucket?: PredictionBucket | null;
  pointsAwarded?: 0 | 3 | 10 | null;
  outcome: PredictionOutcome;
  createdAt: string;
  settledAt?: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  exactCount: number;
  adjacentCount: number;
  totalPredictions: number;
}

/* -------------------- Chat & Ask the Match -------------------- */

/** Mandatory request body for POST /api/matches/:id/chat */
export interface ChatRequest {
  text: string;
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
  gemini: 'configured_pending_phase_6' | 'not_configured';
  groq: 'configured_pending_phase_6' | 'not_configured';
}

export interface ReadinessResponse {
  status: 'ready' | 'not_ready';
  environment: 'development' | 'test' | 'production';
  uptimeSeconds: number;
  database: DatabaseStatus;
  redis?: RedisStatus;
  integrations: IntegrationStatuses;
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

export type WsServerMessage =
  | WsConnectedMessage
  | BallEvent
  | WsReplayCompleteMessage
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
