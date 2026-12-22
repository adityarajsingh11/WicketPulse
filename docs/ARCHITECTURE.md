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

## Planned Future Integrations (Not Implemented in Phase 1)

### WebSocket Replay & Subscribe (Phase 4)
- Native `ws` endpoint: `/ws?matchId=<id>&since=<seq>`.
- Every ball frame contains `type: "ball"` and a strictly increasing integer `seq` that never resets across demo cycles.
- Race-free reconnect handshake:
  1. Register socket in `REPLAYING` state with an in-memory live buffer.
  2. Confirm Redis Pub/Sub subscription for `wicketpulse:match:<matchId>:events`.
  3. Query MongoDB for `seq > since` sorted ascending and send all missed balls.
  4. Synchronously drain the live buffer (deduplicating `seq <= lastSentSeq` and fetching any rare gap from MongoDB).
  5. Transition socket to `LIVE`.

### Redis Scaling & Coordination (Phases 3–6)
- Pub/Sub fan-out across backend instances for `/ws` broadcasts.
- Distributed lease lock for the `"demo"` auto-simulator so only one instance ticks per match.
- Per-user sliding/fixed-window rate limiting (`5 messages / 10 seconds` on chat).
- Caching and RPM/RPD quota tracking for Gemini/Groq free tiers.

### AI Orchestrator (Phase 6)
- **Primary:** Google Gemini (`@google/genai`, free tier).
- **Backup:** Groq (free tier).
- **Ball Commentary:** Asynchronous and non-blocking; every ball triggers a commentary attempt after `type: "ball"` is committed and emitted. If both providers are unavailable, emit a deterministic fallback line marked `isAiGenerated: false` and `commentarySource: "fallback"`.
- **Chat Moderation:** Fail closed. If both Gemini and Groq are unavailable, reject unmoderated messages with HTTP `503` instead of broadcasting them.
- **Ask the Match:** Grounded strictly in verified stored MongoDB statistics, returning exact top-level `{ "answer": "..." }`.
