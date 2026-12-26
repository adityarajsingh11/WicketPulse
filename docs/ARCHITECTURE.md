# Architecture — WicketPulse

> **Every Ball. Every Moment. Every Pulse.**
> Last verified against source code: 2026-12-26.
> Monorepo packages: `wicketpulse` (root), `wicketpulse-client` (`client/`), `wicketpulse-server` (`server/`).

WicketPulse is a strict TypeScript ESM monorepo combining a React + Vite SPA, an Express REST API + native `ws` WebSocket server, MongoDB Atlas persistence, optional Redis Pub/Sub & caching, dual-provider AI orchestration (Gemini primary / Groq backup), and a real-time Wicket Notification System with optional Web Push delivery.

---

## 🧭 Table of Contents

- [📊 Implementation Status Summary](#-1-implementation-status-summary)
- [🏗️ High-Level System Architecture](#️-2-high-level-system-architecture)
- [📁 Actual Project Directory Structure](#-3-actual-project-directory-structure)
- [💻 Frontend Architecture](#-4-frontend-architecture)
- [⚙️ Backend Architecture](#️-5-backend-architecture)
- [🗄️ Database Architecture & Relationships](#️-6-database-architecture--relationships)
- [🔌 REST API Surface](#-7-rest-api-surface)
- [🔄 WebSocket Protocol & Real-Time Event Flow](#-8-websocket-protocol--real-time-event-flow)
- [🏏 Cricket Engine & Live Match Simulator](#-9-cricket-engine--live-match-simulator)
- [🏆 Predictions, Leaderboards & Live Chat](#-10-predictions-leaderboards--live-chat)
- [🤖 AI Orchestration, Fallback & Moderation](#-11-ai-orchestration-fallback--moderation)
- [🔔 Wicket Notification System](#-12-wicket-notification-system)
- [⚡ Redis Caching & Pub/Sub](#-13-redis-caching--pubsub)
- [🔐 Authentication, Authorization & Security](#-14-authentication-authorization--security)
- [🛡️ Error Handling & Failure Recovery](#-15-error-handling--failure-recovery)
- [🚀 Deployment Architecture & Environment Configuration](#-16-deployment-architecture--environment-configuration)

---

## 📊 1. Implementation Status Summary

| Subsystem | Status | Notes |
|---|---|---|
| Monorepo, Shared Types & Config | **Implemented** | Strict TypeScript ESM (`@shared/types`), Zod env validation |
| Authentication & Match CRUD | **Implemented** | JWT (`fan` / `admin`), bcrypt, admin-only match & simulator routes |
| Cricket Engine & Demo Simulator | **Implemented** | Pure TS engine, 5-over continuous `"demo"` cycle, MongoDB lease lock |
| WebSocket & Redis Pub/Sub | **Implemented** | Race-free `since` replay, exponential backoff; Redis optional (`local_fallback`) |
| Predictions, Leaderboards & Chat | **Implemented** | Verified-only settlement, Redis-cached leaderboards, achievements, chat |
| AI Intelligence Layer | **Implemented** | Gemini primary / Groq backup, M5 moderation, M6-A commentary, M6-B Ask, G2 summary |
| UI Theme System & Diagnostics | **Implemented** | Dark / Light / System (`localStorage` + pre-paint script), `/status` telemetry |
| Wicket Notification System | **Implemented** | Animated popup, Web Audio chime, foreground alerts, SW + Web Push backend |
| Cloud Deployment | **Prepared (Not Deployed)** | `client/vercel.json` and `render.yaml` present; external provisioning pending |
| External Cricket API Feed | **Planned** | Not implemented; `buildWicketAlertEvent` & match schemas stay compatible |

---

## 🏗️ 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (client/ — Vercel)"]
        UI["React 18 + Vite 6 + Tailwind CSS"]
        Ctx["Theme / Notification / Auth Contexts"]
        Api["Axios Client (/api/*)"]
        WsC["Native WebSocket Client (/ws)"]
        SW["Service Worker (public/sw.js)"]
    end

    subgraph Server["Backend Server (server/ — Render)"]
        Express["Express 4 App (app.ts)"]
        WS["WicketPulseWsServer (ws)"]
        Sim["SimulatorManager (Mongo Lease)"]
        Engine["Cricket Engine (Pure TS)"]
        Bus["MatchEventBus (Dedupe + Fan-Out)"]
        AI["AiService + CommentaryWorker"]
        Push["PushNotificationService (web-push)"]
    end

    subgraph Data["Data & External Services"]
        Mongo[("MongoDB Atlas\n(Source of Truth)")]
        Redis[("Redis (Optional)\nPub/Sub + Cache")]
        Gemini["Google Gemini API\n(Primary AI)"]
        Groq["Groq API\n(Backup AI)"]
        PushSvc["Browser Push Services\n(VAPID)"]
    end

    UI --> Ctx
    UI --> Api
    UI --> WsC
    Api -->|"HTTPS REST"| Express
    WsC <-->|"WSS /ws?matchId&since"| WS
    SW <-- "Web Push" --- PushSvc

    Express --> Engine
    Express --> AI
    Express --> Push
    Sim --> Engine
    Engine -->|"Persist First"| Mongo
    Express --> Mongo
    WS -->|"Replay since seq"| Mongo
    Engine --> Bus
    Bus <-->|"Pub/Sub"| Redis
    Bus --> WS
    AI --> Gemini
    AI -.->|"Fallback"| Groq
    AI --> Mongo
    Push --> PushSvc
```

---

## 📁 3. Actual Project Directory Structure

```text
WicketPulse/
├── client/                              # React 18 + Vite 6 + TypeScript + Tailwind SPA
│   ├── public/
│   │   ├── favicon.svg
│   │   └── sw.js                        # Service Worker for background Web Push
│   ├── src/
│   │   ├── components/                  # Reusable panels, states, overlays, guards
│   │   │   ├── AskMatchPanel.tsx        # M6-B Ask the Match UI
│   │   │   ├── EmptyState.tsx
│   │   │   ├── ErrorState.tsx
│   │   │   ├── InningsSummaryPanel.tsx  # G2 3-highlight innings summary UI
│   │   │   ├── LoadingState.tsx
│   │   │   ├── MatchChatPanel.tsx       # Live moderated match chat UI
│   │   │   ├── MatchPredictionsPanel.tsx# Predictions & admin settlement UI
│   │   │   ├── NotificationSettingsBar.tsx # Sound mute + browser push controls
│   │   │   ├── ProtectedRoute.tsx       # Auth & role route guard
│   │   │   └── WicketAlertOverlay.tsx   # Full-screen animated WICKET! popup
│   │   ├── constants/appConfig.ts       # Branding, endpoint constants, roadmap
│   │   ├── context/
│   │   │   ├── AuthContext.tsx          # JWT token & user session state
│   │   │   ├── NotificationContext.tsx  # Sound, permission, SW push, dedupe
│   │   │   └── ThemeContext.tsx         # Dark / Light / System preference
│   │   ├── hooks/
│   │   │   ├── useApiHealth.ts          # /api/health polling hook
│   │   │   └── useMatchWebSocket.ts     # Reconnecting WS hook with seq resume
│   │   ├── layouts/MainLayout.tsx       # Sticky header, theme/alert bars, mobile drawer
│   │   ├── pages/                       # Route views (Home, Matches, MatchCentre,
│   │   │                                # Leaderboard, Profile, Login, Signup,
│   │   │                                # AdminMatches, SystemStatus, NotFound)
│   │   ├── services/                    # apiClient, auth, match, community,
│   │   │                                # ai, health, notification, wsClient
│   │   ├── utils/wicketSound.ts         # Local Web Audio API wicket chime
│   │   ├── App.tsx                      # Providers + React Router routes
│   │   ├── index.css                    # Theme CSS vars & light-mode contrast rules
│   │   └── main.tsx
│   ├── index.html                       # Includes pre-paint no-flash theme script
│   ├── tailwind.config.js               # darkMode: 'class', CSS var palette
│   ├── vercel.json                      # Vercel build + SPA rewrite config
│   └── vite.config.ts
├── server/                              # Node.js + Express 4 + strict TS (NodeNext ESM)
│   ├── src/
│   │   ├── config/                      # database.ts, env.ts (Zod), redis.ts (channels)
│   │   ├── constants/httpStatus.ts
│   │   ├── controllers/                 # ai, auth, community, health, match, notification
│   │   ├── middleware/                  # auth, errorHandler, notFound, validate
│   │   ├── models/                      # BallEvent, ChatMessage, InningsSummaryDoc,
│   │   │                                # Match, Prediction, PredictionSettlement,
│   │   │                                # PushSubscription, User, UserAchievement
│   │   ├── routes/                      # index, auth, health, match, notification
│   │   ├── scripts/seedAdmin.ts         # Trusted CLI admin creator/updater
│   │   ├── services/
│   │   │   ├── ai/                      # aiRuntime, aiService, askMatchService,
│   │   │   │                            # commentaryWorker, fallbackCommentary,
│   │   │   │                            # inningsSummaryService, moderationService,
│   │   │   │                            # usageTracker
│   │   │   ├── achievementService.ts
│   │   │   ├── authService.ts
│   │   │   ├── ballGenerator.ts
│   │   │   ├── chatService.ts
│   │   │   ├── cricketEngine.ts         # Pure TypeScript cricket scoring rules
│   │   │   ├── demoFixture.ts           # 5-over IND vs AUS "demo" match seeder
│   │   │   ├── leaderboardService.ts
│   │   │   ├── liveMatchService.ts      # Optimistic lock step & ball persistence
│   │   │   ├── matchEventBus.ts         # Pub/Sub + local rooms + dedupe caches
│   │   │   ├── matchService.ts
│   │   │   ├── predictionConfig.ts
│   │   │   ├── predictionService.ts
│   │   │   ├── pushService.ts           # VAPID Web Push delivery & stale pruning
│   │   │   ├── redisPubSub.ts           # ioredis dual-client Pub/Sub + cache adapter
│   │   │   ├── simulatorService.ts      # Interval loop + MongoDB lease lock
│   │   │   └── wicketNotificationService.ts
│   │   ├── sockets/                     # wsProtocol.ts, wsServer.ts
│   │   ├── types/express.d.ts
│   │   ├── utils/                       # AppError, asyncHandler, validation (Zod)
│   │   ├── app.ts                       # Pure Express factory (`createApp(env)`)
│   │   └── server.ts                    # Startup, bootstrap & graceful shutdown
│   ├── tests/                           # 9 Vitest suites (55 tests)
│   ├── .env.example
│   ├── tsconfig.json
│   └── tsconfig.test.json
├── shared/types/index.d.ts              # Pure TS declaration contracts (@shared/types)
├── docs/                                # ARCHITECTURE, API_DESIGN, DATABASE_DESIGN,
│                                        # DEVELOPMENT_GUIDE
├── render.yaml                          # Render backend deployment blueprint
├── package.json                         # Root orchestration scripts
├── README.md
└── IMPLEMENTATION_STATUS.md
```

---

## 💻 4. Frontend Architecture

### 🧩 Provider Hierarchy (`client/src/App.tsx`)
`ThemeProvider` → `NotificationProvider` → `AuthProvider` → `BrowserRouter` → `WicketAlertOverlay` + `Routes`.
Placing theme and notification providers above `AuthProvider` and `BrowserRouter` ensures theme switches and wicket alerts never reset auth sessions or route state.

### 🧭 Routing
| Route | Page | Access |
|---|---|---|
| `/` | `HomePage` | Public |
| `/matches` | `MatchesPage` | Public |
| `/matches/:id` | `MatchCentrePage` | Public read; auth for chat/ask/fan predictions; admin for simulate/settle |
| `/leaderboard` | `LeaderboardPage` | Public |
| `/status` | `SystemStatusPage` | Public (`/api/health`, `/api/health/ready`, AI telemetry) |
| `/login`, `/signup` | `LoginPage`, `SignupPage` | Public |
| `/profile` | `ProfilePage` | `ProtectedRoute` (authenticated) |
| `/admin/matches` | `AdminMatchesPage` | `ProtectedRoute` (`requiredRole="admin"`) |
| `*` | `NotFoundPage` | Public |

### 🎨 Theme System
- Supports `dark`, `light`, and `system` modes persisted in `localStorage` (`wicketpulse_theme`), defaulting to `dark`.
- A synchronous inline `<script>` in `client/index.html` applies `html.dark` and `style.colorScheme` before first paint to prevent FOUC (flash of unstyled/wrong theme).
- `tailwind.config.js` enables `darkMode: 'class'` and maps `pitch-*` / `pulse-*` colors to RGB CSS custom properties in `client/src/index.css` (`:root` for light, `.dark` for dark), allowing opacity utilities (`bg-pitch-950/90`) to work seamlessly in both modes.
- Light-mode contrast overrides under `html:not(.dark)` remap light zinc text tokens and bright status colors (`amber-300`, `sky-300`, `red-300`, `emerald-300`, `purple-300`) to WCAG-readable shades.

### 🔗 API & WebSocket Client Layers
- `client/src/services/apiClient.ts` centralizes Axios with `VITE_API_URL`, attaches `Authorization: Bearer <token>`, and normalizes HTTP/network errors to `NormalizedApiError`.
- `client/src/hooks/useMatchWebSocket.ts` connects to `/ws?matchId=<id>&since=<lastSeq>[&token=<jwt>]`, sends `ping` every `20s`, uses exponential backoff (`500ms` → `15s` + jitter) on disconnect, stops retrying on fatal error codes (`MATCH_NOT_FOUND`, `INVALID_PARAMS`, `INVALID_TOKEN`, `TOKEN_EXPIRED`), and cleans up cleanly on unmount or match change.

---

## ⚙️ 5. Backend Architecture

- **Pure App Factory (`server/src/app.ts`):** Exports `createApp(runtimeEnv)` so Supertest integration tests mount isolated app instances without binding fixed ports. Enables `trust proxy` (`1`) in production, disables `x-powered-by`, and attaches Helmet, strict `CLIENT_URL` CORS, JSON/urlencoded body limits, Morgan logging (muted in `NODE_ENV=test`), `/api` router, `notFoundHandler`, and centralized `createErrorHandler`.
- **Lifecycle Owner (`server/src/server.ts`):** Initializes MongoDB (`connectDatabase`), optional `RedisPubSubService`, `WicketPulseWsServer`, and `simulatorManager.bootstrapDemoSimulator` (when `DEMO_SIM_AUTOSTART=true` and MongoDB is connected). Handles `SIGINT` / `SIGTERM` gracefully with a `5s` forced-exit safety timer, stopping `commentaryWorker`, simulators, WebSocket server, Redis clients, and MongoDB.
- **Shared Contracts (`shared/types/index.d.ts`):** Pure TypeScript declaration module imported via `@shared/types` path alias in both `client/` and `server/`. Zero runtime emission; backend builds must run with the repository root present so `../shared/types/index.d.ts` resolves during `tsc`.
- **Environment Validation (`server/src/config/env.ts`):** Zod schema validates all environment variables at startup, verifies `CLIENT_URL` origin URLs and `mongodb://`/`mongodb+srv://` prefixes, and treats placeholder strings as unconfigured instead of faking connectivity.

---

## 🗄️ 6. Database Architecture & Relationships

MongoDB Atlas (via Mongoose 8) is the **permanent source of truth** for all domain data.

```mermaid
erDiagram
    USER ||--o{ PREDICTION : "submits"
    USER ||--o{ CHAT_MESSAGE : "posts"
    USER ||--o{ USER_ACHIEVEMENT : "earns"
    USER ||--o{ MATCH : "createdBy (optional)"
    USER ||--o{ PREDICTION_SETTLEMENT : "settledBy (optional)"
    MATCH ||--o{ BALL_EVENT : "records (matchId)"
    MATCH ||--o{ PREDICTION : "receives (matchId)"
    MATCH ||--o{ PREDICTION_SETTLEMENT : "settled per cycle"
    MATCH ||--o{ CHAT_MESSAGE : "room (matchId)"
    MATCH ||--o{ INNINGS_SUMMARY : "summarized per innings"
    MATCH ||--o{ PUSH_SUBSCRIPTION : "optional matchId filter"
```

| Model | Collection | Key Fields & Unique/Query Indexes |
|---|---|---|
| `UserModel` | `users` | `name`, `email` (lowercase), `passwordHash` (`select: false`), `role` (`fan` \| `admin`). Unique: `{ email: 1 }`. |
| `MatchModel` | `matches` | String `_id` (supports `"demo"`), `format`, `oversLimit`, `status`, `isDemo`, `cycle`, `teams[2]`, `innings[]`, `seq`, `version`, `simulator` lease subdoc. Indexes: `{ status: 1 }`, `{ status: 1, startTime: -1 }`. |
| `BallEventModel` | `ballevents` | `matchId`, `seq`, `cycle`, `innings`, `over` (1-based), `ballInOver`, `runsBat`, `runsExtra`, `extraType`, `wicket`, `score`, `commentary`, `commentaryStatus`, `commentarySource`, `isAiGenerated`. Unique: `{ matchId: 1, seq: 1 }`. Query: `{ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }`. |
| `PredictionModel` | `predictions` | `matchId`, `cycle`, `isDemo`, `userId`, `type`, `value`, `status`, `pointsAwarded`. Unique: `{ matchId: 1, userId: 1, type: 1, cycle: 1 }`. Query: `{ matchId, cycle, status }`, `{ userId, createdAt }`, `{ status, settledAt }`. |
| `PredictionSettlementModel` | `predictionsettlements` | `matchId`, `cycle`, `outcome`, `verified`, `source` (`official` \| `simulator`), counts, `totalPointsAwarded`. Unique: `{ matchId: 1, cycle: 1 }`. |
| `ChatMessageModel` | `chatmessages` | `matchId`, `userId`, `userName`, `role`, `text` (max 300), `clientMessageId`. Indexes: `{ matchId: 1, createdAt: -1 }`, partial unique `{ matchId: 1, userId: 1, clientMessageId: 1 }`. |
| `UserAchievementModel` | `userachievements` | `userId`, `code`, `title`, `description`, `awardedAt`. Unique: `{ userId: 1, code: 1 }`. |
| `InningsSummaryModel` | `inningssummaries` | `matchId`, `cycle`, `innings`, `summary`, `highlights` (validated length = **3**), `source`, `isAiGenerated`, `model`. Unique: `{ matchId: 1, cycle: 1, innings: 1 }`. |
| `PushSubscriptionModel` | `push_subscriptions` | `endpoint`, `keys.{p256dh, auth}`, optional `userId`, optional `matchId`. Unique: `{ endpoint: 1 }`. Indexes: `{ userId: 1 }`, `{ matchId: 1 }`. |

---

## 🔌 7. REST API Surface

All API endpoints are mounted directly under `/api` (no `/api/v1` prefix).

| Method & Path | Auth / Role | Purpose & Contract Notes |
|---|---|---|
| `GET /api/health` | Public | Liveness check — returns exact `{ "status": "ok" }` (`200`) |
| `GET /api/health/ready` | Public | Readiness: MongoDB state (`503` if disconnected), Redis status, AI usage snapshot |
| `POST /api/auth/signup` | Public | Always creates `fan` role; returns `{ token, user }` |
| `POST /api/auth/login` | Public | Verifies bcrypt password hash; returns `{ token, user }` |
| `GET /api/auth/me` | `requireAuth` | Returns current authenticated `{ user }` |
| `GET /api/matches` | Public | Lists matches with optional status filtering |
| `GET /api/matches/:id` | Public | Returns match details & live scorecards |
| `GET /api/matches/:id/balls?since=<seq>` | Public | Returns exact `{ "balls": [...] }` sorted ascending by `seq` |
| `POST /api/matches` | `requireAdmin` | Creates a new match |
| `PATCH /api/matches/:id` | `requireAdmin` | Updates match metadata |
| `DELETE /api/matches/:id` | `requireAdmin` | Deletes match |
| `POST /api/matches/:id/simulate` | `requireAdmin` | Simulator actions: `step`, `start`, `pause`, `status` |
| `GET /api/matches/:id/predictions` | `optionalAuth` | Prediction summaries, deadline lock state & user's picks |
| `POST /api/matches/:id/predictions` | `requireRole('fan')` | Submit/update prediction before deadline/start lock |
| `POST /api/matches/:id/predictions/settle` | `requireAdmin` | Settle verified outcome idempotently |
| `GET /api/matches/:id/leaderboard` | Public | Match-scoped leaderboard (`global` \| `weekly` scope) |
| `GET /api/leaderboard` | Public | Global / weekly leaderboard (Redis cached, TTL `60s`) |
| `GET /api/users/me/profile` | `requireAuth` | User stats, ranks, recent predictions & achievement badges |
| `GET /api/matches/:id/chat` | Public | Cursor-paginated chat history |
| `POST /api/matches/:id/chat` | `requireAuth` | Mandatory body `{ "text": "..." }` (optional `clientMessageId`); moderated (`422` / `503`) |
| `POST /api/matches/:id/ask` | `requireAuth` | Body `{ "question": "..." }` → exact `{ "answer": "..." }` |
| `GET /api/matches/:id/summaries` | Public | Persisted AI innings summaries (3 highlights each) |
| `GET /api/notifications/config` | Public | Returns `{ configured, publicKey }` (never exposes private VAPID key) |
| `POST /api/notifications/subscribe` | `optionalAuth` | Upserts browser Web Push subscription |
| `POST /api/notifications/unsubscribe` | `optionalAuth` | Removes Web Push subscription by `endpoint` |

---

## 🔄 8. WebSocket Protocol & Real-Time Event Flow

Endpoint: `/ws?matchId=<matchId>&since=<sequence>[&token=<jwt>]` (attached to the Express HTTP server).

- **Limits & Safety:** Origin allowlist checked against `CLIENT_URL`, optional JWT check, `16 KB` `maxPayload`, `256 KB` `bufferedAmount` backpressure disconnect, `25s` ping/pong heartbeat, `1000` max total / `500` max per-match connections.
- **Server → Client Messages:** `connected`, `ball`, `commentary`, `innings_summary`, `wicket`, `replay_complete`, `chat`, `prediction_settled`, `error`, `pong`.
- **Client → Server Messages:** `ping`.

### 🤝 Race-Free Replay-to-Live Handshake

```mermaid
sequenceDiagram
    participant C as Client (useMatchWebSocket)
    participant W as WicketPulseWsServer
    participant B as MatchEventBus / Redis
    participant M as MongoDB

    C->>W: Connect /ws?matchId=demo&since=42
    W->>W: State = REPLAYING, init liveBuffer[]
    W->>B: Subscribe (ball, chat, commentary, wicket, summary, settled)
    W->>M: Load match snapshot (clamp if since > match.seq)
    W-->>C: { type: "connected", match, latestSeq, broadcastMode }
    W->>M: Query ballevents where seq > 42 ORDER BY seq ASC
    M-->>W: Missed balls [43, 44]
    W-->>C: { type: "ball", seq: 43 }, { type: "ball", seq: 44 }
    Note over B,W: Any live ball arriving now is pushed to liveBuffer[]
    W->>W: Drain liveBuffer[] (dedupe seq <= lastSentSeq, gap-fill from MongoDB)
    W-->>C: { type: "replay_complete", sinceSeq: 42, replayedCount, latestSeq }
    W->>W: State = LIVE (old wicket events are never replayed)
```

---

## 🏏 9. Cricket Engine & Live Match Simulator

- **Pure Scoring Engine (`server/src/services/cricketEngine.ts`):** Handles runs (`0, 1, 2, 3, 4, 6`), legal and illegal deliveries (`WIDE`, `NO_BALL`, `BYE`, `LEG_BYE`), wickets (`BOWLED`, `CAUGHT`, `LBW`, `RUN_OUT`, `STUMPED`, `HIT_WICKET`), strike rotation, over completion (1-based overs), innings transitions, target/RRR calculations, and match results.
- **Atomic Persistence (`server/src/services/liveMatchService.ts`):**
  1. Reads `MatchModel` and checks `latestBall.seq` for crash-between-writes recovery.
  2. Applies delivery via `cricketEngine.applyDelivery`.
  3. Updates `MatchModel` atomically using optimistic locking (`{ _id, version }`, `$inc: { version: 1 }`).
  4. Persists `BallEventModel` guarded by unique `{ matchId, seq }` index.
  5. Only **after** MongoDB persistence succeeds: publishes `ball` via `matchEventBus`, emits `wicket` alert (if wicket fell), enqueues async AI commentary (outside `NODE_ENV=test`), and triggers async G2 innings summary on innings completion (outside `NODE_ENV=test`).
- **Continuous Demo Simulator (`server/src/services/simulatorService.ts`):**
  - Runs the `demo` match (5 overs/innings, default `3000ms` interval via `SIM_INTERVAL_MS`).
  - Uses a **MongoDB lease lock** on `Match.simulator` (`ownerInstanceId`, `leaseUntil`) to prevent duplicate simulator instances across restarts or replicas.
  - Cycles continuously (`cycle` increments) without ever resetting `seq`.

---

## 🏆 10. Predictions, Leaderboards & Live Chat

- **Predictions (`predictionService.ts`, `predictionConfig.ts`):**
  - Types: `MATCH_WINNER` (25 pts), `TOSS_WINNER` (10 pts), `FIRST_INNINGS_SCORE` (30 exact / 20 within ±5 / 10 within ±15).
  - Strictly restricted to `fan` role for submission (`POST /api/matches/:id/predictions`); editable only before `predictionDeadline` / `startTime`.
  - Real matches reject `source: "simulator"` settlement (`403`) and unverified outcomes (`400`).
  - Settlement is idempotent via unique `{ matchId, cycle }` in `PredictionSettlementModel`. `TIE`, `ABANDONED`, and `NO_RESULT` void all predictions (0 pts).
- **Leaderboards & Achievements (`leaderboardService.ts`, `achievementService.ts`):**
  - Global and weekly aggregations are computed from MongoDB and cached in Redis (TTL `60s`, invalidated on settlement).
  - Achievement badges (`FIRST_PREDICTION`, `FIRST_WIN`, `FIVE_WINS`, `CENTURION`, `SHARPSHOOTER`, `CHAT_STARTER`) use unique `{ userId, code }` constraints.
- **Live Chat (`chatService.ts`):**
  - Enforces **5 messages / 10 seconds per user** (`429 RATE_LIMITED`), duplicate suppression via `clientMessageId`, hybrid moderation (`422` rejected, `503` fail-closed if AI unavailable), and persist-before-broadcast to `matchEventBus`.

---

## 🤖 11. AI Orchestration, Fallback & Moderation

```mermaid
flowchart LR
    Req["AI Task\n(moderation / commentary / ask / summary)"]
    Svc["AiService (aiService.ts)"]
    CB{"Circuit Breaker\n& Quota Check"}
    Gem["Gemini Primary\nlight: gemini-3.5-flash-lite\nadv: gemini-3.6-flash"]
    Grq["Groq Backup\nlight: openai/gpt-oss-20b\nadv: openai/gpt-oss-120b"]
    Fail["Task Fallback\nModeration: 503 Fail-Closed\nCommentary: Deterministic (isAiGenerated: false)\nAsk/Summary: Verified-Stats Fallback"]

    Req --> Svc --> CB
    CB -->|"CLOSED / HALF_OPEN"| Gem
    Gem -->|"Error / 404 / 429 / Empty"| Grq
    CB -->|"OPEN"| Grq
    Grq -->|"Error / Empty"| Fail
```

- **Provider Compatibility (`aiService.ts`):**
  - Gemini 3.x uses `ThinkingLevel.MINIMAL` for `light`/`jsonMode` (and `ThinkingLevel.LOW` otherwise) with output token headroom (`256` light / `512` advanced) to avoid thinking-token JSON truncation. HTTP `404` fails over immediately without retrying.
  - Groq `openai/gpt-oss-*` models use `max_completion_tokens` (minimum `1024`) and `reasoning_effort: 'low'` so internal reasoning does not starve `message.content`. Empty outputs, malformed JSON, and missing `choices` are never counted as successes.
- **Telemetry & Circuit Breaker (`usageTracker.ts`):** Tracks sliding-window RPM, RPD, TPM, token totals, rate-limit hits, and per-provider circuit state (`CLOSED` → `OPEN` on `429` or 3 consecutive failures → `HALF_OPEN` after `60s` cooldown). `AiService.updateConfig()` automatically resets the changed provider's circuit breaker and refreshes the Gemini client.
- **M5 Hybrid Chat Moderation (`moderationService.ts`):** Deterministic severe-abuse pre-filter (`422`) → Redis/memory verdict cache → AI light-tier check (`422` when blocked). **Fails closed with HTTP `503 MODERATION_UNAVAILABLE`** if both providers are unavailable.
- **M6-A Async Commentary (`commentaryWorker.ts`):** Fire-and-forget queue with bounded concurrency (`AI_COMMENTARY_CONCURRENCY`), `(matchId, seq)` deduplication, retry backoff, MongoDB persistence, and `type: "commentary"` broadcast. Never blocks live scoring or `type: "ball"` delivery.
- **M6-B Ask the Match (`askMatchService.ts`):** Grounded strictly in verified MongoDB statistics (`MatchModel` + `BallEventModel`), rate-limited (`10` / `60s`), refuses off-topic/unsupported prompts, returns exact `{ "answer": "..." }`.
- **G2 Innings Summary (`inningsSummaryService.ts`):** Runs asynchronously on innings completion, enforces unique `{ matchId, cycle, innings }` and exactly 3 highlights, safely skips 0-ball innings, and pushes `type: "innings_summary"` over local WebSocket listeners.

---

## 🔔 12. Wicket Notification System

```mermaid
flowchart LR
    Ball["Persisted BallEvent\n(wicket != null)"] --> WNS["wicketNotificationService.ts\nbuildWicketAlertEvent()"]
    WNS --> Bus["MatchEventBus\n(:wickets channel, eventId dedupe)"]
    WNS --> Push["PushNotificationService\n(if VAPID configured)"]
    Bus --> WS["WebSocket LIVE clients\n(never replayed on reconnect)"]
    WS --> Ctx["NotificationContext\n(eventId dedupe)"]
    Ctx --> Popup["WicketAlertOverlay\n(6s auto-close + manual close)"]
    Ctx --> Audio["wicketSound.ts\n(Web Audio API, mute persisted)"]
    Ctx --> FG["Foreground Notification API\n(if permission granted)"]
    Push --> SW["Service Worker (sw.js)\nBackground Push"]
```

- **Unique Event ID:** `${matchId}:${cycle}:${seq}` prevents duplicate alerts across multiple server instances, Redis Pub/Sub, and client state.
- **Replay Safety:** `wsServer.ts` only forwards `type: "wicket"` when `connState.phase === 'LIVE'`, so reconnecting with `?since=0` replays missed balls without re-firing old wicket popups or sounds.
- **Web Push Security:** VAPID private key (`VAPID_PRIVATE_KEY`) stays strictly on the backend. `GET /api/notifications/config` returns only `{ configured, publicKey }`. Stale `404`/`410` subscriptions are deleted automatically.

---

## ⚡ 13. Redis Caching & Pub/Sub

Redis (`ioredis` via `server/src/services/redisPubSub.ts`) is **strictly optional**:
- **Pub/Sub Channels:**
  - `wicketpulse:match:<matchId>:events` — persisted ball events
  - `wicketpulse:match:<matchId>:chat` — persisted chat messages
  - `wicketpulse:match:<matchId>:commentary` — async AI/fallback commentary
  - `wicketpulse:match:<matchId>:wickets` — live wicket alert events
- **Caching:**
  - Leaderboards: `wicketpulse:leaderboard:global`, `wicketpulse:leaderboard:weekly` (TTL `60s`, invalidated on settlement).
  - Moderation verdicts: `wicketpulse:ai:mod:<sha256>` (TTL `3600s`, backed by bounded in-memory map).
- **Known Scope Limitation:** `publishInningsSummary` and `publishPredictionSettled` currently notify local in-process WebSocket listeners only (no dedicated Redis channel yet). When Redis is unset or unreachable, the server seamlessly operates in `local_fallback` mode (single-instance broadcasting; MongoDB remains the source of truth).

---

## 🔐 14. Authentication, Authorization & Security

- **Authentication:** `bcryptjs` password hashing (`select: false` on `passwordHash`) + signed JWT tokens (`JWT_SECRET`, `JWT_EXPIRES_IN`). Public signup always assigns role `fan`.
- **Admin Provisioning:** `server/src/scripts/seedAdmin.ts` is the only trusted mechanism to create/update `admin` accounts.
- **Middleware (`server/src/middleware/auth.ts`):** `requireAuth`, `optionalAuth`, `requireRole('fan')`, `requireAdmin` protect write endpoints and WebSocket optional auth.
- **HTTP & Input Hardening:** Helmet headers, `x-powered-by` disabled, `CLIENT_URL` CORS allowlist (HTTP + WS `verifyClient`), Zod validation for body/params/query, configurable `JSON_BODY_LIMIT`, `trust proxy` enabled in production, rate limiting on chat (`5/10s`) and Ask the Match (`10/60s`).
- **Secret Hygiene:** All private keys (`MONGODB_URI`, `JWT_SECRET`, `REDIS_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `VAPID_PRIVATE_KEY`) stay exclusively in backend environment variables; `client/` only reads public `VITE_*` variables.

---

## 🛡️ 15. Error Handling & Failure Recovery

- **Centralized Express Error Handler:** Operational errors use `AppError` with explicit HTTP status and code; unexpected errors hide stack traces and internal details in production.
- **Concurrency Recovery:** Optimistic locking (`version`) retries up to 3 times on `liveMatchService.stepMatchSimulation`; unique `{ matchId, seq }` prevents duplicate balls; MongoDB lease lock prevents duplicate demo simulators.
- **Graceful Degradation:**
  - MongoDB down → `/api/health` remains `200 { "status": "ok" }`; `/api/health/ready` honestly returns `503`.
  - Redis down → Automatic `local_fallback` broadcasting and MongoDB-direct leaderboard reads.
  - AI providers down → Chat moderation fails closed (`503`); commentary, Ask the Match, and innings summaries fall back deterministically (`isAiGenerated: false`).
  - Web Push unconfigured → `/api/notifications/config` reports `configured: false`; foreground/in-app alerts continue working normally.

---

## 🚀 16. Deployment Architecture & Environment Configuration

| Component | Target | Config File | Build / Start Command |
|---|---|---|---|
| Frontend SPA | Vercel | `client/vercel.json` | `npm run build` → `dist/` (SPA rewrites configured) |
| Backend API + WS | Render | `render.yaml` | Build: `npm install && npm --prefix server run build`<br>Start: `npm --prefix server run start`<br>Health Check: `/api/health` |

- **Backend Env (`server/.env`):** `PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, optional `REDIS_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL_LIGHT`, `GEMINI_MODEL_ADVANCED`, `GROQ_API_KEY`, `GROQ_MODEL_LIGHT`, `GROQ_MODEL_ADVANCED`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_COMMENTARY_CONCURRENCY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `JSON_BODY_LIMIT`, `SIM_INTERVAL_MS`, `DEMO_SIM_AUTOSTART`.
- **Frontend Env (`client/.env`):** `VITE_API_URL` (e.g., `https://<render-domain>/api`), `VITE_WS_URL` (e.g., `wss://<render-domain>/ws`).
- **Build Requirement:** Render must build from the repository root (`rootDir: .`) so `../shared/types/index.d.ts` is available to `server/tsconfig.json`.
