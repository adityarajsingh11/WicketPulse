
# 🏏 WicketPulse — System Architecture

> **Every Ball. Every Moment. Every Pulse.**

WicketPulse is a real-time cricket platform that brings live scores, ball-by-ball updates, match predictions, leaderboards, fan chat and AI-powered features into one application.

It uses React and TypeScript for the frontend, Node.js and Express for the backend, MongoDB for data storage, and WebSockets for real-time communication.

---

## 📌 Project Overview

**Project:** WicketPulse  
**Architecture:** TypeScript ESM Monorepo  
**Frontend:** React + Vite + TypeScript  
**Backend:** Node.js + Express + TypeScript  
**Database:** MongoDB Atlas + Mongoose  
**Real-Time Communication:** Native WebSocket (`ws`)  
**Caching & Pub/Sub:** Redis  
**AI Integration:** Google Gemini + Groq  
**Cricket Data Integration:** SportScore (Primary) + CricketData / CricAPI (Secondary)  
**Authentication:** JWT + bcryptjs  
**Notifications:** Web Push + Service Worker  
**Deployment:** Vercel + Render (Deployed)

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

The following table shows the implementation and deployment status of WicketPulse.

| Module | Status | Description |
|---|---|---|
| Project Setup & Shared Types | Implemented | TypeScript monorepo and shared contracts |
| Authentication & Match Management | Implemented | JWT login, registration and match management |
| Cricket Engine & Simulator | Implemented | Cricket rules and demo match simulation |
| WebSocket & Redis | Implemented | Live updates, replay and optional Redis |
| Predictions & Leaderboards | Implemented | Prediction submission and result settlement |
| Live Chat | Implemented | Real-time match chat and moderation |
| AI Integration | Implemented | Gemini, Groq and AI-powered features |
| Theme & System Status | Implemented | Dark, Light, System and diagnostics |
| Wicket Notifications | Implemented | Popup, sound and optional Web Push |
| Cloud Deployment | Deployed | Frontend on Vercel and backend on Render |
| External Cricket API Integration | Implemented | SportScore primary and CricketData/CricAPI secondary |
| Upcoming Fixture Synchronization | Implemented | Cricket fixtures synchronized with MongoDB |
| Cricket Data Normalization | Implemented | External provider data normalized into internal match models |
| Match Date, Time & Venue | Implemented | Fixture metadata displayed when available |
| Demo Simulator | Implemented | Independent demo simulator remains available |

---

## 2. 🏗️ High-Level System Architecture

WicketPulse follows a client-server architecture built with a TypeScript-based monorepo.

The frontend communicates with the backend through REST APIs and WebSockets. The backend processes match data, handles user requests, manages AI services, synchronizes external cricket data and sends notifications.

MongoDB stores the main application data, while Redis provides optional caching and Pub/Sub support.

WicketPulse integrates SportScore as its primary cricket data provider and CricketData / CricAPI as its secondary provider.

The demo simulator operates independently of external cricket APIs, allowing demo matches to continue even when external providers are unavailable.

### Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (client/ - Vercel)"]
        UI["React + Vite + TypeScript"]
        Ctx["Theme / Notification / Auth Contexts"]
        Api["Axios Client (/api/*)"]
        WsC["Native WebSocket Client (/ws)"]
        SW["Service Worker (public/sw.js)"]
    end

    subgraph Server["Backend Server (server/ - Render)"]
        Express["Express Application"]
        WS["WicketPulseWsServer (ws)"]
        Sim["Simulator Service"]
        Engine["Cricket Engine"]
        Bus["Match Event Bus"]
        AI["AI Service + Commentary Worker"]
        Push["Push Notification Service"]
        CricketService["Cricket Data Integration Service"]
    end

    subgraph Data["Database and External Services"]
        Mongo[("MongoDB Atlas")]
        Redis[("Redis - Optional")]
        SportScore["SportScore API - Primary"]
        CricketData["CricketData / CricAPI - Secondary"]
        Gemini["Google Gemini API"]
        Groq["Groq API"]
        PushSvc["Browser Push Services"]
    end

    UI --> Ctx
    UI --> Api
    UI --> WsC

    Api -->|"HTTPS REST"| Express
    WsC <-->|"WSS /ws"| WS
    SW <-->|"Web Push"| PushSvc

    Express --> Engine
    Express --> AI
    Express --> Push
    Express --> CricketService
    Express --> Mongo

    Sim --> Engine
    Engine -->|"Persist First"| Mongo

    WS -->|"Event Replay"| Mongo
    Engine --> Bus
    Bus <-->|"Pub/Sub"| Redis
    Bus --> WS

    CricketService --> SportScore
    CricketService --> CricketData
    CricketService -->|"Normalized Data"| Mongo

    AI --> Gemini
    AI -.->|"Fallback"| Groq
    AI --> Mongo

    Push --> PushSvc
```

### Main Components

- 💻 **Frontend:** Displays match information and handles user interactions.
- ⚙️ **Backend:** Processes requests and manages application logic.
- 🏏 **Cricket Engine:** Processes deliveries and calculates match scores using cricket rules.
- 🎮 **Demo Simulator:** Generates automatic demo match events independently of external cricket APIs.
- 🌐 **Cricket Data Service:** Fetches and normalizes cricket data from SportScore and CricketData / CricAPI.
- 🗄️ **MongoDB:** Stores users, matches, scores, predictions and chat messages.
- 🔌 **WebSocket:** Delivers live match updates to connected clients.
- ⚡ **Redis:** Provides optional caching and event broadcasting.
- 🤖 **AI Services:** Generate commentary, answer questions and moderate chat.
- 🔔 **Notification Service:** Handles wicket alerts and browser push notifications.

### System Communication Flow

**1. Real Cricket Data Flow**

1. The cricket data synchronization process requests available cricket information.
2. The Cricket Data Service communicates with the configured external provider.
3. External data is normalized into WicketPulse internal match models.
4. Available fixtures and match information are synchronized with MongoDB.
5. The frontend retrieves match information through backend REST APIs.

**2. Demo Match Simulation Flow**

1. The Simulator generates a delivery for the demo match.
2. The Cricket Engine processes the delivery and calculates the updated score.
3. Match state and ball events are saved in MongoDB.
4. The Match Event Bus publishes the update.
5. Connected clients receive the update through WebSocket.

**3. AI and Notification Flow**

1. The backend sends AI requests to the AI service.
2. Gemini handles primary AI requests, with Groq configured as a backup provider.
3. The notification service handles wicket alerts and browser push notifications.

**Important:** MongoDB is the primary source of truth for application data. Match data is persisted before being broadcast to connected clients. The demo simulator operates independently of external cricket API availability.

---

## 3. 📁 Project Structure

WicketPulse is organized as a monorepo with separate frontend and backend applications.

```text
WicketPulse/
│
├── client/                              # React + Vite + TypeScript + Tailwind
│   ├── public/
│   │   ├── favicon.svg
│   │   └── sw.js                        # Web Push Service Worker
│   │
│   ├── src/
│   │   ├── components/                  # Reusable UI components
│   │   │   ├── AskMatchPanel.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   ├── ErrorState.tsx
│   │   │   ├── InningsSummaryPanel.tsx
│   │   │   ├── LoadingState.tsx
│   │   │   ├── MatchChatPanel.tsx
│   │   │   ├── MatchPredictionsPanel.tsx
│   │   │   ├── NotificationSettingsBar.tsx
│   │   │   ├── ProtectedRoute.tsx
│   │   │   └── WicketAlertOverlay.tsx
│   │   │
│   │   ├── constants/
│   │   │   └── appConfig.ts
│   │   │
│   │   ├── context/
│   │   │   ├── AuthContext.tsx
│   │   │   ├── NotificationContext.tsx
│   │   │   └── ThemeContext.tsx
│   │   │
│   │   ├── hooks/
│   │   │   ├── useApiHealth.ts
│   │   │   └── useMatchWebSocket.ts
│   │   │
│   │   ├── layouts/
│   │   │   └── MainLayout.tsx
│   │   │
│   │   ├── pages/                       # Application route pages
│   │   ├── services/                    # Frontend API services
│   │   │
│   │   ├── utils/
│   │   │   └── wicketSound.ts
│   │   │
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   │
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.ts
│
├── server/                              # Node.js + Express + TypeScript
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts
│   │   │   ├── env.ts
│   │   │   └── redis.ts
│   │   │
│   │   ├── constants/
│   │   │   └── httpStatus.ts
│   │   │
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   │
│   │   ├── scripts/
│   │   │   └── seedAdmin.ts
│   │   │
│   │   ├── services/
│   │   │   ├── ai/
│   │   │   │   ├── aiRuntime.ts
│   │   │   │   ├── aiService.ts
│   │   │   │   ├── askMatchService.ts
│   │   │   │   ├── commentaryWorker.ts
│   │   │   │   ├── fallbackCommentary.ts
│   │   │   │   ├── inningsSummaryService.ts
│   │   │   │   ├── moderationService.ts
│   │   │   │   └── usageTracker.ts
│   │   │   │
│   │   │   ├── cricketData/
│   │   │   │   ├── providers/
│   │   │   │   ├── cricketData.adapter.ts
│   │   │   │   ├── cricketData.health.ts
│   │   │   │   ├── cricketData.normalizer.ts
│   │   │   │   ├── cricketData.quotaManager.ts
│   │   │   │   ├── cricketData.service.ts
│   │   │   │   ├── cricketData.types.ts
│   │   │   │   └── cricketData.validator.ts
│   │   │   │
│   │   │   ├── achievementService.ts
│   │   │   ├── authService.ts
│   │   │   ├── ballGenerator.ts
│   │   │   ├── chatService.ts
│   │   │   ├── cricketEngine.ts
│   │   │   ├── demoFixture.ts
│   │   │   ├── leaderboardService.ts
│   │   │   ├── liveMatchService.ts
│   │   │   ├── matchEventBus.ts
│   │   │   ├── matchService.ts
│   │   │   ├── predictionConfig.ts
│   │   │   ├── predictionService.ts
│   │   │   ├── pushService.ts
│   │   │   ├── redisPubSub.ts
│   │   │   ├── retentionService.ts
│   │   │   ├── simulatorService.ts
│   │   │   └── wicketNotificationService.ts
│   │   │
│   │   ├── sockets/
│   │   │   ├── wsProtocol.ts
│   │   │   └── wsServer.ts
│   │   │
│   │   ├── types/
│   │   │   └── express.d.ts
│   │   │
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   │
│   ├── tests/
│   ├── .env.example
│   ├── tsconfig.json
│   └── tsconfig.test.json
│
├── shared/
│   └── types/
│       └── index.d.ts
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DESIGN.md
│   ├── DATABASE_DESIGN.md
│   └── DEVELOPMENT_GUIDE.md
│
├── render.yaml
├── package.json
├── package-lock.json
├── README.md
├── IMPLEMENTATION_STATUS.md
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
| `server/src/services/cricketData` | External cricket data integration |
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

It handles API requests, authentication, match operations, cricket calculations, external cricket data, AI requests and notifications.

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
| Cricket Data Service | Fetches and normalizes data from external cricket providers |
| Cricket Data Adapter | Handles provider integration |
| Cricket Data Normalizer | Converts provider data into internal models |
| Cricket Data Quota Manager | Manages provider API usage limits |
| Retention Service | Handles configured match data retention |

### 🚀 Server Startup

The startup process is managed by `server.ts`.

1. Connects to MongoDB.
2. Initializes Redis when configured.
3. Starts the WebSocket server.
4. Starts the demo simulator when enabled and the database is connected.
5. Handles graceful shutdown.

### 🛠️ Important Backend Design

- `app.ts` creates the Express application.
- `server.ts` manages server startup and shutdown.
- Shared TypeScript definitions are used by the frontend and backend.
- Zod validates environment variables and request data.
- Centralized error handling manages application errors.
- Cricket data services separate external provider integration from internal application logic.

---

## 6. 🗄️ Database Architecture

MongoDB Atlas is the primary source of truth for application data.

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
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT_MESSAGE : posts
    USER ||--o{ USER_ACHIEVEMENT : earns
    USER ||--o{ MATCH : creates
    USER ||--o{ PREDICTION_SETTLEMENT : settles
    MATCH ||--o{ BALL_EVENT : records
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ PREDICTION_SETTLEMENT : has
    MATCH ||--o{ CHAT_MESSAGE : contains
    MATCH ||--o{ INNINGS_SUMMARY : contains
    MATCH ||--o{ PUSH_SUBSCRIPTION : filters
```

### 🔒 Important Database Rules

- Each ball event has a unique match sequence number.
- Duplicate prediction submissions are prevented by unique database constraints.
- Prediction settlements are protected against duplicate processing.
- Chat messages are linked to users and matches.
- MongoDB remains the source of truth when Redis is enabled.
- External cricket data is normalized before being stored in internal match models.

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

### 🌐 Cricket Data Integration

External cricket providers are accessed through the backend Cricket Data Service.

The service is responsible for:

- Fetching available cricket information.
- Retrieving fixture information.
- Validating external provider responses.
- Normalizing provider data.
- Synchronizing supported fixture information with MongoDB.
- Managing provider configuration and API usage limits.

**Note:** Exact public REST paths for cricket data should be documented here only after checking the corresponding route definitions in `server/src/routes`. Provider URLs are external API URLs and are not automatically WicketPulse REST endpoints.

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
    participant C as Client
    participant W as WicketPulseWsServer
    participant B as MatchEventBus / Redis
    participant M as MongoDB

    C->>W: Connect with matchId and since sequence
    W->>W: Set state to REPLAYING
    W->>W: Initialize liveBuffer
    W->>B: Subscribe to match events
    W->>M: Load match snapshot
    W-->>C: Send connected event
    W->>M: Query missed ball events
    M-->>W: Return missed events
    W-->>C: Send missed ball events
    Note over B,W: Live events are buffered during replay
    W->>W: Drain buffer and remove duplicates
    W-->>C: Send replay_complete event
    W->>W: Set state to LIVE
```

---

## 9. 🏏 Cricket Engine & Match Simulator

The Cricket Engine manages cricket rules, processes deliveries and updates match scores.

WicketPulse also includes a demo simulator and external cricket data integration to support both simulated and real match experiences.

### 🏏 Cricket Engine Responsibilities

- Calculate batting runs, extras and total scores.
- Handle legal and illegal deliveries.
- Process wickets and dismissal types.
- Manage striker and non-striker rotation.
- Track overs, innings and ball count.
- Calculate targets and required run rates.
- Determine innings completion and match results.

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

### 🔄 Demo Match Simulator

The demo simulator generates ball events automatically to provide a continuous live match experience without depending on external cricket APIs.

- Runs the `demo` match.
- Uses a configurable simulation interval.
- Processes every delivery through the Cricket Engine.
- Saves generated ball events in MongoDB.
- Uses a MongoDB lease lock to prevent multiple simulator instances from controlling the same match.
- Supports continuous demo match cycles.

**Important:** The demo simulator operates independently of external cricket data providers, so the demo match remains available even when an external API is unavailable.

### 🌐 External Cricket Data Integration

WicketPulse integrates external cricket data providers to fetch real match information and upcoming fixtures.

| Provider | Role |
|---|---|
| SportScore | Primary cricket data provider |
| CricketData / CricAPI | Secondary cricket data provider |

The integration supports:

- Fetching available cricket fixtures and match information.
- Synchronizing upcoming fixtures with MongoDB.
- Normalizing external provider data into WicketPulse internal match models.
- Maintaining match details such as date, time and venue when provided by the source.
- Preventing duplicate fixture creation.
- Protecting existing match records during synchronization.
- Applying provider configuration and API usage limits.

External API availability does not control the independent demo simulator.

### 💾 Match Update Process

The demo simulator follows this process for every generated delivery:

1. The simulator generates a delivery.
2. The Cricket Engine calculates runs, extras, wickets and the updated match state.
3. The updated match state is saved in MongoDB.
4. The ball event is stored in MongoDB.
5. The event is published through the Match Event Bus.
6. Connected clients receive the update through WebSocket.

**Important:** Match data is saved before it is broadcast to connected users. This helps ensure that clients receive updates based on persisted match data.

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
    Req["AI Task"]
    Svc["AI Service"]
    CB{"Provider Availability and Quota"}
    Gem["Gemini - Primary"]
    Grq["Groq - Backup"]
    Fail["Configured Feature Fallback"]

    Req --> Svc
    Svc --> CB
    CB -->|"Available"| Gem
    CB -->|"Primary unavailable"| Grq
    Gem -->|"Failure"| Grq
    Grq -->|"Failure"| Fail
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
- **Innings Summary:** Generates key highlights for an innings.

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
    Ball["Persisted Ball Event"]
    WNS["Wicket Notification Service"]
    Bus["Match Event Bus"]
    Push["Push Notification Service"]
    WS["WebSocket Clients"]
    Ctx["Notification Context"]
    Popup["Wicket Alert Overlay"]
    Audio["Wicket Sound"]
    FG["Foreground Notification"]
    SW["Service Worker"]

    Ball --> WNS
    WNS --> Bus
    WNS --> Push
    Bus --> WS
    WS --> Ctx
    Ctx --> Popup
    Ctx --> Audio
    Ctx --> FG
    Push --> SW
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

**Note:** Innings summary and prediction settlement events use local in-process WebSocket listeners rather than dedicated Redis channels.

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
- `SPORTSCORE_API_KEY`
- `CRICKETDATA_API_KEY`
- `VAPID_PRIVATE_KEY`

The frontend should only use the required public `VITE_*` variables.

Never expose backend credentials in frontend code or commit them to GitHub.

---

## 15. 🛡️ Error Handling & Recovery

WicketPulse uses centralized error handling to manage API and application errors.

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
| External cricket API unavailable | Demo simulator remains independent |
| Web Push not configured | In-app and foreground alerts remain available |
| WebSocket disconnected | Client attempts reconnection |

### 🩺 Health Checks

| Endpoint | Purpose |
|---|---|
| `/api/health` | Checks whether the server is running |
| `/api/health/ready` | Checks database and service readiness |

---

## 16. 🚀 Deployment & Environment Setup

WicketPulse is deployed using Vercel for the frontend and Render for the backend.

### ☁️ Deployment Components

| Component | Platform | Configuration |
|---|---|---|
| Frontend | Vercel | `client/vercel.json` |
| Backend API & WebSocket | Render | `render.yaml` |
| Database | MongoDB Atlas | `MONGODB_URI` |
| Cache & Pub/Sub | Redis | `REDIS_URL` |
| Primary AI | Google Gemini | `GEMINI_API_KEY` |
| Backup AI | Groq | `GROQ_API_KEY` |
| Primary Cricket Data | SportScore | `SPORTSCORE_API_KEY` |
| Secondary Cricket Data | CricketData / CricAPI | `CRICKETDATA_API_KEY` |

### ⚙️ Backend Environment Variables

Create a `server/.env` file for local development.

Use your actual values locally. Never commit this file or real credentials to GitHub.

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

MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING

REDIS_URL=YOUR_REDIS_CONNECTION_STRING


# ==========================================
# AUTHENTICATION
# ==========================================

JWT_SECRET=YOUR_STRONG_JWT_SECRET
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
# EXTERNAL CRICKET DATA PROVIDERS
# ==========================================

# Primary Cricket Data Provider
SPORTSCORE_API_KEY=
SPORTSCORE_BASE_URL=https://sportscore.com

# Secondary Cricket Data Provider
CRICKETDATA_API_KEY=
CRICKETDATA_BASE_URL=https://api.cricapi.com/v1

# Cricket Data Synchronization
CRICKET_SYNC_ENABLED=true


# ==========================================
# WEB PUSH NOTIFICATIONS
# ==========================================

VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:YOUR_EMAIL_ADDRESS


# ==========================================
# ADMIN ACCOUNT
# ==========================================

ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=


# ==========================================
# OTHER CONFIGURATION
# ==========================================

JSON_BODY_LIMIT=1mb

SIM_INTERVAL_MS=3000
DEMO_SIM_AUTOSTART=true


# ==========================================
# COMPLETED MATCH DATA RETENTION
# ==========================================

MATCH_RETENTION_ENABLED=false
MATCH_RETENTION_DAYS=30
MATCH_RETENTION_DRY_RUN=true
```

**Note:** Keep the environment variable names and values consistent with `server/src/config/env.ts` and `server/.env.example`. Optional variables should only be added to the actual environment when supported by the application configuration.

### 💻 Frontend Environment Variables

Create a `client/.env` file for local development.

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

For production, configure the frontend environment variables in Vercel:

```env
VITE_API_URL=https://wicketpulse.onrender.com/api
VITE_WS_URL=wss://wicketpulse.onrender.com/ws
```

### 📌 Deployment Notes

- The frontend is deployed on Vercel.
- The backend is deployed on Render.
- MongoDB Atlas must be accessible from the deployed backend.
- Redis should be configured when Redis-based caching and Pub/Sub are required.
- The backend should be built from the repository root when shared TypeScript definitions require root-level resolution.
- Production WebSocket connections must use `wss://`.
- Production CORS configuration must allow the deployed frontend origin.
- External cricket providers must be configured before their related features can work.
- AI provider keys must be configured on the backend.
- VAPID credentials must be configured for background Web Push notifications.
- Never commit real API keys or private credentials to GitHub.

---

## 🏁 Conclusion

WicketPulse combines live cricket scoring, external cricket data integration, real-time communication, AI-powered features and fan engagement in one platform.

Its modular architecture keeps the frontend, backend, database, cricket engine, AI services, notification system and external data providers organized and maintainable.

The platform supports real cricket data alongside an independent demo simulator, providing flexibility when external cricket APIs are unavailable.

> **WicketPulse — Every Ball. Every Moment. Every Pulse.**
