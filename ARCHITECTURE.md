

# 🏏 WicketPulse — System Architecture

> **Every Ball. Every Moment. Every Pulse.**

WicketPulse is a real-time cricket platform that brings live scores, ball-by-ball updates, match predictions, leaderboards, fan chat and AI-powered features into one application.

It uses React and TypeScript for the frontend, Node.js and Express for the backend, MongoDB for data storage, and WebSockets for real-time communication.



**Project:** WicketPulse  
**Architecture:** TypeScript ESM Monorepo  
**Frontend:** React + Vite + TypeScript  
**Backend:** Node.js + Express + TypeScript  
**Database:** MongoDB Atlas + Mongoose  
**Real-Time Communication:** Native WebSocket (`ws`)  
**Caching & Pub/Sub:** Redis  
**AI Integration:** Google Gemini + Groq  
**Authentication:** JWT + bcrypt  
**Notifications:** Web Push + Service Worker  
**Deployment:** Vercel + Render (Prepared)

---

## 🧭 Table of Contents

1. 📊 [Implementation Status](#1-implementation-status)
2. 🏗️ [High-Level System Architecture](#2-high-level-system-architecture)
3. 📁 [Project Structure](#3-project-structure)
4. 💻 [Frontend Architecture](#4-frontend-architecture)
5. ⚙️ [Backend Architecture](#5-backend-architecture)
6. 🗄️ [Database Architecture](#6-database-architecture)
7. 🔌 [REST API Overview](#7-rest-api-overview)
8. 🔄 [WebSocket & Real-Time Communication](#8-websocket--real-time-communication)
9. 🏏 [Cricket Engine & Match Simulator](#9-cricket-engine--match-simulator)
10. 🏆 [Predictions, Leaderboards & Chat](#10-predictions-leaderboards--chat)
11. 🤖 [AI Integration](#11-ai-integration)
12. 🔔 [Wicket Notification System](#12-wicket-notification-system)
13. ⚡ [Redis Caching & Pub/Sub](#13-redis-caching--pubsub)
14. 🔐 [Authentication & Security](#14-authentication--security)
15. 🛡️ [Error Handling & Recovery](#15-error-handling--recovery)
16. 🚀 [Deployment & Environment Setup](#16-deployment--environment-setup)

---

## 1. 📊 Implementation Status

The following table shows the current development status of WicketPulse.

| Module | Status | Description |
|---|---|---|
| Project Setup & Shared Types | Implemented | TypeScript monorepo and shared contracts |
| Authentication & Match Management | Implemented | JWT login, registration and match CRUD |
| Cricket Engine & Simulator | Implemented | Cricket rules and demo match simulation |
| WebSocket & Redis | Implemented | Live updates, replay and optional Redis |
| Predictions & Leaderboards | Implemented | Prediction submission and result settlement |
| Live Chat | Implemented | Real-time match chat and moderation |
| AI Integration | Implemented | Gemini, Groq and AI-powered features |
| Theme & System Status | Implemented | Dark, Light, System and diagnostics |
| Wicket Notifications | Implemented | Popup, sound and optional Web Push |
| Cloud Deployment | Prepared | Deployment configuration is available |
| External Cricket API | Planned | External live cricket feed is not implemented |

---

## 2. 🏗️ High-Level System Architecture

WicketPulse follows a client-server architecture.

The frontend communicates with the backend through REST APIs and WebSockets. The backend processes match data, handles user requests, manages AI services and sends notifications.

MongoDB stores the main application data, while Redis provides optional caching and Pub/Sub support.

### Architecture Diagram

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

### Main Components

- 💻 **Frontend:** Displays match information and handles user interactions.
- ⚙️ **Backend:** Processes requests and manages application logic.
- 🗄️ **MongoDB:** Stores users, matches, scores, predictions and chat messages.
- 🔄 **WebSocket:** Delivers live match updates.
- ⚡ **Redis:** Provides optional caching and event broadcasting.
- 🤖 **AI Services:** Generate commentary, answer questions and moderate chat.
- 🔔 **Notification Service:** Handles wicket alerts and browser push notifications.

---

## 3. 📁 Project Structure

WicketPulse is organised as a monorepo with separate frontend and backend applications.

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
    └── ARCHITECTURE.md

```

### 📂 Folder Responsibilities

| Folder | Responsibility |
|---|---|
| `client/src/components` | Reusable UI components |
| `client/src/context` | Authentication, theme and notification state |
| `client/src/hooks` | Custom React hooks |
| `client/src/pages` | Application pages |
| `client/src/services` | API and WebSocket communication |
| `server/src/controllers` | Handles incoming API requests |
| `server/src/models` | MongoDB schemas and models |
| `server/src/routes` | API route definitions |
| `server/src/services` | Business logic and application services |
| `server/src/services/ai` | AI providers and AI-related features |
| `server/src/sockets` | WebSocket server and protocol |
| `shared/types` | Shared TypeScript definitions |

---

## 4. 💻 Frontend Architecture

The frontend is built using React, Vite and TypeScript.

It manages the user interface and communicates with the backend through REST APIs and WebSockets.

### 🧩 Provider Structure

The application uses the following provider hierarchy:

`ThemeProvider → NotificationProvider → AuthProvider → BrowserRouter`

These providers manage shared application state.

- **ThemeProvider:** Manages Dark, Light and System themes.
- **NotificationProvider:** Manages wicket alerts, sounds and push notifications.
- **AuthProvider:** Manages the logged-in user and authentication state.
- **BrowserRouter:** Handles application navigation.

### 🧭 Application Routes

| Route | Page | Access |
|---|---|---|
| `/` | HomePage | Public |
| `/matches` | MatchesPage | Public |
| `/matches/:id` | MatchCentrePage | Public |
| `/leaderboard` | LeaderboardPage | Public |
| `/status` | SystemStatusPage | Public |
| `/login` | LoginPage | Public |
| `/signup` | SignupPage | Public |
| `/profile` | ProfilePage | Authenticated |
| `/admin/matches` | AdminMatchesPage | Admin |

### 🎨 Theme System

WicketPulse supports three theme modes:

- 🌙 Dark Mode
- ☀️ Light Mode
- 🖥️ System Mode

Theme preferences are saved in `localStorage`.

The application applies the selected theme before the first page render to reduce unwanted theme flashing.

### 🔗 API & WebSocket Communication

- `apiClient.ts` manages HTTP requests using Axios.
- JWT tokens are attached to authenticated API requests.
- `useMatchWebSocket.ts` manages WebSocket connections.
- Automatic reconnection helps restore the connection after interruptions.
- Sequence-based recovery helps load missed match events.

---

## 5. ⚙️ Backend Architecture

The backend uses Node.js, Express and TypeScript.

It handles API requests, authentication, match operations, cricket calculations, AI requests and notifications.

### 🧱 Main Backend Modules

| Module | Responsibility |
|---|---|
| Authentication Service | User login and registration |
| Match Service | Match creation and management |
| Cricket Engine | Cricket scoring rules |
| Simulator Service | Demo match simulation |
| Live Match Service | Match updates and ball persistence |
| Match Event Bus | Event broadcasting |
| Prediction Service | Prediction management and settlement |
| Chat Service | Match chat and moderation |
| AI Service | AI provider management |
| Push Service | Browser push notifications |

### 🚀 Server Startup

The startup process is managed by `server.ts`.

1. Connects to MongoDB.
2. Initialises Redis when configured.
3. Starts the WebSocket server.
4. Starts the demo simulator when enabled and the database is connected.
5. Handles graceful shutdown.

### 🛠️ Important Backend Design

- `app.ts` creates the Express application.
- `server.ts` manages server startup and shutdown.
- Shared TypeScript definitions are used by the frontend and backend.
- Zod validates environment variables and request data.
- Centralised error handling manages application errors.

---

## 6. 🗄️ Database Architecture

MongoDB Atlas is the permanent source of truth for application data.

Mongoose is used to define schemas, validate data and communicate with MongoDB.

### 📚 Main Collections

| Collection | Purpose |
|---|---|
| `users` | User accounts and roles |
| `matches` | Match details and current score |
| `ballevents` | Ball-by-ball records |
| `predictions` | User predictions |
| `predictionsettlements` | Prediction results and points |
| `chatmessages` | Match chat messages |
| `userachievements` | User achievements |
| `inningssummaries` | Innings summaries |
| `push_subscriptions` | Browser push subscriptions |

### 🔗 Database Relationships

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

### 🔒 Important Database Rules

- Each ball event has a unique match sequence number.
- Duplicate prediction submissions are prevented by unique database constraints.
- Prediction settlements are protected against duplicate processing.
- Chat messages are linked to users and matches.
- MongoDB remains the source of truth when Redis is enabled.

---

## 7. 🔌 REST API Overview

All REST API endpoints are available under the `/api` prefix.

### 🔑 Authentication APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Register a user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |

### 🏏 Match APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/matches` | Get matches |
| GET | `/api/matches/:id` | Get match details |
| GET | `/api/matches/:id/balls` | Get ball events |
| POST | `/api/matches` | Create a match |
| PATCH | `/api/matches/:id` | Update a match |
| DELETE | `/api/matches/:id` | Delete a match |
| POST | `/api/matches/:id/simulate` | Control the simulator |

### 🏆 Prediction & Leaderboard APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/matches/:id/predictions` | Get match predictions |
| POST | `/api/matches/:id/predictions` | Submit a prediction |
| POST | `/api/matches/:id/predictions/settle` | Settle predictions |
| GET | `/api/matches/:id/leaderboard` | Get match leaderboard |
| GET | `/api/leaderboard` | Get global or weekly leaderboard |
| GET | `/api/users/me/profile` | Get user profile |

### 💬 Chat & AI APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/matches/:id/chat` | Get chat history |
| POST | `/api/matches/:id/chat` | Send a chat message |
| POST | `/api/matches/:id/ask` | Ask the match a question |
| GET | `/api/matches/:id/summaries` | Get innings summaries |

### 🔔 Notification & Health APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check server status |
| GET | `/api/health/ready` | Check service readiness |
| GET | `/api/notifications/config` | Get push configuration |
| POST | `/api/notifications/subscribe` | Subscribe to push notifications |
| POST | `/api/notifications/unsubscribe` | Unsubscribe from push notifications |

### 🔐 API Access

- Public APIs do not require login.
- Authenticated APIs require a valid JWT.
- Admin APIs require the admin role.
- Prediction and chat APIs apply their respective access and validation rules.

---

## 8. 🔄 WebSocket & Real-Time Communication

WicketPulse uses the native `ws` library for real-time communication.

WebSockets allow the backend to send match updates directly to connected users without repeatedly requesting the same data through HTTP.

### 🔗 WebSocket Endpoint

```text
/ws?matchId=<matchId>&since=<sequence>[&token=<jwt>]
```

### 📩 Server-to-Client Events

| Event | Purpose |
|---|---|
| `connected` | Connection established |
| `ball` | New ball event |
| `commentary` | Match commentary |
| `innings_summary` | Innings summary |
| `wicket` | Wicket alert |
| `replay_complete` | Previous events replayed |
| `chat` | New chat message |
| `prediction_settled` | Prediction result |
| `error` | Error information |
| `pong` | Heartbeat response |

### 📤 Client-to-Server Events

| Event | Purpose |
|---|---|
| `ping` | Connection heartbeat |

### 🔁 Reconnection & Event Recovery

The WebSocket client supports:

- Automatic reconnection.
- Exponential retry delays.
- Sequence-based event recovery.
- Duplicate event protection.
- Connection cleanup when a match changes or the component unmounts.

### Race-Free Replay-to-Live Handshake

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

## 9. 🏏 Cricket Engine & Match Simulator

The Cricket Engine contains the main rules used to process cricket deliveries and update match scores.

### 🏏 Cricket Engine Responsibilities

- Calculate runs and extras.
- Handle legal and illegal deliveries.
- Process wickets.
- Manage strike rotation.
- Update overs and innings.
- Calculate targets and required run rates.
- Determine match results.

### 🏐 Supported Delivery Types

- Normal deliveries.
- Wide balls.
- No-balls.
- Byes.
- Leg-byes.

### 🎯 Supported Wicket Types

- Bowled.
- Caught.
- LBW.
- Run Out.
- Stumped.
- Hit Wicket.

### 🔄 Match Simulator

The demo simulator generates ball events automatically.

- Runs the `demo` match.
- Uses a configurable simulation interval.
- Updates the match through the Cricket Engine.
- Saves ball events in MongoDB.
- Uses a MongoDB lease lock to prevent multiple simulator instances from controlling the same match.
- Supports continuous demo match cycles.

### 💾 Match Update Process

1. The simulator generates a delivery.
2. The Cricket Engine calculates the result.
3. The match state is updated.
4. The ball event is saved in MongoDB.
5. The event is published through the Match Event Bus.
6. Connected clients receive the update through WebSocket.

**Important:** Match data is saved before it is broadcast to connected users.

---

## 10. 🏆 Predictions, Leaderboards & Chat

### 🎯 Predictions

Users can submit predictions for supported match outcomes.

Current prediction types:

| Prediction Type | Points |
|---|---:|
| Match Winner | 25 |
| Toss Winner | 10 |
| First Innings Score | 30 exact / 20 within ±5 / 10 within ±15 |

**Prediction rules:**

- Only users with the `fan` role can submit predictions.
- Predictions can be edited before the deadline or match-start lock.
- Real matches require verified outcomes.
- Simulator results cannot be used to settle real-match predictions.
- Duplicate settlements are prevented.

### 🥇 Leaderboards & Achievements

WicketPulse provides global and weekly leaderboards.

User points are calculated from settled predictions. Redis can cache leaderboard results to reduce repeated database queries.

Achievements include:

- First Prediction
- First Win
- Five Wins
- Centurion
- Sharpshooter
- Chat Starter

### 💬 Live Fan Chat

Users can communicate with other fans through match-based chat rooms.

Chat features include:

- Real-time message delivery.
- Chat history.
- Duplicate message protection.
- Message rate limiting.
- Message moderation.

---

## 11. 🤖 AI Integration

WicketPulse uses two AI providers:

| Provider | Role |
|---|---|
| Google Gemini | Primary AI provider |
| Groq | Backup AI provider |

The AI service manages provider selection, usage limits, failures and fallback responses.

### 🧠 AI Features

| Feature | Purpose |
|---|---|
| Chat Moderation | Checks user messages |
| AI Commentary | Generates match commentary |
| Ask the Match | Answers questions using match statistics |
| Innings Summary | Creates innings summaries with key highlights |

### AI Request Flow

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

### 🔄 AI Processing

1. An application feature sends a request to the AI service.
2. The service checks provider availability and usage limits.
3. Gemini is used as the primary provider.
4. Groq can be used when Gemini is unavailable.
5. If both providers fail, the relevant feature uses its configured fallback behaviour.

### ⚙️ AI Design Decisions

- AI processing runs separately from live scoring.
- AI requests do not block ball persistence or WebSocket delivery.
- Provider usage and failures are tracked.
- Circuit breakers help avoid repeated calls to unavailable providers.
- AI responses can be cached where appropriate.

### AI Feature Details

- **Chat Moderation:** Checks messages before they are published.
- **Async Commentary:** Generates commentary in the background.
- **Ask the Match:** Uses verified match statistics to answer questions.
- **Innings Summary:** Generates three key highlights for an innings.

---

## 12. 🔔 Wicket Notification System

WicketPulse includes a notification system that alerts users when a wicket falls.

### 🔔 Notification Features

- Animated wicket popup.
- Wicket sound effect.
- Sound on/off control.
- Foreground browser notifications.
- Optional background push notifications.
- Duplicate alert protection.

### Notification Flow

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

### ⚡ Notification Behaviour

1. A wicket is recorded in the match.
2. The backend creates a wicket notification event.
3. The event is published through the Match Event Bus.
4. Connected clients receive the event through WebSocket.
5. Notification Context handles the alert.
6. The popup and sound are displayed.
7. Background push can be sent when VAPID is configured.

### 🔐 Notification Safety

- Unique event IDs help prevent duplicate alerts.
- Old wicket alerts are not replayed after reconnecting.
- The VAPID private key remains on the backend.
- Stale push subscriptions are removed automatically.

---

## 13. ⚡ Redis Caching & Pub/Sub

Redis is optional in WicketPulse.

It is used for event broadcasting, caching and reducing repeated database operations.

### 📡 Pub/Sub Channels

| Channel | Purpose |
|---|---|
| `wicketpulse:match:<matchId>:events` | Ball events |
| `wicketpulse:match:<matchId>:chat` | Chat messages |
| `wicketpulse:match:<matchId>:commentary` | Commentary |
| `wicketpulse:match:<matchId>:wickets` | Wicket alerts |

### 🗂️ Caching

Redis can cache:

- Global leaderboard data.
- Weekly leaderboard data.
- Chat moderation results.

### 🔄 Fallback Behaviour

If Redis is not configured or becomes unavailable:

- The server uses local in-process broadcasting.
- MongoDB remains the source of truth.
- Leaderboard data can be read directly from MongoDB.

**Note:** Innings summary and prediction settlement events currently use local in-process WebSocket listeners rather than dedicated Redis channels.

---

## 14. 🔐 Authentication & Security

WicketPulse uses JWT authentication and role-based access control.

### 🔑 Authentication

- Passwords are hashed using `bcryptjs`.
- JWT tokens are used to authenticate users.
- Public signup always creates a `fan` account.
- Admin accounts are managed through a trusted backend script.

### 👥 User Roles

| Role | Permissions |
|---|---|
| Fan | View matches, chat and submit predictions |
| Admin | Manage matches, control simulator and settle predictions |

### 🛡️ Security Measures

- JWT authentication.
- Role-based access control.
- Password hashing.
- Request validation using Zod.
- CORS configuration.
- Helmet security headers.
- API rate limiting.
- WebSocket origin validation.
- Environment variables for private credentials.

### 🔒 Secret Management

Private credentials must remain on the backend.

Examples:

- `MONGODB_URI`
- `JWT_SECRET`
- `REDIS_URL`
- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `VAPID_PRIVATE_KEY`

The frontend should only use the required public `VITE_*` variables.

---

## 15. 🛡️ Error Handling & Recovery

WicketPulse uses centralised error handling to manage API and application errors.

### ⚠️ Error Handling

- Invalid requests return appropriate HTTP errors.
- Authentication errors are handled by middleware.
- Unexpected production errors do not expose internal stack traces.
- Duplicate match events are protected by database constraints.
- API errors are returned in a consistent format.

### 🔄 Failure Recovery

| Situation | Behaviour |
|---|---|
| MongoDB unavailable | Readiness endpoint returns an error |
| Redis unavailable | Local broadcasting is used |
| AI provider unavailable | Configured fallback behaviour is used |
| Web Push not configured | In-app and foreground alerts remain available |
| WebSocket disconnected | Client attempts reconnection |

### 🩺 Health Checks

| Endpoint | Purpose |
|---|---|
| `/api/health` | Checks whether the server is running |
| `/api/health/ready` | Checks database and service readiness |

---

## 16. 🚀 Deployment & Environment Setup

WicketPulse is prepared for deployment using Vercel and Render.

### ☁️ Deployment Components

| Component | Platform | Configuration |
|---|---|---|
| Frontend | Vercel | `client/vercel.json` |
| Backend API & WebSocket | Render | `render.yaml` |
| Database | MongoDB Atlas | `MONGODB_URI` |
| Cache | Redis | `REDIS_URL` |
| Primary AI | Google Gemini | `GEMINI_API_KEY` |
| Backup AI | Groq | `GROQ_API_KEY` |



### ⚙️ Backend Environment Variables

Create a `server/.env` file.

```env
# ==========================================
# SERVER CONFIGURATION
# ==========================================

PORT=5000
NODE_ENV=development

CLIENT_URL=http://localhost:5173


# ==========================================
# DATABASE CONFIGURATION
# ==========================================

MONGODB_URI=YOUR_NEW_MONGODB_CONNECTION_STRING

REDIS_URL=YOUR_REDIS_CONNECTION_STRING


# ==========================================
# AUTHENTICATION
# ==========================================

JWT_SECRET=YOUR_NEW_STRONG_JWT_SECRET
JWT_EXPIRES_IN=7d


# ==========================================
# AI PROVIDERS
# ==========================================

GEMINI_API_KEY=
GEMINI_MODEL_LIGHT=
GEMINI_MODEL_ADVANCED=

GROQ_API_KEY=
GROQ_MODEL_LIGHT=
GROQ_MODEL_ADVANCED=

AI_TIMEOUT_MS=
AI_MAX_RETRIES=
AI_COMMENTARY_CONCURRENCY=


# ==========================================
# WEB PUSH NOTIFICATIONS
# ==========================================

VAPID_PUBLIC_KEY=YOUR_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY=YOUR_NEW_VAPID_PRIVATE_KEY
VAPID_SUBJECT=mailto:YOUR_EMAIL_ADDRESS


# ==========================================
# ADMIN ACCOUNT
# ==========================================

ADMIN_NAME=YOUR_ADMIN_NAME
ADMIN_EMAIL=YOUR_ADMIN_EMAIL
ADMIN_PASSWORD=YOUR_NEW_ADMIN_PASSWORD


# ==========================================
# OTHER CONFIGURATION
# ==========================================

JSON_BODY_LIMIT=1mb

SIM_INTERVAL_MS=3000
DEMO_SIM_AUTOSTART=true


```

### 💻 Frontend Environment Variables

Create a `client/.env` file.

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

### 📌 Deployment Notes

- The frontend is prepared for Vercel.
- The backend is prepared for Render.
- MongoDB Atlas must be accessible from the deployed backend.
- The backend should be built from the repository root so shared TypeScript definitions are available.
- Production WebSocket connections must use `wss://`.
- External services must be configured before their related features can work in production.
- Never commit real API keys or private credentials to GitHub.

---

## 🏁 Conclusion

WicketPulse combines live cricket scoring, real-time communication, AI-powered features and fan engagement in one platform.

Its modular architecture keeps the frontend, backend, database, cricket engine, AI services and notification system organised and maintainable.

The platform is designed to provide reliable live match updates while allowing future improvements and external cricket data integration.

> **WicketPulse — Every Ball. Every Moment. Every Pulse.**

