# 🛠️ Development Guide — WicketPulse

This guide explains how to set up, run, test and troubleshoot WicketPulse locally on **Windows using PowerShell**.

Follow the steps below to configure the development environment and start working on the project.

---

## 📑 Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [First-Time Setup](#2-first-time-setup)
3. [Running the Application](#3-running-the-application)
4. [Development Commands](#4-development-commands)
5. [Environment Variables](#5-environment-variables)
6. [Troubleshooting](#6-troubleshooting)

---

## 1. Prerequisites

Make sure the following tools and services are available before starting development.

| Requirement | Purpose |
|---|---|
| Node.js 20+ | Runs the backend and frontend tooling |
| npm | Installs and manages dependencies |
| MongoDB Atlas or MongoDB instance | Persistent application database |
| Redis | Caching and real-time Pub/Sub broadcasting |
| Google Gemini API Key | Primary AI provider |
| Groq API Key | Backup AI provider |

**Recommended:** Use VS Code or another TypeScript-compatible code editor.

---

## 2. First-Time Setup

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

Refer to the [Environment Variables](#5-environment-variables) section for details.

**Security:** Never commit `.env` files, database credentials or private API keys to GitHub.

---

## 3. Running the Application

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

The health endpoint should return:

```json
{
  "status": "ok"
}
```

You can also open the endpoint directly:

`http://localhost:5000/api/health`

---

## 4. Development Commands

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

### Build the Application

```powershell
npm run build
```

Generates production build output:

| Application | Build Directory |
|---|---|
| Backend | `server/dist` |
| Frontend | `client/dist` |

---

## 5. Environment Variables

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

#### Important Configuration Notes

**MongoDB (`MONGODB_URI`)**

- Configure a valid MongoDB connection string.
- Supported URI formats include `mongodb://` and `mongodb+srv://`.
- MongoDB is required for persistent application data and match operations.
- If MongoDB is unconfigured or disconnected, `/api/health/ready` returns `503 Service Unavailable`.

**Redis (`REDIS_URL`)**

- Configure a valid Redis connection URL.
- Supports both `redis://` and `rediss://` connection formats.
- Redis supports caching and multi-instance Pub/Sub broadcasting.
- When Redis is unavailable, the application can use `local_fallback` mode for single-instance broadcasting.

**Simulator (`SIM_INTERVAL_MS` and `DEMO_SIM_AUTOSTART`)**

- Default simulator interval is `3000` milliseconds.
- The supported interval is capped between `500` and `3000` milliseconds.
- `DEMO_SIM_AUTOSTART=true` starts the `demo` match simulator automatically when MongoDB is connected.

**AI Providers (`GEMINI_API_KEY` and `GROQ_API_KEY`)**

- Gemini is configured as the primary AI provider.
- Groq is configured as the backup provider.
- Configure the API keys to enable the corresponding AI functionality.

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

## 6. Troubleshooting

Common development issues and their solutions are listed below.

### 6.1 Port Already in Use (`EADDRINUSE`)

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

### 6.2 CORS Error from Frontend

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

### 6.3 MongoDB Connection Shows `unconfigured` or `not_ready`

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

```text
http://localhost:5000/api/health/ready
```

A successful MongoDB connection should return HTTP `200`.

### 6.4 PowerShell `curl` Alias Issues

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

---

## 🚀 Development Workflow Summary

For everyday development, follow this simple workflow:

1. Open the WicketPulse project in VS Code.
2. Start the backend and frontend using `npm run dev`.
3. Verify the backend using `npm run health`.
4. Make your code changes.
5. Run `npm run typecheck` to validate TypeScript.
6. Run `npm test` to execute backend tests.
7. Run `npm run build` to verify production builds.

---

**WicketPulse — Every Ball. Every Moment. Every Pulse.**