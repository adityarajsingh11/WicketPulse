# WicketPulse

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=111827)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)

> **Every Ball. Every Moment. Every Pulse.**

WicketPulse is a full-stack cricket match centre featuring a persisted cricket engine, live WebSocket ball delivery, match predictions, fan chat, leaderboards, Gemini/Groq AI features, and optional wicket notifications.

---

## 1. Project Overview

WicketPulse is a modular monorepo containing:

- a React single-page application in `client/`;
- an Express and TypeScript API/WebSocket server in `server/`;
- shared TypeScript domain and API contracts in `shared/types/index.d.ts`;
- project and API documentation in `docs/`;
- backend integration and unit tests in `server/tests/`.

The demo is more than a mock UI: the backend persists matches and ball events in MongoDB, applies cricket scoring transitions, maintains a monotonic sequence number, streams updates through native WebSockets, and can run a continuous simulator for the `demo` match. Redis, AI providers, and Web Push are optional integrations with explicit fallback behavior.

## 2. Key Features

### Implemented

- User signup and login with JWT bearer authentication.
- Public match browsing and match detail views.
- Admin-only match CRUD and simulator controls.
- Persisted ball-by-ball cricket engine with innings, scorecards, extras, wickets, strike/over rotation, and match/innings completion.
- Continuous demo match simulator with MongoDB-backed lease coordination.
- Native WebSocket replay for missed ball sequences.
- Optional Redis Pub/Sub fan-out with single-instance local fallback.
- Match winner, toss winner, and first-innings score predictions.
- Verified prediction settlement, void handling, points, achievements, and leaderboards.
- Match-specific chat with pagination, duplicate suppression, rate limiting, and moderation.
- Gemini/Groq AI commentary, Ask the Match, innings summaries, and moderation attempts.
- Foreground wicket overlays, audio controls, browser notifications, and optional Web Push.
- Responsive dark, light, and system themes.
- Health, infrastructure readiness, Redis/AI diagnostics, and AI usage telemetry.

### Partially Implemented or Manual Verification Pending

- Browser theme and end-to-end match UI verification.
- Cross-browser Web Push delivery and notification permissions.
- Multi-instance Redis behavior is implemented but requires external Redis verification.
- AI moderation uses a deterministic/AI/fallback path; its source implementation does not currently enforce the documented 503 fail-closed behavior.
- Cloud deployment templates exist, but public cloud deployment is not confirmed from this repository alone.

## 3. Screenshots

No screenshots are currently stored in the repository.

<!-- Replace these placeholders with repository screenshots or GIFs. -->

| Area | Preview |
|---|---|
| Match Centre | `SCREENSHOT_PLACEHOLDER_MATCH_CENTRE` |
| Predictions and Chat | `SCREENSHOT_PLACEHOLDER_COMMUNITY` |
| Leaderboard | `SCREENSHOT_PLACEHOLDER_LEADERBOARD` |
| System Status | `SCREENSHOT_PLACEHOLDER_STATUS` |

## 4. Technology Stack

### Frontend

| Technology | Actual use |
|---|---|
| React 18 | Component-based SPA |
| Vite 6 | Development server and production bundling |
| TypeScript 7.1 toolchain | Strict frontend and build configuration |
| Tailwind CSS 3 | Utility-first styling and dark mode |
| React Router DOM 6 | Client routes and protected/admin routes |
| Framer Motion | Page, card, drawer, and wicket animations |
| Lucide React | Interface icon set |
| Axios | REST API client, bearer-token integration, and normalized errors |
| Web APIs | Native `WebSocket`, Web Audio, Notification, and Service Worker APIs |

### Backend

| Technology | Actual use |
|---|---|
| Node.js 20+ | JavaScript runtime |
| Express 4 | REST routing and middleware |
| TypeScript 7.1 toolchain | Strict server code and ESM build |
| `tsx` | Watch-mode development and CLI scripts |
| Zod | Environment and request validation |
| Helmet | Security headers |
| CORS | Exact frontend-origin allowlisting |
| Morgan | HTTP request logging |
| `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT issuance and verification |
| `ws` | Native WebSocket server |
| `web-push` | VAPID Web Push delivery |
| `ioredis` | Redis Pub/Sub and cache operations |

### Database

| Technology | Actual use |
|---|---|
| MongoDB | Persistent application data |
| Mongoose 8 | Schemas, validation, indexes, queries, and ObjectId handling |
| MongoDB Memory Server | Isolated test database |

### Real-Time Communication

| Technology | Actual use |
|---|---|
| Native `ws` | `/ws` match rooms, replay, heartbeat, and broadcast |
| Redis Pub/Sub | Optional cross-instance event fan-out |
| Local in-process event bus | Single-instance WebSocket fallback |

### AI and External APIs

| Technology | Actual use |
|---|---|
| Google Gemini through `@google/genai` | Primary provider for light/advanced AI tasks |
| Groq OpenAI-compatible API | Backup provider and GPT-OSS models |
| Native `fetch` | Groq REST calls |

No cricket data API is present in the source. Match data is generated locally or entered through match APIs.

### Authentication and Security

- JWT bearer tokens
- `bcryptjs`
- Zod body/query/parameter validation
- Helmet
- Production trust-proxy configuration
- CORS origin allowlisting
- Centralized structured errors
- Admin route middleware
- Chat and Ask-the-Match in-memory rate limits

### Caching and Infrastructure

| Technology | Actual use |
|---|---|
| Redis/ioredis | Optional match Pub/Sub, leaderboard cache, and moderation verdict cache |
| MongoDB | Source of truth for matches, balls, chat, predictions, AI summaries, and subscriptions |
| MongoDB-backed simulator lease | Prevents duplicate simulator loops across backend instances |

### Testing and Development Tools

| Technology | Actual use |
|---|---|
| Vitest | Backend unit and integration tests |
| Supertest | Express endpoint testing |
| `mongodb-memory-server` | Ephemeral MongoDB test database |
| TypeScript `tsc` | Server, test, and client type checking |
| `concurrently` | Runs frontend and backend together |

### Deployment and Hosting

| Technology | Actual use |
|---|---|
| Vercel | Configured frontend hosting target |
| Render | Configured backend hosting target |
| `render.yaml` | Render service/build/start/health configuration |
| `client/vercel.json` | Vercel build and SPA rewrite configuration |

## 5. System Architecture

```text
Browser / PWA-like SPA
├── REST: Axios -> /api/*
├── Realtime: native WebSocket -> /ws?matchId=<id>&since=<seq>
└── Optional notifications: Notification API + Service Worker + Web Push

Express / Node.js server
├── Routes -> controllers
├── Middleware: auth, Zod validation, Helmet, CORS, errors
├── Domain services:
│   ├── cricket engine and simulator
│   ├── match event bus
│   ├── predictions and leaderboards
│   ├── chat and achievements
│   ├── AI orchestration/moderation
│   └── wicket notification/push
├── Native WebSocket server
├── MongoDB through Mongoose
└── Optional Redis Pub/Sub/cache
```

MongoDB is the durable source of truth. Redis is transient fan-out/cache infrastructure. If Redis is unavailable, local in-process broadcasting continues, but only one backend instance should serve live WebSockets.

## 6. Project Directory Structure

```text
WicketPulse/
├── client/
│   ├── public/                 # favicon and service worker
│   └── src/
│       ├── components/         # UI panels, routes, states, and overlays
│       ├── context/            # auth, notification, and theme state
│       ├── hooks/              # health and WebSocket hooks
│       ├── layouts/            # responsive application shell
│       ├── pages/              # routed screens
│       ├── services/           # Axios, REST, AI, and WebSocket clients
│       └── utils/              # browser audio helper
├── server/
│   ├── src/
│   │   ├── config/             # environment, MongoDB, Redis
│   │   ├── controllers/        # HTTP response handling
│   │   ├── middleware/         # auth, validation, and errors
│   │   ├── models/             # Mongoose models
│   │   ├── routes/             # API route declarations
│   │   ├── services/           # engine, live match, predictions, AI, push
│   │   ├── sockets/            # native WebSocket protocol/server
│   │   └── utils/              # application errors and validation helpers
│   └── tests/                  # Vitest/Supertest suites
├── shared/types/               # shared TypeScript declarations
├── docs/                       # architecture, API, database, and development docs
├── package.json                # monorepo scripts
├── render.yaml                 # Render backend deployment
└── IMPLEMENTATION_STATUS.md    # implementation phase tracking
```

## 7. Frontend Architecture

The SPA uses React Router routes in `client/src/App.tsx`:

- `/` overview
- `/matches` match list
- `/matches/:id` match centre
- `/leaderboard` leaderboard
- `/profile` authenticated profile
- `/login` login
- `/signup` signup
- `/admin/matches` admin-only match management
- `/status` infrastructure diagnostics
- `/development` development journey

Frontend state is split among `AuthContext`, `NotificationContext`, and `ThemeContext`. API access is centralized in Axios services, while `useMatchWebSocket` handles sequence-aware reconnection and callback updates.

Key match-centre panels include ball history, scorecards, innings summaries, predictions, chat, Ask the Match, and wicket alerts.

## 8. Backend Architecture

`server/src/app.ts` creates a testable Express application. `server/src/server.ts` owns the HTTP server, database startup, Redis setup, WebSocket attachment, demo simulator startup, and graceful shutdown.

The backend follows route -> middleware/controller/service/model separation:

- controllers return JSON and orchestrate HTTP requests;
- services own engine, prediction, chat, leaderboard, AI, Redis, and notification behavior;
- Mongoose models provide persistence and indexes;
- centralized middleware validates input and produces structured API errors.

## 9. Database Design

Implemented Mongoose collections include:

| Collection | Purpose |
|---|---|
| `users` | Name, unique normalized email, bcrypt password hash, fan/admin role |
| `matches` | Match metadata, teams, innings, status, sequence, cycle, and simulator lease |
| `ball_events` | Persisted deliveries, scores, wickets, extras, commentary, and sequence |
| `predictions` | User match/toss/first-innings predictions by match cycle |
| `prediction_settlements` | Idempotent verified match settlement records |
| `chat_messages` | Match chat history and optional client message identifiers |
| `user_achievements` | Idempotent fan achievement awards |
| `push_subscriptions` | Browser push endpoints and optional match/user association |
| `innings_summaries` | Persisted AI or deterministic innings summary records |

Match documents use string `_id` values (including `"demo"`), while users and most other records use MongoDB ObjectIds. Ball sequences are unique per match and never reset for demo cycles. Unique compound indexes protect prediction and settlement invariants.

## 10. API Overview

All mandatory endpoints are below `/api`.

### Health

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/health` | Public; exact body `{ "status": "ok" }` |
| `GET` | `/api/health/ready` | Public; MongoDB/Redis/Gemini/Groq/AI status |

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/api/auth/signup` | Public; creates `fan` role only |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Bearer JWT |

### Matches and Simulator

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/matches` | Public |
| `GET` | `/api/matches/:id` | Public |
| `POST` | `/api/matches` | Admin |
| `PATCH` | `/api/matches/:id` | Admin |
| `DELETE` | `/api/matches/:id` | Admin |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public |
| `POST` | `/api/matches/:id/simulate` | Admin |

### Predictions and Community

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/matches/:id/predictions` | Public; optional user identity |
| `POST` | `/api/matches/:id/predictions` | Authenticated fan |
| `POST` | `/api/matches/:id/predictions/settle` | Admin |
| `GET` | `/api/matches/:id/leaderboard` | Public |
| `GET` | `/api/leaderboard?scope=global\|weekly&limit=50` | Public |
| `GET` | `/api/users/me/profile` | Bearer JWT |
| `GET` | `/api/matches/:id/chat?limit=30&before=<iso>` | Public |
| `POST` | `/api/matches/:id/chat` | Bearer JWT |

### AI

| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/api/matches/:id/ask` | Authenticated |
| `GET` | `/api/matches/:id/summaries` | Public |

### Notifications

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/notifications/config` | Public |
| `POST` | `/api/notifications/subscribe` | Optional authentication |
| `POST` | `/api/notifications/unsubscribe` | Optional authentication |

See [API Design](docs/API_DESIGN.md) for payload and validation details.

## 11. Real-Time WebSocket Architecture

The WebSocket endpoint is:

```text
ws(s)://<host>/ws?matchId=<matchId>&since=<sequence>
```

An optional JWT can be sent as `token=<jwt>` or as `Authorization: Bearer <token>`.

Server messages include:

- `connected`
- `ball`
- `replay_complete`
- `wicket`
- `commentary`
- `innings_summary`
- `chat`
- `prediction_settled`
- `pong`
- structured `error`

The reconnect flow replays missed persisted balls in ascending sequence order, de-duplicates live overlaps, and reports replay completion. The frontend starts with a REST fetch and receives subsequent live updates through WebSockets. Redis-backed fan-out is optional; local event broadcasting is the fallback.

## 12. Cricket Engine and Match Simulation

The pure engine applies one delivery at a time and updates:

- batters and bowlers;
- legal and illegal delivery counts;
- runs, extras, wickets, overs, and run rates;
- striker/non-striker rotation;
- bowler changes;
- fall-of-wicket records;
- innings breaks and match completion;
- two-team chase targets;
- monotonic match sequence numbers.

Supported wicket kinds include bowled, caught, LBW, stumped, run out, and hit wicket. Completed matches can roll into a new demo cycle, preserving the sequence. The simulator supports step, start, pause, and status actions. A 12-second MongoDB-backed lease coordinates one owner across instances.

## 13. AI Integration and Fallback Strategy

Gemini is tried first and Groq is the backup. Google Gemini Flash-Lite is used for light tasks and the advanced Flash model for heavier tasks; Groq GPT-OSS models are configured for matching light/advanced tiers.

AI uses:

- bounded concurrency for ball commentary;
- retry and timeout handling;
- per-provider circuit breakers;
- RPM/RPD/TPM-style usage and token counters;
- Redis or memory moderation-result caching;
- explicit provenance for Gemini, Groq, and fallback summaries/commentary.

Fallback behavior differs by feature:

- commentary: deterministic one-line fallback clearly tagged `isAiGenerated: false`;
- Ask the Match: grounded answers or a safe deterministic stats-based fallback;
- innings summary: deterministic summary with three highlights;
- chat moderation: deterministic severe-abuse checks plus AI classification/caching; the actual source currently falls back to allowing a message when both AI providers are unavailable, rather than the 503 behavior described in older docs/tests.

## 14. Authentication and Security

Authentication uses signed JWTs and bcrypt password hashes. Public signup always creates a `fan`; the server trusted seed script provisions admins.

Security and validation include:

- bearer-token middleware;
- role checks for admin and fan operations;
- Zod body, parameter, and query validation;
- Helmet security headers;
- exact CORS origin allowlisting;
- configured JSON payload size limits;
- production trust proxy;
- password and duplicate-account handling;
- centralized structured errors;
- chat moderation and chat rate limiting;
- Ask-the-Match 10-request-per-60-second in-memory limit;
- WebSocket origin validation and heartbeat/backpressure limits;
- production error messages that hide stack traces.

No general HTTP request-rate limiter is present across the whole API. Existing limits are feature-specific.

## 15. Chat and Community Features

Live chat is persisted in MongoDB before Redis/WebSocket broadcast. Implemented safeguards include:

- 5 messages per 10-second user window;
- duplicate `clientMessageId` handling;
- identical-message repeat suppression;
- text normalization;
- deterministic severe-abuse filtering;
- cached AI classification;
- cursor-paginated history.

Moderation currently has a code/docs mismatch in the unavailable-provider path. The implementation catches AI moderation failure and allows the message after deterministic checks; the test suite still contains an older expectation for HTTP 503 and `MODERATION_UNAVAILABLE`.

## 16. Notification System

The notification system includes:

- full-screen wicket overlay with 6-second auto-dismiss;
- local Web Audio sound and mute preference;
- Browser Notification API foreground notifications;
- bounded duplicate wicket event IDs;
- Web Push subscriptions backed by MongoDB;
- VAPID public/private server configuration;
- stale push subscription cleanup for HTTP 404/410;
- Service Worker registration at `/sw.js`;
- Redis and WebSocket wicket event fan-out.

The private VAPID key must remain server-side only.

## 17. Installation and Setup

### Prerequisites

- Node.js 20 or newer
- npm
- MongoDB for match, auth, and community data
- Redis only if cross-instance Pub/Sub or Redis caching is needed
- Optional Gemini, Groq, and VAPID credentials

### Install dependencies

From the repository root:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

This is the same dependency layout represented by the root scripts.

### Create local environment files

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Never commit `.env` files or backend secrets.

## 18. Environment Variables

### Backend: `server/.env`

| Variable | Purpose | Default or requirement |
|---|---|---|
| `PORT` | Express port | `5000` |
| `NODE_ENV` | `development`, `test`, or `production` | `development` |
| `CLIENT_URL` | Comma-separated exact CORS origins | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection URI | Required for data-backed features |
| `JWT_SECRET` | JWT signing secret | Required for authentication |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `REDIS_URL` | Redis URL (`redis://` or `rediss://`) | Optional |
| `GEMINI_API_KEY` | Google Gemini credential | Optional |
| `GEMINI_MODEL_LIGHT` | Gemini light model | `gemini-3.5-flash-lite` |
| `GEMINI_MODEL_ADVANCED` | Gemini advanced model | `gemini-3.6-flash` |
| `GROQ_API_KEY` | Groq credential | Optional |
| `GROQ_MODEL_LIGHT` | Groq light model | `openai/gpt-oss-20b` |
| `GROQ_MODEL_ADVANCED` | Groq advanced model | `openai/gpt-oss-120b` |
| `AI_TIMEOUT_MS` | Provider timeout | `8000` |
| `AI_MAX_RETRIES` | Retries after the initial attempt | `2` |
| `AI_COMMENTARY_CONCURRENCY` | Commentary worker concurrency | `2` |
| `VAPID_PUBLIC_KEY` | Public key for browser push | Optional |
| `VAPID_PRIVATE_KEY` | Private server push key | Optional, never expose |
| `VAPID_SUBJECT` | Web Push contact URI | `mailto:alerts@wicketpulse.local` |
| `JSON_BODY_LIMIT` | Express JSON body limit | `1mb` |
| `SIM_INTERVAL_MS` | Demo delivery interval | `3000` |
| `DEMO_SIM_AUTOSTART` | Start demo simulator after MongoDB connects | `true` |
| `ADMIN_NAME` | Seed script admin name | Used only by seed script |
| `ADMIN_EMAIL` | Seed script admin email | Used only by seed script |
| `ADMIN_PASSWORD` | Seed script admin password | Used only by seed script |

### Frontend: `client/.env`

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | REST base URL, default `http://localhost:5000/api` |
| `VITE_WS_URL` | WebSocket base URL, default `ws://localhost:5000/ws` |

## 19. Running the Project Locally

```powershell
npm run dev
```

This runs the Express server on port `5000` and Vite on port `5173`.

Run services separately:

```powershell
npm run dev:server
npm run dev:client
```

Check the API:

```powershell
npm run health
```

Open:

- Frontend: `http://localhost:5173`
- Demo match: `http://localhost:5173/matches/demo`
- API health: `http://localhost:5000/api/health`
- Readiness: `http://localhost:5000/api/health/ready`

Provision an admin account only when needed:

```powershell
npm --prefix server run seed:admin
```

## 20. Available NPM Scripts

### Root

| Script | Command purpose |
|---|---|
| `npm run dev` | Run frontend and backend concurrently |
| `npm run dev:server` | Run backend watch mode |
| `npm run dev:client` | Run Vite development server |
| `npm run health` | Fetch `/api/health` |
| `npm run test` | Run server Vitest suite |
| `npm run typecheck` | Type-check server and client |
| `npm run build` | Build server and client |
| `npm run build:server` | Compile server |
| `npm run build:client` | Build client |

### Server

| Script | Purpose |
|---|---|
| `npm --prefix server run dev` | `tsx watch` server |
| `npm --prefix server run build` | Compile to `server/dist` |
| `npm --prefix server run start` | Run compiled server |
| `npm --prefix server run typecheck` | Type-check server and tests |
| `npm --prefix server run test` | Run Vitest once |
| `npm --prefix server run test:watch` | Run Vitest watch mode |
| `npm --prefix server run seed:admin` | Create/update a trusted admin |

### Client

| Script | Purpose |
|---|---|
| `npm --prefix client run dev` | Vite development server |
| `npm --prefix client run typecheck` | Type-check app and Vite config |
| `npm --prefix client run build` | Type-check and build `client/dist` |
| `npm --prefix client run preview` | Preview production build |

## 21. Testing and Build Commands

```powershell
npm test
npm run typecheck
npm run build
```

The repository contains nine backend test files covering health, environment validation, authentication, match management, the cricket engine, simulator persistence, WebSockets/Redis, predictions/community, AI, and wicket notifications.

At the time of source verification, a direct `npm test` run produced **53 passing tests and 2 failing tests**. The failures are:

1. the AI moderation test still expects an unavailable-provider 503, while implementation currently uses deterministic fallback and returns success;
2. a notification test's unconfigured state assumption conflicts with VAPID variables already present in the local test environment.

These are test/implementation status findings, not a claim that the complete suite passes.

## 22. Deployment Guide

### Backend on Render

`render.yaml` is configured for:

- root build command: `npm install && npm --prefix server run build`
- start command: `npm --prefix server run start`
- health check: `/api/health`
- production mode

Configure secrets and public settings in Render:

- `CLIENT_URL` = exact Vercel frontend origin
- `MONGODB_URI`
- `JWT_SECRET`
- `REDIS_URL` if used
- Gemini and Groq keys/models if used
- VAPID keys if background push is used
- `DEMO_SIM_AUTOSTART`

### Frontend on Vercel

Run from `client/` or configure the Vercel root directory to `client`.

```text
Build command: npm run build
Output directory: dist
```

Set public variables:

- `VITE_API_URL=https://<render-service>/api`
- `VITE_WS_URL=wss://<render-service>/ws`

`client/vercel.json` includes an SPA fallback so React Router routes serve `index.html`.

### Deployment checks

- verify MongoDB network access;
- use a strong JWT secret;
- use HTTPS/WSS in production;
- set exact comma-separated CORS origins;
- configure Redis only if multi-instance behavior is required;
- test `/api/health` and `/api/health/ready`;
- test browser notifications over HTTPS;
- do not expose VAPID private keys or AI keys through Vite variables.

## 23. Current Implementation Status

| Area | Status |
|---|---|
| Monorepo foundation | Implemented |
| Auth and role enforcement | Implemented |
| Match CRUD | Implemented |
| Cricket engine | Implemented |
| Demo live simulator | Implemented |
| WebSocket replay | Implemented |
| Redis Pub/Sub fallback | Implemented; external multi-instance verification pending |
| Predictions and settlement | Implemented |
| Leaderboards and achievements | Implemented |
| Live chat | Implemented |
| AI commentary | Implemented with fallback |
| Ask the Match | Implemented with grounded/fallback answers |
| AI innings summaries | Implemented |
| Wicket alerts | Implemented; browser delivery pending manual verification |
| Web Push | Implemented when VAPID values are configured |
| Theme and responsive UI | Implemented; cross-viewport manual verification pending |
| Deployment configuration | Implemented; public deployment not confirmed |

No license file is included in the repository, so license terms cannot be confirmed.

## 24. Future Improvements

- Add an explicit end-to-end fail-closed policy for chat moderation.
- Align moderation implementation and tests with a consistent unavailable-provider behavior.
- Add a general API rate limiter in addition to feature-specific limits.
- Add automated end-to-end browser tests.
- Add screenshots and demo video content.
- Add CI workflows for test, typecheck, and build.
- Add a license file and corresponding README badge.
- Add container or Docker support if desired.
- Consider external cricket data ingestion rather than only persisted/manual/simulated matches.
- Add Redis test isolation and deployment-level Redis verification.
- Expand scorecard and over-level settlement features.
- Document a production monitoring and secret rotation process.

## 25. Contributing

1. Fork the repository and create a focused feature branch.
2. Preserve strict TypeScript and existing route/payload contracts.
3. Keep server secrets in `server/.env`, never in `client/.env`.
4. Use Zod for API input and Mongoose schemas for persistence invariants.
5. Add or update focused Vitest/Supertest coverage for behavior changes.
6. Run:

   ```powershell
   npm run typecheck
   npm test
   npm run build
   ```

7. Open a pull request with the behavior, test evidence, and deployment impact.

## 26. License

No `LICENSE` or `LICENSE.*` file is present in the repository. License terms are **not specified** at this time. Do not assume commercial or open-source reuse rights until the repository owner adds and communicates a license.

## 27. Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Design](docs/API_DESIGN.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)
- [Implementation Status](IMPLEMENTATION_STATUS.md)
