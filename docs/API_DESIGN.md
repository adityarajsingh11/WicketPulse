# API Design — WicketPulse

> Mandatory evaluator endpoints MUST remain directly under `/api/*` (never moved to `/api/v1/*`).

## Implemented in Phase 1 & Phase 2

### Health Endpoints (Phase 1)

#### `GET /api/health`
Returns HTTP `200` with the **exact** body:
```json
{ "status": "ok" }
```

#### `GET /api/health/ready` *(optional diagnostic endpoint)*
Returns HTTP `200` when MongoDB is connected, or HTTP `503` when MongoDB is unconfigured/disconnected. Never alters `/api/health`.

### Authentication Endpoints (Phase 2)

#### `POST /api/auth/signup`
- Public endpoint. Body: `{ "name": "...", "email": "...", "password": "..." }` (password min 8 chars).
- Always assigns `role: "fan"`. Any client-supplied `role` field is stripped/ignored.
- Hashes password using `bcryptjs` (10 rounds). Duplicate email returns `409 EMAIL_ALREADY_EXISTS`.
- Returns `201`: `{ "token": "<jwt>", "user": { "id", "name", "email", "role": "fan", "createdAt" } }`.

#### `POST /api/auth/login`
- Public endpoint. Body: `{ "email": "...", "password": "..." }`.
- Invalid credentials return `401 INVALID_CREDENTIALS`.
- Returns `200`: `{ "token": "<jwt>", "user": { "id", "name", "email", "role", "createdAt" } }`.

#### `GET /api/auth/me` *(helper endpoint)*
- Protected by `Authorization: Bearer <token>`.
- Returns `200`: `{ "user": { "id", "name", "email", "role", "createdAt" } }`.
- Missing/malformed/invalid/expired token returns `401`.

### Match Management Endpoints (Phase 2)

#### `GET /api/matches`
- Public endpoint. Optional query filter `?status=UPCOMING|LIVE|INNINGS_BREAK|COMPLETED`.
- Returns `200`: `{ "matches": [...] }`.

#### `GET /api/matches/:id`
- Public endpoint. Validates URL-safe string ID (`"demo"` supported natively).
- Returns `200`: `{ "match": { ... } }`; `400 INVALID_PARAMS` for malformed ID; `404 MATCH_NOT_FOUND` if missing.

#### `POST /api/matches` *(Admin only)*
- Protected by `Authorization: Bearer <token>` and `role === "admin"` (`401` unauth, `403` for `fan`).
- Validates pair of distinct teams, optional `id`, `title`, `format`, `oversLimit`, `status`, `venue`, `startTime`, `toss`, `currentInnings`, `innings`, `resultText`.
- Returns `201`: `{ "match": { ... } }`; `409 MATCH_ALREADY_EXISTS` on duplicate ID.

#### `PATCH /api/matches/:id` *(Admin only)*
- Protected by `Authorization: Bearer <token>` and `role === "admin"`.
- Validates partial update body (at least one field required) and toss/team consistency; increments `version`.
- Returns `200`: `{ "match": { ... } }`; `404 MATCH_NOT_FOUND` if missing.

#### `DELETE /api/matches/:id` *(Admin only)*
- Protected by `Authorization: Bearer <token>` and `role === "admin"`.
- Returns `200`: `{ "deleted": true, "id": "..." }`; `404 MATCH_NOT_FOUND` if missing.

## Mandatory Planned Endpoints (Phases 3–6)

| Method | Path | Auth / Role | Required Contract |
|---|---|---|---|
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Returns **exact** top-level `{ "balls": [...] }` sorted by ascending `seq` (`seq > since`) |
| `POST` | `/api/matches/:id/predictions` | Auth | Body `{ "innings", "over", "bucket" }`. 1-based `over`. Allowed buckets: `"0-5"`, `"6-10"`, `"11+"`. One prediction per fan per over. Locks when the over starts. Scoring: **10** exact, **3** adjacent, **0** otherwise |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked leaderboard by prediction points |
| `POST` | `/api/matches/:id/chat` | Auth | Request body **exact** `{ "text": "..." }` (backend may map internally to `message`). Rate limit: **5 messages / 10 seconds per user** (`429`). AI moderation: abusive → **`422`**; both AI providers unavailable → **fail closed with `503`** (do not persist or broadcast) |
| `POST` | `/api/matches/:id/ask` | Auth | Grounded strictly in verified stored MongoDB statistics. Public response **exact** `{ "answer": "..." }` |
| `POST` | `/api/matches/:id/simulate` | **Admin only** | `401` unauthenticated, `403` for `fan` |

## WebSocket Contract (Phase 4)
- **Endpoint:** `/ws?matchId=<id>&since=<seq>`
- Every ball event MUST contain `type: "ball"` and a strictly increasing integer `seq`.
- Reconnects replay all missed balls (`seq > since`) in ascending order before any live events.
- Async commentary updates are sent with a separate event type (e.g., `type: "commentary"`) and include `isAiGenerated` (`true` for Gemini/Groq, `false` for deterministic fallback) and `commentarySource` (`"gemini" | "groq" | "fallback"`).

## Additional Helper Endpoints (Keep Separate)
Any future helper routes (e.g., `/api/auth/me`, `/api/matches/:id/scorecard`, `/api/matches/:id/chat` `GET` history) must never alter the paths or payload shapes of the mandatory endpoints above.
