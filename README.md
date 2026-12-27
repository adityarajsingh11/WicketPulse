 <div align="center">

# 🏏 WicketPulse

### Every Ball. Every Moment. Every Pulse.

**AI-Powered Live Cricket Match Centre**

Built for **India AI Open – Round 2**  
Problem Statement: *Krikbuzz Live: A live cricket match centre with AI*  
Developed and branded as **WicketPulse**.

<img src="docs/wicketpulse-banner.png" alt="WicketPulse - AI Powered Live Cricket Match Centre" width="100%">

![Version](https://img.shields.io/badge/VERSION-1.0.0-blue)
![License](https://img.shields.io/badge/LICENSE-MIT-green)

<br>

![Frontend](https://img.shields.io/badge/FRONTEND-React%2018-61DAFB?logo=react&logoColor=black)
![Backend](https://img.shields.io/badge/BACKEND-Node.js-339933?logo=node.js&logoColor=white)
![Database](https://img.shields.io/badge/DATABASE-MongoDB-47A248?logo=mongodb&logoColor=white)

![Express](https://img.shields.io/badge/EXPRESS-Express.js-000000?logo=express&logoColor=white)
![Tailwind](https://img.shields.io/badge/TAILWIND-Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/BUILD-Vite-646CFF?logo=vite&logoColor=white)
![Auth](https://img.shields.io/badge/AUTH-JWT-000000?logo=jsonwebtokens&logoColor=white)

![TypeScript](https://img.shields.io/badge/LANGUAGE-TypeScript-3178C6?logo=typescript&logoColor=white)
![Redis](https://img.shields.io/badge/CACHE-Redis-DC382D?logo=redis&logoColor=white)
![WebSocket](https://img.shields.io/badge/REAL--TIME-WebSocket-010101?logo=socketdotio&logoColor=white)
![AI](https://img.shields.io/badge/AI-Gemini%20%26%20Groq-8E75B2)

![Cricket Data](https://img.shields.io/badge/CRICKET%20DATA-SportScore%20%26%20CricAPI-00A86B)
![Frontend Hosting](https://img.shields.io/badge/DEPLOYMENT-Vercel-000000?logo=vercel&logoColor=white)
![Backend Hosting](https://img.shields.io/badge/HOSTING-Render-46E3B7?logo=render&logoColor=black)

</div>

---

## 📖 About WicketPulse

WicketPulse is a real-time cricket platform that brings live scores, ball-by-ball updates, match predictions, leaderboards, fan chat and AI-powered features together in one place.

It combines a cricket scoring engine, WebSocket communication, Redis integration and AI services to deliver an interactive match experience.

---

## 📖 Table of Contents

- [✨ Features](#-features)
- [📸 Screenshots & Features](#-screenshots--features)
- [🛠️ Tech Stack](#️-tech-stack)
- [🏗️ System Architecture](#️-system-architecture)
- [📁 Project Structure](#-project-structure)
- [⚙️ Getting Started](#️-getting-started)
- [🔌 API Overview](#-api-overview)
- [🚀 Deployment](#-deployment)
- [🌐 Real Cricket Data Integration](#-real-cricket-data-integration)
- [📄 License](#-license)

---

## ✨ Features

### 🏏 Live Cricket Experience
- Live match centre with detailed scorecards.
- Ball-by-ball match updates.
- Cricket scoring engine with wickets, extras and innings management.
- Automatic demo match simulator.
- Live match commentary.

### 👤 User & Community
- User registration and login using JWT.
- Fan and Admin roles.
- Real-time match chat.
- Match predictions and result settlement.
- Global and weekly leaderboards.
- User achievements and profile statistics.

### 🤖 AI-Powered Features
- AI-generated match commentary.
- Ask the Match — ask questions about match statistics.
- AI-powered innings summaries.
- Chat message moderation.
- Gemini primary and Groq backup provider.

### 🔔 Notifications
- Animated wicket alerts.
- Wicket sound effects with mute control.
- Browser notifications.
- Background Web Push support.
- Duplicate notification protection.

### ⚡ Real-Time Infrastructure
- Native WebSocket communication.
- Sequence-based event recovery.
- Redis Pub/Sub for event broadcasting.
- Redis caching for leaderboards and moderation results.
- Local broadcasting fallback when Redis is unavailable.

### 🎨 User Interface
- Responsive design.
- Dark, Light and System themes.
- Animated UI components.
- Match and system status pages.

---
## 📸 Screenshots & Features

Explore the WicketPulse interface and its key features through the screenshots below.

### 🏠 1. Home & Match Discovery

The home page provides an overview of cricket matches and helps users discover available matches.

**Home Page**
![Home Page](Screenshots/HomePage.png)

**Matches Section**
![Matches Section](Screenshots/Matches_Section.png)

### 🏏 2. Live Match Centre & Scorecard

The Match Centre displays live match information, current scores, overs, wickets and ball-by-ball updates. The scorecard provides detailed innings information.

**Live Match Centre**
![Match Centre](Screenshots/Match_Center.png)

**Detailed Scorecard**
![Scorecard](Screenshots/Scorecard.png)

### ⚡ 3. Ball-by-Ball Commentary

Follow every delivery with real-time ball updates and AI-powered commentary.

**Live Ball-by-Ball Commentary**
![Ball-by-Ball Commentary](Screenshots/BallbyBall_Commentary.png)

### 🤖 4. AI-Powered Match Intelligence

WicketPulse provides AI-powered match insights, innings summaries and an interactive Ask the Match feature.

**AI Innings Summary**
![AI Summary](Screenshots/AI_Summary.png)

**Ask the Match**
![Ask the Match](Screenshots/AskMatch.png)

### 🎯 5. Predictions & Leaderboard

Fans can participate in match predictions, track their performance and compare rankings through the leaderboard.

**Match Predictions**
![Prediction Section](Screenshots/Prediction_Section.png)

**Leaderboard Rankings**
![Leaderboard](Screenshots/LeaderBoard.png)

### 💬 6. Fan Community

AI-moderated real-time chat that blocks vulgar and abusive messages, keeping fan discussions safe and respectful.

**Real-Time Fan Chat**
![Fan Chat](Screenshots/Fan_Chat.png)

### 👤 7. User Profile

Users can explore their profile information, prediction statistics and achievements.

**User Profile & Statistics**
![User Profile](Screenshots/User_Profile.png)

### 🛠️ 8. System Status & Monitoring

The system status page provides visibility into application health and connected backend services.

**System Health Dashboard**
![System Status](Screenshots/SystemStatus.png)


---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, TypeScript |
| Styling | Tailwind CSS |
| UI & Animation | Framer Motion, Lucide React |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Real-Time | Native WebSocket (`ws`) |
| Caching & Pub/Sub | Redis, ioredis |
| AI Integration | Google Gemini, Groq |
| Authentication | JWT, bcryptjs |
| Notifications | Web Push, Service Worker |
| Validation | Zod |
| Testing | Vitest, Supertest |
| Deployment | Vercel, Render |

---

## 🏗️ System Architecture

WicketPulse follows a client-server architecture.

The React frontend communicates with the backend using REST APIs and WebSockets. The backend handles match operations, authentication, cricket calculations, AI services and notifications.

MongoDB stores application data, while Redis supports caching and real-time event broadcasting.

```mermaid
flowchart TB
    User["👤 User"]

    subgraph Frontend["💻 Frontend - React + Vite"]
        UI["React Application"]
        API["REST API Client"]
        WSClient["WebSocket Client"]
        Context["Auth / Theme / Notification Context"]
    end

    subgraph Backend["⚙️ Backend - Node.js + Express"]
        Server["Express API Server"]
        WS["WebSocket Server"]
        Engine["Cricket Engine"]
        Simulator["Match Simulator"]
        Services["Application Services"]
        AI["AI Service"]
        Push["Notification Service"]
    end

    subgraph Infrastructure["🗄️ Database & External Services"]
        Mongo[("MongoDB Atlas")]
        Redis[("Redis")]
        Gemini["Google Gemini"]
        Groq["Groq"]
        WebPush["Browser Push Service"]
    end

    User --> UI
    UI --> Context
    UI --> API
    UI --> WSClient

    API --> Server
    WSClient <--> WS

    Server --> Services
    Server --> Engine
    Simulator --> Engine

    Engine --> Mongo
    Services --> Mongo
    WS --> Mongo

    Engine --> Redis
    WS --> Redis

    Services --> AI
    AI --> Gemini
    AI -. Backup .-> Groq

    Services --> Push
    Push --> WebPush
```

### 🔄 How It Works

1. Users access WicketPulse through the React frontend.
2. REST APIs handle normal application requests.
3. WebSockets deliver live match events.
4. The Cricket Engine processes deliveries and updates match scores.
5. MongoDB stores match and application data.
6. Redis supports caching and event broadcasting.
7. AI services provide commentary, summaries and match-related answers.
8. The notification service handles wicket alerts.

---

## 📁 Project Structure

```text
WicketPulse/
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       └── utils/
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── sockets/
│   │   └── utils/
│   └── tests/
│
├── shared/
│   └── types/
│
├── docs/
├── package.json
├── README.md
├── render.yaml
└── ARCHITECTURE.md
```

| Directory | Purpose |
|---|---|
| `client/` | React frontend |
| `server/` | Express backend and business logic |
| `shared/` | Shared TypeScript definitions |
| `docs/` | Project documentation |
| `server/tests/` | Backend tests |

---

## ⚙️ Getting Started

### 📌 Prerequisites

Make sure you have:

- Node.js 20 or newer.
- npm.
- MongoDB Atlas account or MongoDB instance.
- Redis connection.
- Gemini and Groq API keys (for AI features).

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd WicketPulse
```

### 2. Install Dependencies

```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables

Create the backend environment file:

```bash
cp server/.env.example server/.env
```

Create the frontend environment file if your project includes an example:

```bash
cp client/.env.example client/.env
```

Configure your backend `server/.env`:

```env

# Server Configuration
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database
MONGODB_URI=your_mongodb_connection_string

# Authentication
JWT_SECRET=replace_with_secure_random_secret
JWT_EXPIRES_IN=7d

# Admin Seeding (only for seed:admin command)
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=

# Redis - Pub/Sub & Leaderboard Cache
REDIS_URL=

# AI Providers (Server-side only)
GEMINI_API_KEY=
GEMINI_MODEL_LIGHT=gemini-3.5-flash-lite
GEMINI_MODEL_ADVANCED=gemini-3.6-flash

GROQ_API_KEY=
GROQ_MODEL_LIGHT=openai/gpt-oss-20b
GROQ_MODEL_ADVANCED=openai/gpt-oss-120b

AI_TIMEOUT_MS=8000
AI_MAX_RETRIES=2
AI_COMMENTARY_CONCURRENCY=2

# Web Push Notifications
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:alerts@yourdomain.com

# External Cricket Data Providers
SPORTSCORE_API_KEY=
SPORTSCORE_BASE_URL=https://sportscore.com

CRICKETDATA_API_KEY=
CRICKETDATA_BASE_URL=https://api.cricapi.com/v1
CRICKET_SYNC_ENABLED=true

# Request Configuration
JSON_BODY_LIMIT=1mb

# Demo Match Simulator
SIM_INTERVAL_MS=3000
DEMO_SIM_AUTOSTART=true

# Completed Match Data Retention
MATCH_RETENTION_ENABLED=false
MATCH_RETENTION_DAYS=30
MATCH_RETENTION_DRY_RUN=true


```

Configure the frontend `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

**Important:** Never commit `.env` files, database credentials or private API keys to GitHub.

### 4. Run the Project

From the root directory:

```bash
npm run dev
```

This starts the frontend and backend together.

### 5. Open the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Demo Match | http://localhost:5173/matches/demo |
| Backend Health | http://localhost:5000/api/health |
| Backend Readiness | http://localhost:5000/api/health/ready |

---

## 🔌 API Overview

All backend REST APIs are available under `/api`.

### 🔑 Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |

### 🏏 Matches

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/matches` | Get matches |
| GET | `/api/matches/:id` | Get match details |
| GET | `/api/matches/:id/balls` | Get ball events |
| POST | `/api/matches` | Create match |
| PATCH | `/api/matches/:id` | Update match |
| DELETE | `/api/matches/:id` | Delete match |
| POST | `/api/matches/:id/simulate` | Control simulator |

### 🏆 Predictions & Community

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/matches/:id/predictions` | Get predictions |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| POST | `/api/matches/:id/predictions/settle` | Settle predictions |
| GET | `/api/leaderboard` | Get leaderboard |
| GET | `/api/matches/:id/chat` | Get chat history |
| POST | `/api/matches/:id/chat` | Send chat message |

### 🤖 AI & Notifications

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/matches/:id/ask` | Ask the Match |
| GET | `/api/matches/:id/summaries` | Get innings summaries |
| GET | `/api/notifications/config` | Get notification configuration |
| POST | `/api/notifications/subscribe` | Subscribe to push |
| POST | `/api/notifications/unsubscribe` | Unsubscribe from push |

---

## 🚀 Deployment

WicketPulse is prepared for cloud deployment.

| Component | Platform | Configuration |
|---|---|---|
| Frontend | Vercel | `client/vercel.json` |
| Backend API & WebSocket | Render | `render.yaml` |
| Database | MongoDB Atlas | `MONGODB_URI` |
| Cache & Pub/Sub | Redis | `REDIS_URL` |
| Primary AI | Google Gemini | `GEMINI_API_KEY` |
| Backup AI | Groq | `GROQ_API_KEY` |

### Deployment Notes

- Configure the frontend's production API URL.
- Use `wss://` for production WebSocket connections.
- Add backend secrets in the Render environment settings.
- Allow the deployed backend to access MongoDB Atlas.
- Configure Redis and AI provider credentials.
- Never expose private credentials in frontend environment variables.

---

## 🌐 Real Cricket Data Integration

WicketPulse integrates external cricket data providers to bring real-world cricket fixtures and match information into the platform.

### 🏏 Cricket Data Providers

| Provider | Role | Configuration |
|---|---|---|
| SportScore | Primary cricket data provider | `SPORTSCORE_API_KEY` (optional) |
| CricketData / CricAPI | Secondary provider for fallback and enrichment | `CRICKETDATA_API_KEY` |

### ⚡ Integration Capabilities

- Fetch real cricket fixtures and match information.
- Synchronize upcoming fixtures with MongoDB.
- Retrieve live match information from supported providers.
- Display verified match date, time and venue when available.
- Integrate cricket scorecard and match information where provider data is available.
- Normalize external cricket data into the WicketPulse internal data model.
- Preserve existing match records and prevent duplicate fixture creation.

### 🔄 Live Data & Demo Simulator

WicketPulse supports two match-data experiences:

- **Real Cricket Data:** Uses external cricket providers for real-world match information.
- **Demo Simulator:** Runs an independent demo match with automated ball-by-ball updates for development and demonstration.

The demo simulator is designed to provide a usable cricket experience independently of external live data availability.

### 🛡️ Reliability & API Usage

- SportScore is the primary data source.
- CricketData is used selectively for fallback and enrichment.
- CricketData API usage is controlled to respect its daily request quota.
- Provider data is validated before being processed.
- External provider failures should not interrupt the independent demo simulator.

### 📚 Provider Documentation

For detailed endpoints, API limits, synchronization, data normalization and provider-specific behavior, see:

[Cricket API Integration Documentation](docs/CRICKET_API_INTEGRATION.md)

**Data Attribution:** Cricket data obtained from external providers should be displayed with the applicable provider attribution.

---

## 📄 License

This project is licensed under the **MIT License**.

See the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Developed by Aditya Raj Singh**

Developed as a cricket-focused full-stack project using modern web technologies.

**WicketPulse — Every Ball. Every Moment. Every Pulse.**

