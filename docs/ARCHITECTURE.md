# Architecture — WicketPulse

## Overview

WicketPulse is structured as a modular monorepo with a clear separation between the React SPA (`client/`), the Express API + future WebSocket server (`server/`), and technical documentation (`docs/`).

```text
React + Vite (Vercel)
        │  HTTPS REST (/api/*) via Axios
        │  WSS (/ws?matchId=<id>&since=<seq>) [Phase 4]
        ▼
Express + Node.js HTTP Server (Render)
   ├── Routes & Controllers
   ├── Domain Services (Engine, Simulator, Predictions, Chat, AI) [Phases 2–6]
   ├── Native WebSocket Server (ws) [Phase 4]
   ├── Redis (Pub/Sub, Locks, Rate Limits, Cache) [Phases 3–6]
   ├── MongoDB Atlas (Mongoose)
   └── AI Orchestrator (Gemini Primary -> Groq Fallback) [Phase 6]
```

## Phase 1 Foundation

### Frontend (`client/`)
- **Entry & Routing:** `main.tsx` mounts `App.tsx` with `react-router-dom` (`MainLayout`, `HomePage`, `SystemStatusPage`, `NotFoundPage`).
- **API Client:** `src/services/apiClient.ts` centralizes Axios configuration using `VITE_API_URL` and normalizes network/HTTP errors using shared `@shared/types` interfaces.
- **UI Foundation:** Dark-first sports-tech theme with lime/emerald accents, reusable `LoadingState`, `ErrorState`, and `EmptyState` components, and minimal Framer Motion entrance transitions.

### Backend (`server/`)
- **Separation of Concerns:** `app.ts` exports a pure Express app factory (`createApp(env)`) for testability with Supertest; `server.ts` owns HTTP server startup, MongoDB connection initialization, and graceful shutdown (`SIGINT`/`SIGTERM`). Compiled to `dist/` via `tsc` (`NodeNext` ESM) and run in dev via `tsx watch src/server.ts`.
- **Environment Validation:** `src/config/env.ts` validates variables with Zod, validates `CLIENT_URL` origins, verifies MongoDB URI scheme, and treats placeholder values as unconfigured instead of silently faking connectivity.
- **Security & Observability:** Helmet security headers, strict `CLIENT_URL` CORS allowlist, configurable JSON body limit (`JSON_BODY_LIMIT`), `x-powered-by` disabled, Morgan request logging (muted during `NODE_ENV=test`), 404 handler, and centralized error handler that hides stack traces and internal messages in production.
- **MongoDB Connection:** `src/config/database.ts` exposes `connectDatabase`, `disconnectDatabase`, and `getDatabaseStatus`. `/api/health/ready` honestly reports `503` / `not_ready` whenever `mongoose.connection.readyState !== 1`.

### Shared Types (`shared/types/index.d.ts`)
- Pure TypeScript declaration module shared via `@shared/types` path alias in both `client/` and `server/`. Zero runtime emission, so `server/dist` and `client/dist` have no runtime dependency on `shared/`.
- Defines reusable contracts for `User`, `UserRole` (`"fan" | "admin"`), `Match`, `Team`, `BallEvent`, `Prediction`, `LeaderboardEntry`, `ChatRequest`, `AskResponse`, `HealthResponse`, `ReadinessResponse`, and `ApiErrorResponse`.
- *Deployment note for Render:* Build from the repository root (`cd server && npm run build`) so `../shared/types/index.d.ts` is visible at compile time.

## Implemented Real-Time Layer (Phase 4)

### WebSocket Replay & Subscribe (`server/src/sockets/wsServer.ts`)
- Native `ws` endpoint: `/ws?matchId=<id>&since=<seq>[&token=<jwt>]` attached to the Express HTTP server.
- Origin validation against `CLIENT_URL`, optional JWT verification, `16 KB` `maxPayload`, connection limits (`1000` total / `500` per match), `25s` ping/pong heartbeat, and `256 KB` `bufferedAmount` backpressure guard.
- Every ball frame contains `type: "ball"` and a strictly increasing integer `seq` that never resets across demo cycles.
- Race-free reconnect handshake:
  1. Register socket in `REPLAYING` state with an in-memory `liveBuffer` and clamp stale `since > match.seq`.
  2. Subscribe to `matchEventBus` (and Redis channel `wicketpulse:match:<matchId>:events`) **before** querying MongoDB.
  3. Send `connected` confirmation with the current match snapshot and `broadcastMode`.
  4. Query MongoDB for `seq > lastSentSeq` sorted ascending and send all missed balls.
  5. Synchronously drain `liveBuffer` (deduplicating `seq <= lastSentSeq` and gap-filling from MongoDB if `seq > lastSentSeq + 1`).
  6. Send `replay_complete` and transition socket to `LIVE`.

### Redis Pub/Sub Fan-Out (`server/src/services/redisPubSub.ts`, `matchEventBus.ts`)
- Uses dedicated `ioredis` publisher and subscriber clients reading `REDIS_URL`.
- Match-specific channels: `wicketpulse:match:<matchId>:events`.
- **Persist-before-broadcast:** `liveMatchService.ts` calls `matchEventBus.publishBallEvent(...)` only **after** MongoDB `BallEventModel.create(...)` succeeds.
- Redis Pub/Sub is strictly transient fan-out (never persistent storage); MongoDB remains the permanent source of truth for replay and recovery.
- Deduplicates delivered events by `(matchId, seq)` with a bounded per-match ring/set.
- **Optional fallback & limitation:** If `REDIS_URL` is unset or Redis is unreachable, Express, the demo simulator, REST APIs, and local WebSocket broadcasting continue in `local_fallback` mode (single-instance only; cross-instance fan-out resumes automatically when Redis reconnects).

### Frontend Streaming (`client/src/services/wsClient.ts`, `useMatchWebSocket.ts`)
- `MatchCentrePage.tsx` uses REST only for initial loading, manual sync, and boundary scorecard refreshes; live ball updates arrive over native WebSocket with exponential-backoff reconnection (`500ms` → `15s` + jitter) and `since=<lastSeq>` recovery.

## Implemented Predictions & Fan Community Layer (Phase 5)

### Predictions & Verified Settlement (`predictionService.ts`, `predictionConfig.ts`)
- Supports `MATCH_WINNER` (25 pts), `TOSS_WINNER` (10 pts), and `FIRST_INNINGS_SCORE` (30 exact / 20 within ±5 / 10 within ±15).
- One prediction per `(matchId, userId, type, cycle)` (unique compound index); editable only while unlocked before `predictionDeadline` / `startTime`.
- **Demo vs real safety:** Real matches reject `source: "simulator"` settlement with `403 SIMULATED_RESULT_FORBIDDEN`; unverified results are rejected with `400 RESULT_NOT_VERIFIED`.
- **Idempotent settlement:** `prediction_settlements` enforces unique `(matchId, cycle)` before awarding points. `TIE`, `ABANDONED`, and `NO_RESULT` safely settle predictions as `VOID` (0 points).

### Leaderboards, Redis Caching & Achievements (`leaderboardService.ts`, `achievementService.ts`)
- Global and weekly leaderboards aggregate settled predictions from MongoDB (permanent source of truth).
- Cached in Redis (`wicketpulse:leaderboard:global`, `wicketpulse:leaderboard:weekly`, TTL `60s`) with automatic invalidation on settlement and graceful fallback to MongoDB when Redis is unavailable.
- Achievement badges (`FIRST_PREDICTION`, `FIRST_WIN`, `FIVE_WINS`, `CENTURION`, `SHARPSHOOTER`, `CHAT_STARTER`) use unique `(userId, code)` upsert for zero duplicate awards.

### Live Fan Chat (`chatService.ts`, `matchEventBus.ts`, `wsServer.ts`)
- Match-specific chat persisted in `chat_messages` **before** publishing to Redis Pub/Sub channel `wicketpulse:match:<matchId>:chat` and local WebSocket rooms.
- Enforces **5 messages / 10 seconds per user** (`429 RATE_LIMITED`), basic deterministic moderation (`422 MODERATION_REJECTED`; full AI moderation deferred to Phase 6), duplicate suppression via `clientMessageId` and rapid-repeat window, and cursor-paginated history.

## Implemented AI Intelligence Layer (Phase 6)

### Centralized AI Orchestrator (`server/src/services/ai/`)
- **`aiService.ts`:** Single configurable service using `@google/genai` (Gemini primary: `gemini-3.5-flash-lite` for light tasks, `gemini-3.6-flash` for advanced tasks) and Groq backup (native `fetch` to OpenAI-compatible API with `openai/gpt-oss-20b` / `openai/gpt-oss-120b`).
- **`usageTracker.ts`:** Sliding-window RPM, RPD, TPM, prompt/completion/total token tracking, rate-limit hit counters, and per-provider circuit breaker (`CLOSED` -> `OPEN` on 429 or 3 consecutive failures -> `HALF_OPEN` after 60s cooldown).
- **M5 Hybrid Chat Moderation (`moderationService.ts`):** Fast deterministic pre-filter (`422`) -> Redis/memory cached verdict -> AI light-tier classification (`422` when abusive). **Fails closed with HTTP `503 MODERATION_UNAVAILABLE`** when both Gemini and Groq are unavailable.
- **M6-A Async Ball Commentary (`commentaryWorker.ts`):** Fire-and-forget background queue with bounded concurrency (`AI_COMMENTARY_CONCURRENCY`), `(matchId, seq)` deduplication, retry backoff, and deterministic fallback clearly marked `isAiGenerated: false`, `commentarySource: "fallback"`. Never blocks live scoring, MongoDB commit, or WebSocket `type: "ball"` delivery. Updates MongoDB and broadcasts `type: "commentary"` over Redis Pub/Sub + WebSocket.
- **M6-B Ask the Match (`askMatchService.ts`):** Fetches verified statistics from MongoDB (`MatchModel` + `BallEventModel`), enforces strict anti-hallucination prompting, refuses unanswerable questions, and returns exact `{ "answer": "..." }`. Uses deterministic verified-stats fallback if both providers are unavailable.
- **G2 AI Innings Summary (`inningsSummaryService.ts`):** Automatically runs asynchronously on innings completion, persists to `innings_summaries` with unique `{ matchId, cycle, innings }`, enforces **exactly 3 highlights**, safely skips when no ball data exists, and broadcasts `type: "innings_summary"` over WebSocket.

### AI Orchestrator (Phase 6)
- **Primary:** Google Gemini (`@google/genai`, free tier).
- **Backup:** Groq (free tier).
- **Ball Commentary:** Asynchronous and non-blocking; every ball triggers a commentary attempt after `type: "ball"` is committed and emitted. If both providers are unavailable, emit a deterministic fallback line marked `isAiGenerated: false` and `commentarySource: "fallback"`.
- **Chat Moderation:** Fail closed. If both Gemini and Groq are unavailable, reject unmoderated messages with HTTP `503` instead of broadcasting them.
- **Ask the Match:** Grounded strictly in verified stored MongoDB statistics, returning exact top-level `{ "answer": "..." }`.
