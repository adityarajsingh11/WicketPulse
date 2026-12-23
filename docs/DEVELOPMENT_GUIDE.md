# Development Guide — WicketPulse (Windows PowerShell)

## First-Time Setup

```powershell
# 1. Verify Node.js (>= 20) and npm
node -v
npm -v

# 2. Install root, backend, and frontend dependencies (run inside each subfolder)
npm install
cd server; npm install; cd ..
cd client; npm install; cd ..

# 3. Create local .env files from examples
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

## Everyday Commands

```powershell
# Start backend (5000) and frontend (5173) together
npm run dev

# Start individually
npm run dev:server
npm run dev:client

# Check backend health endpoint (returns { "status": "ok" })
npm run health

# Run strict TypeScript typecheck (server, tests, client, vite config)
npm run typecheck

# Run backend Vitest + Supertest suite
npm test

# Build backend (server/dist) and frontend (client/dist)
npm run build
```

## Environment Variables

### Backend (`server/.env`)
- `PORT` — default `5000`
- `NODE_ENV` — `development`, `test`, or `production`
- `CLIENT_URL` — allowed CORS origin(s), comma-separated (default `http://localhost:5173`)
- `MONGODB_URI` — MongoDB Atlas URI (`mongodb+srv://...`). Leave placeholder to run Phase 1 HTTP-only mode; `/api/health/ready` will honestly return `503`.
- `JSON_BODY_LIMIT` — default `1mb`
- `REDIS_URL` — optional Redis connection URL (`redis://...` or `rediss://...`) for Phase 4 multi-instance Pub/Sub broadcasting. Leave blank to run in safe single-instance `local_fallback` mode.
- `SIM_INTERVAL_MS` — default `3000` (capped `500..3000`)
- `DEMO_SIM_AUTOSTART` — default `true` (starts `"demo"` auto-simulator when MongoDB is connected)
- Future phases only: `GEMINI_API_KEY`, `GROQ_API_KEY`

### Frontend (`client/.env`)
- `VITE_API_URL` — default `http://localhost:5000/api`
- `VITE_WS_URL` — default `ws://localhost:5000/ws` (Phase 4)

## Troubleshooting

### `EADDRINUSE` on port `5000` or `5173`
Find and stop the process holding the port in PowerShell:
```powershell
Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue | Select-Object OwningProcess
Stop-Process -Id <PID> -Force
```

### CORS error from frontend
Ensure `CLIENT_URL` in `server/.env` matches the exact origin serving the frontend (for example `http://localhost:5173`, with no trailing slash).

### MongoDB connection shows `unconfigured` or `not_ready`
- Verify `server/.env` exists and `MONGODB_URI` starts with `mongodb://` or `mongodb+srv://`.
- In MongoDB Atlas, allow your current IP under Network Access and confirm the database user credentials.

### PowerShell `curl` alias quirks
PowerShell 5.1 aliases `curl` to `Invoke-WebRequest`. Use `npm run health` or `curl.exe http://localhost:5000/api/health`.
