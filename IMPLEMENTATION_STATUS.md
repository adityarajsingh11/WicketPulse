# WicketPulse — Implementation Status

> Last updated: 2026-12-23
> Overall state: **Phase 2 Completed — Ready for Review (Waiting for Approval to Start Phase 3)**

## Locked Stack & Decisions
- Frontend: React 18, Vite 6, **TypeScript (strict)**, Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (`recharts` deferred until charts are needed)
- Backend: Node.js, Express 4, **TypeScript (strict, NodeNext ESM)**, `tsx` (dev), `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
- Shared Types: `shared/types/index.d.ts` (pure declaration module, zero runtime emission)
- Database: MongoDB Atlas (Mongoose 8, String `_id` for `"demo"`)
- Realtime: Native WebSocket (`ws`) at `/ws?matchId=<id>&since=<seq>` (Phase 4)
- Scaling / Cache: Redis (Pub/Sub, distributed lease lock, rate limits, cache — Phases 3–6)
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
| 2 | Authentication & Match Management | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (**22/22 passed** across 3 files), strict `tsc` typecheck (passed), full server & client build (passed), compiled `dist/server.js` runtime check | Live MongoDB Atlas connected during initial probe (`wicketpulse`), then returned intermittent IP-whitelist / TLS alert 80 on subsequent probe. `JWT_SECRET` in `server/.env` still needs a real random secret for local runtime auth |
| 3 | Cricket Engine & Live Simulator | NOT STARTED | NONE | Waiting for user approval |
| 4 | Real-time WebSocket System | NOT STARTED | NONE | Waiting for user approval |
| 5 | Predictions & Fan Community | NOT STARTED | NONE | Waiting for user approval |
| 6 | AI Intelligence Integration | NOT STARTED | NONE | Waiting for user approval |
| 7 | Premium UI, Testing & Deployment | NOT STARTED | NONE | Waiting for user approval |

## Phase 2 Checklist
### Completed & Verified
- [x] `User` Mongoose model (`users` collection, unique `{ email: 1 }`, `passwordHash` with `select: false`, `role: "fan" | "admin"`)
- [x] `Match` Mongoose model (`matches` collection, String `_id` supporting `"demo"`, distinct 2-team validation, toss, innings, `seq`, `version`, `{ status: 1 }` & `{ status: 1, startTime: -1 }` indexes)
- [x] `POST /api/auth/signup` (bcrypt 10 rounds, always assigns `role: "fan"`, strips client-supplied role, `409` duplicate email, returns `{ token, user }`)
- [x] `POST /api/auth/login` (bcrypt verify, `401` on invalid credentials, returns `{ token, user }`)
- [x] `GET /api/auth/me` (protected via `Authorization: Bearer <token>`)
- [x] Reusable typed JWT middleware (`requireAuth`, `requireRole`, `requireAdmin`) and `Express.Request.user` augmentation
- [x] Match management endpoints (`GET /api/matches`, `GET /api/matches/:id`, admin-only `POST`, `PATCH`, `DELETE`)
- [x] Trusted admin bootstrap script (`server/src/scripts/seedAdmin.ts` via `npm --prefix server run seed:admin`)
- [x] Enhanced centralized error handler for Mongoose `ValidationError` (`400`), `CastError` (`400`), and duplicate key `11000` (`409`)
- [x] Isolated Vitest + Supertest + `mongodb-memory-server` test suite: **3 test files, 22/22 passed** (`env.test.ts` 4, `health.test.ts` 6, `authAndMatches.test.ts` 12)
- [x] Frontend TypeScript integration: `AuthContext.tsx`, `ProtectedRoute.tsx`, `authService.ts`, `matchService.ts`, Bearer interceptor in `apiClient.ts`, `LoginPage.tsx`, `SignupPage.tsx`, `MatchesPage.tsx`, `AdminMatchesPage.tsx`, role-aware navbar in `MainLayout.tsx`
- [x] `GET /api/health` verified exact `200 { "status": "ok" }`
- [x] `npm run typecheck` passed (`server/tsconfig.test.json`, `client/tsconfig.json`, `client/tsconfig.node.json`)
- [x] `npm run build` passed (`server/dist` + `client/dist`)
- [x] Zero secret names leaked into `client/dist/assets/*.js`

### Pending / Known Issues
- [ ] **`JWT_SECRET` in `server/.env` is still a placeholder** (`integrations.jwt: "not_configured"`). Replace with a cryptographically random secret before testing signup/login against the running local server (auth endpoints honestly return `503 JWT_NOT_CONFIGURED` until set).
- [ ] **Intermittent MongoDB Atlas connectivity:** Initial probe connected to database `wicketpulse`, but subsequent probes returned Atlas IP-whitelist / OpenSSL `SSL alert number 80` (`503` on `/api/health/ready`). When disconnected, `GET /api/matches` hits Mongoose's 10s buffering timeout (`500`). Confirm your current public IP is allowlisted in Atlas **Network Access → IP Access List**.
- [ ] Optional `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` values must be supplied in `server/.env` before running `seed:admin`.
- [ ] Interactive visual browser verification of the new Login, Signup, Matches, and Admin pages has not been performed.
- [ ] Phases 3–7 functionality (intentionally not started).

## Mandatory Contract Checklist (Preserved)
- [x] `GET /api/health` -> exact `{ "status": "ok" }` (implemented & tested)
- [x] `POST /api/auth/signup` -> always creates `fan` (implemented & tested)
- [x] `POST /api/auth/login` (implemented & tested)
- [x] `GET /api/matches` (implemented & tested)
- [ ] `GET /api/matches/:id/balls?since=<seq>` -> exact `{ "balls": [...] }`, ascending `seq` (Phase 3)
- [ ] `POST /api/matches/:id/predictions` -> `{ innings, over, bucket }`, 1-based, `"0-5" | "6-10" | "11+"`, 1/fan/over, lock on over start, 10/3/0 scoring (Phase 5)
- [ ] `GET /api/matches/:id/leaderboard` (Phase 5)
- [ ] `POST /api/matches/:id/chat` -> exact `{ "text": "..." }`, 5/10s/user (`429`), AI moderation (`422` abusive, `503` fail-closed) (Phase 5/6)
- [ ] `POST /api/matches/:id/ask` -> verified stored MongoDB statistics, exact `{ "answer": "..." }` (Phase 6)
- [ ] `POST /api/matches/:id/simulate` -> admin only (Phase 3)
- [ ] WS `/ws?matchId=<id>&since=<seq>` -> `type: "ball"`, increasing int `seq`, race-free ordered replay before live (Phase 4)
