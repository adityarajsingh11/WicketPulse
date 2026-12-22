# WicketPulse — Implementation Status

> Last updated: 2026-12-23
> Overall state: **Phase 3 Completed — Ready for Review (Waiting for Approval to Start Phase 4)**

## Locked Stack & Decisions
- Frontend: React 18, Vite 6, **TypeScript (strict)**, Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (`recharts` deferred until charts are needed)
- Backend: Node.js, Express 4, **TypeScript (strict, NodeNext ESM)**, `tsx` (dev), `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
- Shared Types: `shared/types/index.d.ts` (pure declaration module, zero runtime emission)
- Database: MongoDB Atlas (Mongoose 8, String `_id` for `"demo"`, unique `(matchId, seq)` on `ball_events`)
- Realtime: Native WebSocket (`ws`) at `/ws?matchId=<id>&since=<seq>` (Phase 4)
- Scaling / Cache: Redis (Pub/Sub, distributed lease lock, rate limits, cache — Phases 4–6)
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
| 2 | Authentication & Match Management | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (22/22) | `JWT_SECRET` now configured in `server/.env`; MongoDB Atlas connected |
| 3 | Cricket Engine & Live Simulator | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (**34/34 passed** across 5 files), strict `tsc` typecheck (passed), full server & client build (passed), **live MongoDB Atlas simulator & restart-resume verified (`SEQS: [1,2,3] -> [1,2,3,4,5]`)** | Caught & fixed Mongoose subdocument spreading bug in `toEngineState` / `toPublicMatch` |
| 4 | Real-time WebSocket System | NOT STARTED | NONE | Waiting for user approval |
| 5 | Predictions & Fan Community | NOT STARTED | NONE | Waiting for user approval |
| 6 | AI Intelligence Integration | NOT STARTED | NONE | Waiting for user approval |
| 7 | Premium UI, Testing & Deployment | NOT STARTED | NONE | Waiting for user approval |

## Phase 3 Checklist
### Completed & Verified
- [x] Shared TypeScript interfaces extended (`ExtrasBreakdown`, `BatterScorecardEntry`, `BowlerScorecardEntry`, `FallOfWicket`, `SimulatorMetadata`, `SimulateResponse`)
- [x] `BallEvent` Mongoose model (`ball_events` collection) with **unique `{ matchId: 1, seq: 1 }`** and `{ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }` indexes
- [x] `Match` Mongoose model extended with scorecard/extras/FoW/crease fields and simulator lease lock fields (`ownerInstanceId`, `leaseUntil`, `lastTickAt`)
- [x] Pure TypeScript cricket scoring engine (`server/src/services/cricketEngine.ts`) — runs `0,1,2,3,4,6`, legal/illegal deliveries (`WIDE`, `NO_BALL`, `BYE`, `LEG_BYE`), wickets & dismissal types (`BOWLED`, `CAUGHT`, `LBW`, `RUN_OUT`, `STUMPED`, `HIT_WICKET`), strike rotation, over completion & bowler rotation, innings transition, result calculation (win by runs/wickets, tie), and continuous cycle rollover preserving `seq`
- [x] Weighted delivery generator (`ballGenerator.ts`) with injectable RNG for deterministic testing
- [x] Idempotent `"demo"` match bootstrap (`demoFixture.ts`, 5 overs/innings, never overwrites existing state)
- [x] Atomic delivery persistence (`liveMatchService.ts`) using optimistic concurrency on `version`, `seq` recovery check against `ball_events`, and unique `{ matchId, seq }` guard
- [x] Simulator manager (`simulatorService.ts`) with default 3000ms interval, in-process dedupe, `isTicking` guard, cross-instance MongoDB lease lock (12s TTL), graceful shutdown lease release, and restart-safe resume
- [x] `GET /api/matches/:id/balls?since=<seq>` returning exact `{ "balls": [...] }` sorted ascending
- [x] `POST /api/matches/:id/simulate` protected by `requireAuth` + `requireAdmin` (`step` / `start` / `pause` / `status`)
- [x] Frontend `MatchCentrePage.tsx` at `/matches/:id` with REST polling every 2.5s (`?since=<lastSeq>`), live score header, run rate/RRR, active batters/bowler, over strip, ball feed, full scorecard tabs, and admin-only simulator controls
- [x] Vitest + Supertest suite: **5 test files, 34/34 passed** (`env.test.ts` 4, `health.test.ts` 6, `authAndMatches.test.ts` 12, `cricketEngine.test.ts` 5, `simulatorAndBalls.test.ts` 7)
- [x] Live MongoDB Atlas verification: `GET /api/health` → `200 {"status":"ok"}`, `GET /api/health/ready` → `200 {"status":"ready", ...}`, `"demo"` simulator persisted `seq [1,2,3]` in Run 1, refused duplicate start while lease held in Run 2, and resumed cleanly at `seq [4,5]` (`8/0, 0.5 ov`) in Run 3
- [x] `npm run typecheck` and `npm run build` passed with zero errors

### Pending / Known Issues
- [ ] Optional `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` values must be supplied in `server/.env` to provision an admin account via `npm --prefix server run seed:admin`.
- [ ] Interactive visual browser testing of `/matches/demo` (Match Centre & Scorecard tabs) has not yet been performed.
- [ ] Hard-killing the server (without `SIGINT`/`SIGTERM`) leaves the simulator lease active for up to 12 seconds before a restarted instance takes over; graceful shutdown releases it immediately.
- [ ] Phases 4–7 functionality (WebSockets, Redis Pub/Sub, Predictions, Chat Moderation, AI Commentary & Ask the Match) intentionally not started.

## Mandatory Contract Checklist (Preserved)
- [x] `GET /api/health` -> exact `{ "status": "ok" }` (implemented & tested)
- [x] `POST /api/auth/signup` -> always creates `fan` (implemented & tested)
- [x] `POST /api/auth/login` (implemented & tested)
- [x] `GET /api/matches` (implemented & tested)
- [x] `GET /api/matches/:id/balls?since=<seq>` -> exact `{ "balls": [...] }`, ascending `seq` (implemented & tested)
- [x] `POST /api/matches/:id/simulate` -> admin only (implemented & tested)
- [ ] `POST /api/matches/:id/predictions` -> `{ innings, over, bucket }`, 1-based, `"0-5" | "6-10" | "11+"`, 1/fan/over, lock on over start, 10/3/0 scoring (Phase 5)
- [ ] `GET /api/matches/:id/leaderboard` (Phase 5)
- [ ] `POST /api/matches/:id/chat` -> exact `{ "text": "..." }`, 5/10s/user (`429`), AI moderation (`422` abusive, `503` fail-closed) (Phase 5/6)
- [ ] `POST /api/matches/:id/ask` -> verified stored MongoDB statistics, exact `{ "answer": "..." }` (Phase 6)
- [ ] WS `/ws?matchId=<id>&since=<seq>` -> `type: "ball"`, increasing int `seq`, race-free ordered replay before live (Phase 4)
