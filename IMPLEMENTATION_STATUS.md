# WicketPulse — Implementation Status

> Last updated: 2026-12-24
> Overall state: **Phase 6 Implemented & Automated-Verified — Pending Manual Browser Check (Phase 7 Not Started)**

## Locked Stack & Decisions
- Frontend: React 18, Vite 6, **TypeScript (strict)**, Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (`recharts` deferred until charts are needed)
- Backend: Node.js, Express 4, **TypeScript (strict, NodeNext ESM)**, native `ws`, `ioredis` (Pub/Sub + cache), `@google/genai` (Gemini primary AI) + Groq backup AI (OpenAI-compatible REST), `tsx` (dev), `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
- Shared Types: `shared/types/index.d.ts` (pure declaration module, zero runtime emission)
- Database: MongoDB Atlas (Mongoose 8, String `_id` for `"demo"`)
- Realtime: Native WebSocket (`ws`) at `/ws?matchId=<id>&since=<seq>` (balls, commentary, innings summaries, live chat, prediction settlement)
- Scaling / Cache: Redis Pub/Sub & leaderboard/moderation cache via `ioredis` (optional; safe fallback to MongoDB + local WS when unavailable)
- Primary AI: Google Gemini (`gemini-2.5-flash-lite` light, `gemini-2.5-flash` advanced — configurable via env)
- Backup AI: Groq (`openai/gpt-oss-20b` light, `openai/gpt-oss-120b` advanced — configurable via env)
- Testing: Vitest + Supertest + `mongodb-memory-server` (isolated in-memory MongoDB for tests)
- Roles: Strictly `fan` and `admin` (public signup always creates `fan`)
- Deployment Targets: Vercel (frontend), Render (backend)

## Phase Tracker
| Phase | Name | Status | Tests Run | Notes |
|---|---|---|---|---|
| 1 | Project Architecture & Foundation | **COMPLETED** | Vitest + Supertest (10/10), strict `tsc` typecheck, server & client build | Strict TypeScript ESM monorepo |
| 2 | Authentication & Match Management | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (22/22) | `JWT_SECRET` configured; MongoDB Atlas connected |
| 3 | Cricket Engine & Live Simulator | **COMPLETED** | Vitest + Supertest + `mongodb-memory-server` (34/34), live Atlas restart-resume verified | Pure TS engine, monotonic `seq`, Mongo lease lock |
| 4 | Real-time WebSocket System + Redis Pub/Sub | **IMPLEMENTED (Pending Manual Browser Check)** | Vitest + Supertest + `mongodb-memory-server` (41/41), live Atlas + Redis `connected` | Manual two-browser Chrome check pending |
| 5 | Predictions & Fan Community | **IMPLEMENTED (Pending Manual Browser Check)** | Vitest + Supertest + `mongodb-memory-server` (46/46) | Role-based visibility & admin settlement verified |
| 6 | AI Intelligence Integration | **IMPLEMENTED (Pending Manual Browser Check)** | Vitest + Supertest + `mongodb-memory-server` (**51/51 passed** across 8 files, **0 unhandled errors**), strict `tsc` typecheck (`exit 0`), full server & client build | `GEMINI_API_KEY` and `GROQ_API_KEY` are currently empty in `server/.env`; live provider calls remain unverified until keys are added |
| 7 | Premium UI, Testing & Deployment | NOT STARTED | NONE | Waiting for user approval |

## Phase 6 Checklist
### Completed & Verified
- [x] `@google/genai` SDK installed in `server/` (Groq uses native `fetch` — zero extra paid deps)
- [x] Centralized configurable `AiService` (`server/src/services/ai/aiService.ts`) with Gemini primary (Flash-Lite light / Flash advanced), Groq backup (GPT-OSS 20B light / GPT-OSS 120B advanced), timeouts, retries, and fallback
- [x] `AiUsageTracker` (`usageTracker.ts`) tracking RPM, RPD, TPM, prompt/completion/total tokens, failures, rate-limit hits, and per-provider circuit breaker (`CLOSED` / `OPEN` / `HALF_OPEN`)
- [x] **M5 Hybrid AI Chat Moderation (`moderationService.ts`):** deterministic severe-abuse pre-filter (`422`), Redis/memory verdict caching, AI light-tier check (`422`), **fail-closed HTTP `503 MODERATION_UNAVAILABLE`** when both providers are unavailable
- [x] **M6-A Async Ball-by-Ball Commentary (`commentaryWorker.ts`):** fire-and-forget queue with concurrency control, `(matchId, seq)` deduplication, retry backoff, MongoDB persistence, WebSocket + Redis Pub/Sub `type: "commentary"` broadcast, and clearly labelled deterministic fallback (`isAiGenerated: false`, `commentarySource: "fallback"`)
- [x] **M6-B Ask the Match (`askMatchService.ts`):** `POST /api/matches/:id/ask` returning exact `{ "answer": "..." }`, grounded strictly in stored MongoDB match stats, hallucination prevention & refusal of unanswerable prompts, rate limit (10/60s), and deterministic grounded fallback
- [x] **G2 AI Innings Summary (`inningsSummaryService.ts` + `InningsSummaryDoc.ts`):** auto-generated asynchronously on innings completion, unique `{ matchId, cycle, innings }` index, **exact 3 highlights**, safe skip on empty data, `GET /api/matches/:id/summaries`, and WS `type: "innings_summary"` broadcast
- [x] Live AI usage telemetry surfaced in `/api/health/ready` (`ai` field; `GET /api/health` remains exact `{ "status": "ok" }`)
- [x] Frontend integration: live commentary + provenance badges in `MatchCentrePage.tsx`, `AskMatchPanel.tsx`, `InningsSummaryPanel.tsx`, WS handlers for `commentary` and `innings_summary`
- [x] `npm run typecheck`: **passed (`exit 0`)**
- [x] `npm run build`: **passed (`exit 0`)**
- [x] `npm test`: **8 test files passed (8), 51/51 tests passed, 0 unhandled errors**

### Pending Verification / Limitations
- [ ] Add valid `GEMINI_API_KEY` and/or `GROQ_API_KEY` to `server/.env` to verify live cloud AI responses (currently both keys are unset, so chat moderation intentionally fails closed with `503` while commentary/ask/summary use labelled deterministic fallbacks).
- [ ] Manual browser check of live commentary badges, Ask the Match tab, and Innings Summary tab on `/matches/demo`.
- [ ] Phase 7 (UI polish, end-to-end verification, and Vercel/Render deployment) intentionally not started.
