# WicketPulse — Implementation Status

> Last updated: 2026-12-23
> Overall state: **Phase 4 Implemented & Automated-Verified — Pending Manual Two-Browser Verification (Phase 5 Not Started)**

## Locked Stack & Decisions
- Frontend: React 18, Vite 6, **TypeScript (strict)**, Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (`recharts` deferred until charts are needed)
- Backend: Node.js, Express 4, **TypeScript (strict, NodeNext ESM)**, native `ws`, `ioredis` (Pub/Sub), `tsx` (dev), `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
- Shared Types: `shared/types/index.d.ts` (pure declaration module, zero runtime emission)
- Database: MongoDB Atlas (Mongoose 8, String `_id` for `"demo"`, unique `(matchId, seq)` on `ball_events`)
- Realtime: Native WebSocket (`ws`) at `/ws?matchId=<id>&since=<seq>` (Phase 4)
- Scaling / Cache: Redis Pub/Sub via `ioredis` (optional for local dev; single-instance `local_fallback` if unavailable)
- Primary AI: Google Gemini (free tier, `@google/genai` — Phase 6)
- Backup AI: Groq (free tier — Phase 6)
- Testing: Vitest + Supertest + `mongodb-memory-server` (isolated in-memory MongoDB for tests)
- Over Numbering: 1-based (`1..5` for demo)
- Demo Match: Match ID `"demo"`, 5 overs/innings, `>= 1` ball every 3s, continuous cycles (`seq` strictly increasing)
- Roles: Strictly `fan` and `admin` (public signup always creates `fan`)
- Chat Moderation: Fail closed (`503` when both Gemini & Groq unavailable; `422` abusive; `429` over 5 msgs / 10s / user)
- Commentary Provenance: Async 1-line commentary per ball; explicit `isAiGenerated` (`true` for Gemini/Groq, `false` for deterministic fallback) and `commentarySource` (`"gemini" | "groq" | "fallback"`)
- Ask the Match: Grounded strictly in verified stored MongoDB statistics; public response exactly `{ "answer": "..." }`
- Deployment Targets: Vercel (frontend), Render (backend)

## Phase Tracker
| Phase | Name | Status | Tests Run | Notes |
|---|---|---|---|---|
| 1 | Project Architecture & Foundation | **COMPLETED** | Vitest + Supertest (10/10), strict `tsc` typecheck, server & client build | Strict TypeScript ESM monorepo |
| 2 | Authentication & Match Management | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (22/22) | `JWT_SECRET` configured; MongoDB Atlas connected |
| 3 | Cricket Engine & Live Simulator | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (34/34), live Atlas restart-resume verified | Pure TS engine, monotonic `seq`, Mongo lease lock |
| 4 | Real-time WebSocket System + Redis Pub/Sub | **IMPLEMENTED (Pending Manual Browser Check)** | Vitest + Supertest + `mongodb-memory-server` (**41/41 passed** across 6 files), strict `tsc` typecheck (passed), full server & client build (passed), **live `/api/health/ready` confirmed Atlas `connected` + Redis `connected` (`mode: "redis_pubsub"`)** | Interactive two-browser Chrome verification remaining before marking `COMPLETED` |
| 5 | Predictions & Fan Community | NOT STARTED | NONE | Waiting for user approval |
| 6 | AI Intelligence Integration | NOT STARTED | NONE | Waiting for user approval |
| 7 | Premium UI, Testing & Deployment | NOT STARTED | NONE | Waiting for user approval |

## Phase 4 Checklist
### Completed & Verified
- [x] `ws`, `@types/ws`, and `ioredis` installed in `server/`
- [x] Shared strict TypeScript WebSocket & Pub/Sub protocol types in `shared/types/index.d.ts`
- [x] Redis Pub/Sub channel helpers & `PubSubTransport` interface (`server/src/config/redis.ts`)
- [x] Dedicated `RedisPubSubService` (`server/src/services/redisPubSub.ts`) with separate publisher & subscriber clients, auto-reconnect, channel resubscription, graceful disconnect, and zero credential logging
- [x] `MatchEventBus` (`server/src/services/matchEventBus.ts`) with Zod envelope validation, `(matchId, seq)` deduplication, per-match subscribe/unsubscribe lifecycle, and safe `local_fallback` when Redis is unavailable
- [x] Persist-before-broadcast wired into `liveMatchService.ts` (publishes strictly after MongoDB `BallEventModel.create(...)` succeeds)
- [x] Native `ws` server (`server/src/sockets/wsServer.ts`) at `/ws?matchId=<id>&since=<seq>[&token=<jwt>]` with origin check, optional JWT auth, connection limits, `16 KB` payload limit, `25s` ping/pong heartbeat, `256 KB` backpressure guard, stale `since` clamping, and race-free `REPLAYING -> buffer -> drain -> replay_complete -> LIVE` state machine
- [x] Frontend `wsClient.ts`, `useMatchWebSocket.ts`, and `MatchCentrePage.tsx` switched from 2.5s REST polling to live WebSocket streaming with exponential-backoff reconnect, sequence resume, dedupe, and Connected / Reconnecting / Disconnected + broadcast mode badges
- [x] `/api/health/ready` reports live Redis `connected`/`disconnected`/`not_configured` status (never alters exact `GET /api/health` `{ "status": "ok" }`)
- [x] `npm run typecheck`: **passed (`exit 0`)**
- [x] `npm run build`: **passed (`exit 0`)**
- [x] `npm test`: **6 test files passed (6), 41/41 tests passed** (`websocketAndRedis.test.ts`: 7/7)
- [x] Live startup probe confirmed MongoDB Atlas **`connected`** and Redis **`connected` (`mode: "redis_pubsub"`)**

### Pending Verification
- [ ] Manual interactive check: two different accounts in separate Chrome browsers viewing `/matches/demo` receive identical live ball updates without REST polling, recover missed balls on refresh/reconnect, and survive backend restart.
- [ ] Live multi-instance test across two separate running Node processes pointing at the same `REDIS_URL` (tested deterministically via in-memory broker in Vitest; real two-process Redis run left for manual check).
- [ ] Phases 5–7 functionality (intentionally not started).

## Mandatory Contract Checklist (Preserved)
- [x] `GET /api/health` -> exact `{ "status": "ok" }` (implemented & tested)
- [x] `POST /api/auth/signup` -> always creates `fan` (implemented & tested)
- [x] `POST /api/auth/login` (implemented & tested)
- [x] `GET /api/matches` (implemented & tested)
- [x] `GET /api/matches/:id/balls?since=<seq>` -> exact `{ "balls": [...] }`, ascending `seq` (implemented & tested)
- [x] `POST /api/matches/:id/simulate` -> admin only (implemented & tested)
- [x] WS `/ws?matchId=<id>&since=<seq>` -> `type: "ball"`, increasing int `seq`, race-free ordered replay before live (implemented & automated-tested)
- [ ] `POST /api/matches/:id/predictions` -> `{ innings, over, bucket }`, 1-based, `"0-5" | "6-10" | "11+"`, 1/fan/over, lock on over start, 10/3/0 scoring (Phase 5)
- [ ] `GET /api/matches/:id/leaderboard` (Phase 5)
- [ ] `POST /api/matches/:id/chat` -> exact `{ "text": "..." }`, 5/10s/user (`429`), AI moderation (`422` abusive, `503` fail-closed) (Phase 5/6)
- [ ] `POST /api/matches/:id/ask` -> verified stored MongoDB statistics, exact `{ "answer": "..." }` (Phase 6)
