# WicketPulse

> **Every Ball. Every Moment. Every Pulse.**

An AI-powered real-time cricket match centre built as a modular MERN monorepo.

> **Current state:** Phase 7 (FINAL — UI Polish, Dark/Light/System Theme, Testing & Deployment Preparation) implemented on top of Phases 1–6. Pending final manual browser and cloud deployment verification.

## Approved Stack

- **Frontend:** React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (Recharts planned when needed)
- **Backend:** Node.js, Express 4, TypeScript (strict, NodeNext ESM), native `ws`, `ioredis` (optional Redis Pub/Sub), `@google/genai` (Gemini primary AI) + Groq backup AI, `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
- **Database:** MongoDB Atlas with Mongoose 8
- **Testing:** Vitest + Supertest
- **Planned Infrastructure:** Native WebSocket (`ws`), Redis, Google Gemini (primary AI), Groq (fallback AI)
- **Deployment Targets:** Vercel (`client/`) and Render (`server/`)

## Project Structure

```text
.
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── server/                  # Express + TypeScript REST API backend
│   ├── src/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── sockets/
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── tsconfig.test.json
├── shared/
│   └── types/index.d.ts     # Pure shared TypeScript domain & API contract types
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DESIGN.md
│   ├── DATABASE_DESIGN.md
│   └── DEVELOPMENT_GUIDE.md
├── .gitignore
├── package.json
├── README.md
└── IMPLEMENTATION_STATUS.md
```

## Prerequisites

- Node.js `>= 20.x`
- npm `>= 10.x`
- MongoDB Atlas connection string (optional for Phase 1 HTTP health checks, required for readiness and Phases 2+)

## Installation

Install dependencies in the root, backend, and frontend:

```powershell
npm install
cd server; npm install; cd ..
cd client; npm install; cd ..
```

## Environment Setup

Copy the example environment files and populate your own local values (never commit `.env` files):

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

- `server/.env`: set `MONGODB_URI`, a strong random `JWT_SECRET`, optional `REDIS_URL`, and optional `GEMINI_API_KEY` / `GROQ_API_KEY` (with configurable `GEMINI_MODEL_LIGHT`, `GEMINI_MODEL_ADVANCED`, `GROQ_MODEL_LIGHT`, `GROQ_MODEL_ADVANCED`). Leave `ADMIN_*` blank unless running `seed:admin`.
- `client/.env`: only expose public `VITE_*` variables (`VITE_API_URL`, `VITE_WS_URL`). Never put backend secrets in `client/.env`.

## Run Commands

```powershell
npm run dev           # Run backend and frontend concurrently
npm run dev:server    # Run Express backend (http://localhost:5000)
npm run dev:client    # Run Vite frontend (http://localhost:5173)
npm run health        # Verify GET http://localhost:5000/api/health
npm run typecheck     # Strict TypeScript check across server, tests and client
npm test              # Run backend Vitest + Supertest suite
npm run build         # Compile backend (server/dist) and frontend (client/dist)
npm --prefix server run seed:admin   # Trusted CLI to create/update an admin user
```

- **Documentation**

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/API_DESIGN.md](docs/API_DESIGN.md)
- [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)
- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)

## Production Deployment Preparation (Render + Vercel)

Do not deploy without verifying all environment variables and health checks:

1. **MongoDB Atlas:** Create a cluster, database user, and IP allowlist (for Render, allow Render egress or `0.0.0.0/0` with strong credentials). Copy the `mongodb+srv://...` URI to `MONGODB_URI`.
2. **Redis Cloud (Optional):** Create a free-tier Redis instance and copy the connection URI (`redis://...` or `rediss://...`) to `REDIS_URL` for multi-instance Pub/Sub and leaderboard/moderation caching.
3. **Google Gemini & Groq:** Generate server-side API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`). Default models: `gemini-3.5-flash-lite` (light), `gemini-3.6-flash` (advanced), `openai/gpt-oss-20b` (light), `openai/gpt-oss-120b` (advanced).
4. **Backend on Render (`render.yaml`):**
   - Build command: `npm install && npm --prefix server run build`
   - Start command: `npm --prefix server run start`
   - Health check path: `/api/health`
   - Required env vars: `NODE_ENV=production`, `CLIENT_URL=https://<your-vercel-domain>`, `MONGODB_URI`, `JWT_SECRET`, plus optional `REDIS_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`.
5. **Frontend on Vercel (`client/vercel.json`):**
   - Root directory: `client`
   - Build command: `npm run build`, Output directory: `dist` (SPA rewrites configured in `client/vercel.json`)
   - Public env vars only: `VITE_API_URL=https://<your-render-domain>/api`, `VITE_WS_URL=wss://<your-render-domain>/ws`
