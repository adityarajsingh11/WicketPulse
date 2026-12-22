# API Design — WicketPulse

> Mandatory evaluator endpoints MUST remain directly under `/api/*` (never moved to `/api/v1/*`).

## Implemented in Phase 1

### `GET /api/health`
Returns HTTP `200` with the **exact** body:
```json
{ "status": "ok" }
```

### `GET /api/health/ready` *(optional diagnostic endpoint)*
Returns HTTP `200` when MongoDB is connected, or HTTP `503` when MongoDB is unconfigured/disconnected. Never alters `/api/health`.

## Mandatory Planned Endpoints (Phases 2–6)

| Method | Path | Auth / Role | Required Contract |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Always creates `role: "fan"` (ignores any client-supplied role) |
| `POST` | `/api/auth/login` | Public | Authenticates `fan` or `admin` |
| `GET` | `/api/matches` | Public | Lists matches including `"demo"` |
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
