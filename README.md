# WicketPulse

> **Every Ball. Every Moment. Every Pulse.**

An AI-powered real-time cricket match centre built as a modular MERN monorepo.

> **Current state:** Phase 4 (Real-time WebSocket System + Redis Pub/Sub) implemented on top of Phases 1–3. Predictions, chat moderation, and AI integrations are scheduled for Phases 5–6.

## Approved Stack

- **Frontend:** React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router, Framer Motion, Lucide React, Axios (Recharts planned when needed)
- **Backend:** Node.js, Express 4, TypeScript (strict, NodeNext ESM), native `ws`, `ioredis` (optional Redis Pub/Sub), `bcryptjs`, `jsonwebtoken`, Helmet, CORS, Morgan, Zod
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

- `server/.env`: set `MONGODB_URI`, a strong random `JWT_SECRET`, and optional `REDIS_URL` (for multi-instance WebSocket Pub/Sub fan-out; leave blank to run in single-instance local fallback mode). Optional `JWT_EXPIRES_IN` defaults to `7d`. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` only when running `npm --prefix server run seed:admin`. Leave future AI keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) blank until Phase 6.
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

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/API_DESIGN.md](docs/API_DESIGN.md)
- [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)
- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)
