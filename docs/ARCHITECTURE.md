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

## Planned Future Integrations (Phases 5–6)

### AI Orchestrator (Phase 6)
- **Primary:** Google Gemini (`@google/genai`, free tier).
- **Backup:** Groq (free tier).
- **Ball Commentary:** Asynchronous and non-blocking; every ball triggers a commentary attempt after `type: "ball"` is committed and emitted. If both providers are unavailable, emit a deterministic fallback line marked `isAiGenerated: false` and `commentarySource: "fallback"`.
- **Chat Moderation:** Fail closed. If both Gemini and Groq are unavailable, reject unmoderated messages with HTTP `503` instead of broadcasting them.
- **Ask the Match:** Grounded strictly in verified stored MongoDB statistics, returning exact top-level `{ "answer": "..." }`.
