
# 🛠️ Development Guide — WicketPulse

This guide explains how to set up, run, test and troubleshoot WicketPulse locally on **Windows using PowerShell**.

It covers the frontend, backend, database, Redis, AI providers, Demo Simulator and Real Cricket API integration.

Follow the steps below to configure your development environment and start working on the project.

---

## 📑 Table of Contents

- [📋 Prerequisites](#-prerequisites)
- [⚙️ First-Time Setup](#️-first-time-setup)
- [🚀 Running the Application](#-running-the-application)
- [💻 Development Commands](#-development-commands)
- [🔐 Environment Variables](#-environment-variables)
- [🏏 Real Cricket API Integration](#-real-cricket-api-integration)
- [🧪 Testing & Verification](#-testing--verification)
- [🔧 Troubleshooting](#-troubleshooting)
- [🔄 Development Workflow Summary](#-development-workflow-summary)

---

## 📋 Prerequisites

Make sure the following tools and services are available before starting development.

| Requirement | Purpose |
|---|---|
| Node.js 20+ | Runs the backend and frontend tooling |
| npm | Installs and manages dependencies |
| MongoDB Atlas or MongoDB instance | Persistent application database |
| Redis | Caching and real-time Pub/Sub broadcasting |
| Google Gemini API Key | Primary AI provider |
| Groq API Key | Backup AI provider |
| SportScore | Primary external cricket data provider |
| CricketData / CricAPI v1 | Secondary cricket data provider |

**Recommended:** Use VS Code or another TypeScript-compatible code editor.

**Note:** API keys for external services are required only for the corresponding integrations. The Demo Simulator is designed to work independently of external cricket APIs.

---

## ⚙️ First-Time Setup

Follow these steps when setting up the project for the first time.

### Step 1: Verify Node.js and npm

Open PowerShell in the project directory and run:

```powershell
node -v
npm -v
```

Make sure Node.js version 20 or newer is installed.

### Step 2: Install Dependencies

Install the root, backend and frontend dependencies.

**Root dependencies:**

```powershell
npm install
```

**Backend dependencies:**

```powershell
cd server
npm install
cd ..
```

**Frontend dependencies:**

```powershell
cd client
npm install
cd ..
```

After installation, return to the project root directory.

### Step 3: Configure Environment Files

Create local environment files using the provided example files.

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

These files contain the configuration required to run the backend and frontend locally.

### Step 4: Configure Environment Variables

Update the values in:

- `server/.env`
- `client/.env`

Refer to the [Environment Variables](#-environment-variables) section for details.

**Security:** Never commit `.env` files, database credentials or private API keys to GitHub.

---

## 🚀 Running the Application

Once dependencies and environment variables are configured, start the application from the project root.

### Start Both Applications

```powershell
npm run dev
```

This starts the backend and frontend together.

| Application | Local URL | Port |
|---|---|---|
| Backend API | `http://localhost:5000` | 5000 |
| Frontend | `http://localhost:5173` | 5173 |

### Start Applications Individually

**Backend:**

```powershell
npm run dev:server
```

**Frontend:**

```powershell
npm run dev:client
```

### Verify Backend Health

After starting the backend, run:

```powershell
npm run health
```

You can also open the endpoint directly:

`http://localhost:5000/api/health`

The health endpoint should return a successful response when the backend is running.

For database readiness, use:

`http://localhost:5000/api/health/ready`

This endpoint helps verify whether the backend is ready to handle operations requiring MongoDB.

---

## 💻 Development Commands

Run these commands from the project root directory.

| Command | Purpose |
|---|---|
| `npm run dev` | Starts backend and frontend together |
| `npm run dev:server` | Starts only the backend |
| `npm run dev:client` | Starts only the frontend |
| `npm run health` | Checks backend health |
| `npm run typecheck` | Runs strict TypeScript checks |
| `npm test` | Runs backend Vitest and Supertest tests |
| `npm run build` | Builds backend and frontend |

### TypeScript Validation

```powershell
npm run typecheck
```

Checks TypeScript across:

- Backend source code.
- Backend tests.
- Frontend source code.
- Vite configuration.

### Run Tests

```powershell
npm test
```

Runs the backend test suite using Vitest and Supertest.

Cricket data integration tests use mocked provider responses, so they do not need to consume real external API quota.

### Build the Application

```powershell
npm run build
```

Generates production build output.

| Application | Build Directory |
|---|---|
| Backend | `server/dist` |
| Frontend | `client/dist` |

---

## 🔐 Environment Variables

WicketPulse uses separate environment files for the backend and frontend.

### 5.1 Backend Configuration

**File:** `server/.env`

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Application environment | `development` |
| `CLIENT_URL` | Allowed frontend CORS origin(s); comma-separated | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://...` |
| `JSON_BODY_LIMIT` | Maximum JSON request body size | `1mb` |
| `REDIS_URL` | Redis connection URL | `redis://...` or `rediss://...` |
| `SIM_INTERVAL_MS` | Demo simulator interval | `3000` |
| `DEMO_SIM_AUTOSTART` | Automatically starts the demo simulator when MongoDB is connected | `true` |
| `GEMINI_API_KEY` | Google Gemini API key | Your Gemini API key |
| `GROQ_API_KEY` | Groq API key | Your Groq API key |
| `SPORTSCORE_API_KEY` | Optional SportScore API key | Optional |
| `SPORTSCORE_BASE_URL` | SportScore API base URL | `https://sportscore.com` |
| `CRICKETDATA_API_KEY` | CricketData / CricAPI API key | Your CricketData API key |
| `CRICKETDATA_BASE_URL` | CricketData API base URL | `https://api.cricapi.com/v1` |
| `CRICKET_SYNC_ENABLED` | Enables cricket data synchronization | `true` |
| `MATCH_RETENTION_ENABLED` | Enables the data retention process | `false` |
| `MATCH_RETENTION_DAYS` | Configured data retention period | `30` |
| `MATCH_RETENTION_DRY_RUN` | Runs retention without deleting records | `true` |

### Important Configuration Notes

#### MongoDB (`MONGODB_URI`)

- Configure a valid MongoDB connection string.
- Supported URI formats include `mongodb://` and `mongodb+srv://`.
- MongoDB is required for persistent application data and match operations.
- If MongoDB is unconfigured or disconnected, `/api/health/ready` returns `503 Service Unavailable`.

#### Redis (`REDIS_URL`)

- Configure a valid Redis connection URL.
- Supports both `redis://` and `rediss://` connection formats.
- Redis supports caching and multi-instance Pub/Sub broadcasting.
- When Redis is unavailable, the application can use `local_fallback` mode for single-instance broadcasting.

#### Simulator (`SIM_INTERVAL_MS` and `DEMO_SIM_AUTOSTART`)

- Default simulator interval is `3000` milliseconds.
- The supported interval is capped between `500` and `3000` milliseconds.
- `DEMO_SIM_AUTOSTART=true` starts the `demo` match simulator automatically when MongoDB is connected.
- The Demo Simulator operates independently of external cricket API availability.

#### AI Providers (`GEMINI_API_KEY` and `GROQ_API_KEY`)

- Gemini is configured as the primary AI provider.
- Groq is configured as the backup provider.
- Configure the API keys to enable the corresponding AI functionality.

#### Cricket Data Providers

**SportScore:**

- SportScore is the primary external cricket data provider.
- Anonymous access is supported.
- `SPORTSCORE_API_KEY` is optional.
- The base URL is configured using `SPORTSCORE_BASE_URL`.
- The documented cache TTL is 60 seconds.
- Visible `Powered by SportScore` attribution is required.

**CricketData / CricAPI v1:**

- CricketData is the secondary external cricket data provider.
- `CRICKETDATA_API_KEY` is required for authenticated requests.
- The API key is passed using the `apikey` query parameter.
- The documented cache TTL is 300 seconds.
- The integration has a hard budget of 100 hits per day.

**Important:** Keep both provider API keys on the backend. Never expose them through frontend environment variables or client-side requests.

#### Data Retention

The retention configuration controls the cleanup behaviour of eligible records.

```env
MATCH_RETENTION_ENABLED=false
MATCH_RETENTION_DAYS=30
MATCH_RETENTION_DRY_RUN=true
```

- The configured retention period is 30 days.
- Retention is disabled by default.
- Dry-run mode is enabled by default.
- Actual deletion requires `MATCH_RETENTION_ENABLED=true` and `MATCH_RETENTION_DRY_RUN=false`.
- Only records covered by the implemented retention logic are affected.

### 5.2 Frontend Configuration

**File:** `client/.env`

| Variable | Description | Default |
|---|---|---|
| `VITE_API_URL` | Backend REST API base URL | `http://localhost:5000/api` |
| `VITE_WS_URL` | Backend WebSocket connection URL | `ws://localhost:5000/ws` |

**Example:**

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

**Important:** Variables prefixed with `VITE_` are exposed to the frontend. Never store private API keys, database credentials or JWT secrets in frontend environment variables.

---

## 🏏 Real Cricket API Integration

WicketPulse integrates external cricket data providers to display real-world cricket match information.

The integration uses a hybrid provider architecture:

- **SportScore:** Primary cricket data provider.
- **CricketData / CricAPI v1:** Secondary cricket data provider.

### 6.1 Provider Architecture

| Provider | Role | Base URL |
|---|---|---|
| SportScore | Primary | `https://sportscore.com` |
| CricketData / CricAPI v1 | Secondary | `https://api.cricapi.com/v1` |

The cricket data integration layer handles provider responses, validation, normalization, caching and persistence.

### 6.2 Cricket Data API Endpoints

The following backend endpoints expose cricket information to the frontend.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/cricket/live` | Retrieves live cricket matches |
| GET | `/api/cricket/fixtures?offset=0` | Retrieves cricket fixtures |
| GET | `/api/cricket/matches/:id` | Retrieves match details |
| GET | `/api/cricket/matches/:id/scorecard` | Retrieves match scorecard |
| GET | `/api/cricket/matches/:id/ball-by-ball` | Retrieves ball-by-ball information |
| GET | `/api/cricket/teams?q=` | Searches cricket teams |
| GET | `/api/cricket/players/:id` | Retrieves player information |
| GET | `/api/cricket/series?offset=0` | Retrieves cricket series |
| GET | `/api/cricket/data-health` | Retrieves provider health and quota information |

### 6.3 Testing Cricket API Endpoints

Start the backend before testing these endpoints.

You can use a browser, Postman or PowerShell.

**Example – Retrieve Live Matches:**

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/cricket/live"
```

**Example – Retrieve Fixtures:**

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/cricket/fixtures?offset=0"
```

**Example – Retrieve Cricket Data Health:**

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/cricket/data-health"
```

For endpoints requiring a specific match ID, replace `:id` with an actual match identifier returned by the cricket data API.

### 6.4 Understanding Provider Availability

External cricket APIs may occasionally become unavailable because of:

- API quota exhaustion.
- Temporary provider downtime.
- Network connectivity problems.
- Missing API credentials.
- Unsupported match information.
- Provider-specific data limitations.

WicketPulse handles these situations through its cricket data integration layer.

When provider data is unavailable:

- The application can use the last verified real match data where available.
- The source state can be reported as `API_UNAVAILABLE`.
- Missing real match information is not replaced with fabricated deliveries.
- The Demo Simulator continues independently.

### 6.5 Real Matches and Demo Simulator Isolation

WicketPulse maintains a strict separation between real matches and simulator matches.

| Match Type | Data Source | Simulator |
|---|---|---|
| Demo Match | Internal simulator | Enabled for authorized simulator operations |
| Real Match | External cricket provider | Disabled |

Real API matches use `sourceType: "REAL_API"`.

The Demo Match uses `sourceType: "SIMULATOR"`.

The simulator refuses to advance a real match and returns:

`REAL_MATCH_SIMULATION_FORBIDDEN`

with HTTP `409 Conflict`.

This prevents simulated scores and deliveries from being presented as real match information.

### 6.6 Ball-by-Ball Data Availability

Not every external cricket provider supplies ball-by-ball information for every match.

When delivery information is unavailable, WicketPulse returns an unavailable response instead of generating fake deliveries.

Example:

```json
{
  "available": false,
  "message": "Ball-by-ball data unavailable for this match.",
  "balls": []
}
```

### 6.7 Provider Health Monitoring

Use the following endpoint to inspect external cricket data provider health:

`http://localhost:5000/api/cricket/data-health`

It provides information about:

- Provider health.
- Current source state.
- Provider latency.
- Quota usage counters.

This is useful when troubleshooting external cricket data synchronization.

---

## 🧪 Testing & Verification

After setting up WicketPulse, follow these steps to verify the main application features.

### 1. Verify Backend

Run:

```powershell
npm run health
```

Confirm that the backend health endpoint responds successfully.

### 2. Verify Database Connectivity

Open:

`http://localhost:5000/api/health/ready`

Check that MongoDB is ready before testing database-dependent features.

### 3. Verify Demo Simulator

1. Open the frontend.
2. Navigate to Matches.
3. Open `WICKETPULSE DEMO · LIVE SIMULATOR`.
4. Open the Match Centre.
5. Test automatic and manual ball generation.
6. Verify scoreboard and scorecard updates.

### 4. Verify Real Cricket Data

1. Open the Matches section.
2. Browse available real matches.
3. Open a real match.
4. Check its scoreboard and available match information.
5. Test the cricket data health endpoint if provider information is unavailable.

### 5. Verify TypeScript and Build

Run:

```powershell
npm run typecheck
npm test
npm run build
```

These commands help verify TypeScript correctness, backend tests and production build output.

---

## 🔧 Troubleshooting

Common development issues and their solutions are listed below.

### 1. Port Already in Use (`EADDRINUSE`)

**Problem:** The backend or frontend cannot start because another process is already using port `5000` or `5173`.

**Solution:**

Find the process using the port:

```powershell
Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue |
Select-Object OwningProcess
```

Replace `5000` with `5173` when checking the frontend port.

Stop the process using its PID:

```powershell
Stop-Process -Id <PID> -Force
```

Then restart the application.

### 2. CORS Error from Frontend

**Problem:** The browser blocks frontend requests because the backend does not allow the frontend's origin.

**Solution:**

Check `CLIENT_URL` in `server/.env`.

For local development:

```env
CLIENT_URL=http://localhost:5173
```

Make sure:

- The origin matches the frontend URL exactly.
- The protocol is correct (`http` or `https`).
- The port is correct.
- There is no trailing slash.

Restart the backend after changing the configuration.

### 3. MongoDB Connection Shows `unconfigured` or `not_ready`

**Problem:** The backend cannot establish a MongoDB connection.

**Solution:**

1. Verify that `server/.env` exists.
2. Check that `MONGODB_URI` is configured correctly.
3. Confirm that the URI starts with `mongodb://` or `mongodb+srv://`.
4. Open MongoDB Atlas.
5. Under **Network Access**, allow your current IP address.
6. Verify the database user's credentials.
7. Restart the backend.

**Health Check:**

`http://localhost:5000/api/health/ready`

A successful MongoDB connection should return HTTP `200`.

### 4. PowerShell `curl` Alias Issues

**Problem:** In Windows PowerShell 5.1, `curl` is an alias for `Invoke-WebRequest`, which may behave differently from the standard curl command.

**Solutions:**

Use the project's health script:

```powershell
npm run health
```

Or explicitly use the curl executable:

```powershell
curl.exe http://localhost:5000/api/health
```

### 5. Cricket API Returns No Matches

**Possible Causes:**

- No live matches are currently available.
- Provider coverage is limited.
- The provider is temporarily unavailable.
- API credentials or configuration are incorrect.
- Provider quota has been exhausted.

**Solution:**

1. Check `SPORTSCORE_BASE_URL` and `CRICKETDATA_BASE_URL`.
2. Verify the API key configuration where required.
3. Confirm `CRICKET_SYNC_ENABLED` is enabled.
4. Open `/api/cricket/data-health`.
5. Check backend logs for provider errors.
6. Retry when the provider becomes available.

**Important:** An empty live-match response does not necessarily indicate that the integration is broken. The provider may simply have no live matches available.

### 6. Cricket API Quota Exhausted

**Problem:** The external provider has reached its request limit.

**Solution:**

- Check provider health and quota information.
- Avoid unnecessary repeated requests.
- Allow the configured caching layer to reduce repeated provider calls.
- Wait for the provider quota to become available again.
- Continue using the Demo Simulator to explore live match functionality.

### 7. Real Match Ball-by-Ball Information Unavailable

**Problem:** A real match displays its scoreboard but does not show delivery-by-delivery information.

**Explanation:**

Some external providers do not supply ball-by-ball information for every match.

**Solution:**

- Check the match's available scorecard information.
- Verify the provider response.
- Check the backend data health endpoint.
- Use the Demo Simulator to explore complete simulated ball-by-ball functionality.

WicketPulse does not generate fake deliveries for real matches.

### 8. Real Match Simulator Controls Are Disabled

**Problem:** Simulator controls are unavailable for a selected match.

**Explanation:**

This is expected behaviour for real API matches.

Simulator operations are restricted to authorized simulator matches. Real matches cannot be advanced using the demo simulator.

---

## 🔄 Development Workflow Summary

For everyday development, follow this simple workflow:

1. Open the WicketPulse project in VS Code.
2. Start the backend and frontend using `npm run dev`.
3. Verify the backend using `npm run health`.
4. Check database readiness.
5. Explore the Demo Simulator and real cricket matches.
6. Make your code changes.
7. Run `npm run typecheck` to validate TypeScript.
8. Run `npm test` to execute backend tests.
9. Run `npm run build` to verify production builds.

---

**WicketPulse — Every Ball. Every Moment. Every Pulse. ⚡**
