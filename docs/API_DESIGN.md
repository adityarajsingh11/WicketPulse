# API Design — WicketPulse

> Mandatory evaluator endpoints MUST remain directly under `/api/*` (never moved to `/api/v1/*`).

## Implemented in Phases 1–3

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

### Cricket Engine & Live Simulator Endpoints (Phase 3)

#### `GET /api/matches/:id/balls?since=<seq>`
- Public endpoint. Query `since` must be a non-negative integer (defaults to `0`; `400 INVALID_QUERY` otherwise).
- Returns HTTP `200` with **exact** top-level structure sorted by ascending `seq` (`seq > since`):
  ```json
  { "balls": [ { "type": "ball", "matchId": "demo", "seq": 1, "cycle": 1, "innings": 1, "over": 1, "ballInOver": 1, "isLegalDelivery": true, "runsBat": 4, "runsExtra": 0, "extraType": "NONE", "runsTotal": 4, "wicket": null, "score": { "runs": 4, "wickets": 0, "overs": "0.1", "legalBalls": 1 }, "batter": "R. Sharma", "bowler": "J. Bumrah", "commentary": null, "commentaryStatus": "pending", "commentarySource": null, "isAiGenerated": false, "ts": "..." } ] }
  ```
- Returns `404 MATCH_NOT_FOUND` if match does not exist.

#### `POST /api/matches/:id/simulate` *(Admin only)*
- Protected by `Authorization: Bearer <token>` and `role === "admin"` (`401` unauth, `403` for `fan`).
- Body (optional, defaults to `{ "action": "step", "count": 1 }`):
  - `action`: `"step" | "start" | "pause" | "status"`
  - `count`: integer `1..30` (for `"step"`)
  - `intervalMs`: integer `500..3000` (for `"start"`, default `3000`)
  - `delivery`: optional explicit delivery override (`runsBat`, `extraType`, `extraRuns`, `wicket`)
- Returns `200`: `{ "match": { ... }, "simulatedBalls": [...], "simulator": { "matchId", "running", "intervalMs" } }`.
- Returns `409 SIMULATOR_ALREADY_RUNNING` if another instance holds an active lease.

### Predictions, Leaderboards, Chat & Profile (Implemented in Phase 5)

#### `GET /api/matches/:id/predictions`
- Public aggregate counts (plus caller's own predictions when authenticated via `Authorization: Bearer <token>`).
- Includes `isDemo`, `predictionDeadline`, `locked`, `scoringRules`, `summaries`, and `userPredictions`.

#### `POST /api/matches/:id/predictions` *(Auth)*
- Body: `{ "type": "MATCH_WINNER" | "TOSS_WINNER" | "FIRST_INNINGS_SCORE", "value": "..." | number }`.
- One prediction per `(matchId, userId, type, cycle)`; edits allowed only before lock/deadline (`409 PREDICTIONS_LOCKED`).

#### `POST /api/matches/:id/predictions/settle` *(Admin only)*
- Body: `{ "outcome": "NORMAL" | "TIE" | "ABANDONED" | "NO_RESULT", "verified": true, "source": "official" | "simulator", "winnerCode?", "tossWinnerCode?", "firstInningsScore?" }`.
- Rejects unverified results (`400`), rejects simulated results on real matches (`403`), prevents duplicate settlement (`409 ALREADY_SETTLED`), voids on tie/abandoned/no-result, invalidates Redis leaderboard caches, and broadcasts `prediction_settled` over WebSocket.

#### `GET /api/matches/:id/leaderboard` & `GET /api/leaderboard?scope=global|weekly&limit=50`
- Returns `{ "scope", "matchId?", "cached", "generatedAt", "entries": [{ "rank", "userId", "userName", "points", "wonCount", "lostCount", "totalPredictions", "accuracy" }] }`.

#### `GET /api/users/me/profile` *(Auth)*
- Returns `user`, `totalPoints`, `totalPredictions`, `wonCount`, `lostCount`, `voidCount`, `pendingCount`, `accuracy`, `globalRank`, `weeklyRank`, `achievements`, and `recentPredictions`.

#### `GET /api/matches/:id/chat?limit=30&before=<iso>`
- Returns paginated history `{ "messages": [...], "nextCursor", "hasMore" }`.

#### `POST /api/matches/:id/chat` *(Auth)*
- Request body: `{ "text": "...", "clientMessageId?": "..." }` (preserves exact mandatory `{ "text": "..." }` contract).
- Rate limit: **5 messages / 10 seconds per user** (`429 RATE_LIMITED`).
- Basic Phase 5 moderation: abusive/spam patterns rejected with **`422 MODERATION_REJECTED`** (AI moderation arrives in Phase 6).
- Persists to MongoDB before broadcasting `type: "chat"` over WebSocket & Redis Pub/Sub.

### AI Intelligence Endpoints (Implemented in Phase 6)

#### `POST /api/matches/:id/ask` *(Auth — M6-B)*
- Body: `{ "question": "..." }` (3–300 chars).
- Returns HTTP `200` with **exact** top-level structure: `{ "answer": "..." }`.
- Grounded strictly in verified stored MongoDB statistics (score, top scorer, wickets, run rate, player figures, match status). Refuses unanswerable questions safely. Rate limit: 10 requests / 60s per user (`429`).

#### `GET /api/matches/:id/summaries` *(Public — G2)*
- Returns `{ "matchId": "...", "summaries": [ { "id", "cycle", "innings", "battingCode", "bowlingCode", "runs", "wickets", "overs", "summary", "highlights": [3 items], "source": "gemini" | "groq" | "fallback", "isAiGenerated", "model", "generatedAt" } ] }`.

#### Phase 6 WebSocket Additions
- `commentary`: `{ "type": "commentary", "matchId", "seq", "commentary", "commentaryStatus": "ready", "commentarySource": "gemini" | "groq" | "fallback", "isAiGenerated", "ts" }`
- `innings_summary`: `{ "type": "innings_summary", "matchId", "summary": { ...InningsAiSummary }, "ts" }`

#### Chat Moderation Update (`POST /api/matches/:id/chat` — M5)
- Deterministic pre-filter + AI moderation (`light` tier: Gemini Flash-Lite -> Groq GPT-OSS 20B) with verdict caching.
- Abusive/inappropriate messages -> **`422 MODERATION_REJECTED`** (never persisted/broadcast).
- Both AI providers unavailable -> **fail closed with `503 MODERATION_UNAVAILABLE`** (never persisted/broadcast).

## WebSocket Protocol (Implemented in Phase 4)
- **Endpoint:** `ws://<host>/ws?matchId=<matchId>&since=<sequence>[&token=<jwt>]`
- **Query parameters:**
  - `matchId` (required): URL-safe match ID (e.g., `"demo"`).
  - `since` (optional, default `0`): non-negative integer sequence number. Outdated values above `match.seq` are clamped safely.
  - `token` (optional, or `Authorization: Bearer <token>`): JWT verified if provided (`INVALID_TOKEN` / `TOKEN_EXPIRED` closes `1008`). Omitting allows public read-only streaming.
- **Server → Client messages:**
  - `connected`: `{ "type": "connected", "matchId", "match", "latestSeq", "authenticated", "broadcastMode": "redis_pubsub" | "local_fallback", "ts" }`
  - `ball`: `{ ...BallEvent, "type": "ball" }` (monotonically increasing integer `seq`, persisted in MongoDB before broadcast)
  - `replay_complete`: `{ "type": "replay_complete", "matchId", "sinceSeq", "replayedCount", "latestSeq", "ts" }`
  - `error`: `{ "type": "error", "code", "message", "matchId?", "ts" }`
  - `pong`: `{ "type": "pong", "ts" }`
- **Client → Server messages:**
  - `ping`: `{ "type": "ping" }` → replies with `pong`
- **Guarantees:** Replays all missed balls (`seq > since`) from MongoDB in ascending order before live events, deduplicates overlaps, and backfills sequence gaps.

## Additional Helper Endpoints (Keep Separate)
Any future helper routes (e.g., `/api/auth/me`, `/api/matches/:id/scorecard`, `/api/matches/:id/chat` `GET` history) must never alter the paths or payload shapes of the mandatory endpoints above.
