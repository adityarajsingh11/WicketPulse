# Real Cricket Data Integration — WicketPulse

WicketPulse integrates **SportScore** (primary) and **CricketData / CricAPI v1** (secondary) alongside the existing `demo` simulator without redesigning the UI or risking fabricated scores for real matches.

## Providers & Quota Limits

| Provider | Role | Auth | Free-Tier Quota | Cache TTL | Attribution |
|---|---|---|---|---|---|
| **SportScore** (`https://sportscore.com`) | Primary | Anonymous works; optional `SPORTSCORE_API_KEY` | ~10,000 req / 24h per IP (estimated) | `60s` | **Required:** visible `Powered by SportScore` link |
| **CricketData / CricAPI v1** (`https://api.cricapi.com/v1`) | Secondary | Required `CRICKETDATA_API_KEY` (`apikey` query param) | **100 hits / day** hard budget (`info.hitsToday` / `info.hitsLimit`) | `300s` | None |

## Environment Variables (`server/.env`)

```env
SPORTSCORE_API_KEY=
SPORTSCORE_BASE_URL=https://sportscore.com
CRICKETDATA_API_KEY=
CRICKETDATA_BASE_URL=https://api.cricapi.com/v1
CRICKET_SYNC_ENABLED=true
```

API keys are strictly server-side and never exposed to `client/` or `/api/cricket/*`.

## API Endpoints (`/api/cricket/*`)

- `GET /api/cricket/live` — Fetches, validates, normalizes, and upserts live matches (SportScore primary → CricketData secondary → cached MongoDB fallback marked `API_UNAVAILABLE`).
- `GET /api/cricket/fixtures?offset=0` — Upcoming/recent fixtures.
- `GET /api/cricket/matches/:id` — Match details by internal (`ss-*` / `cd-*`) or provider ID.
- `GET /api/cricket/matches/:id/scorecard` — Normalized scorecard (uses CricketData enrichment when configured).
- `GET /api/cricket/matches/:id/ball-by-ball` — Returns persisted deliveries, or `{ available: false, message: "Ball-by-ball data unavailable for this match.", balls: [] }`.
- `GET /api/cricket/teams?q=` — Teams search via SportScore.
- `GET /api/cricket/players/:id` — Player info via CricketData (returns safe `supported: false` when key absent).
- `GET /api/cricket/series?offset=0` — Series list via CricketData.
- `GET /api/cricket/data-health` — Provider health, source state (`REAL_API` / `API_UNAVAILABLE`), latency, and quota counters.

## Hybrid Source Isolation & Fallback

- The `demo` match remains strictly a `SIMULATOR` match.
- Real matches carry `sourceType: "REAL_API"`, `provider`, and `providerMatchId` with a partial unique index `{ provider: 1, providerMatchId: 1 }`.
- `stepMatchSimulation()` refuses real matches with HTTP `409 REAL_MATCH_SIMULATION_FORBIDDEN`.
- Stale provider snapshots (older `dataUpdatedAt`) never overwrite newer persisted state.
- When both providers fail or exhaust quota, WicketPulse serves the last verified real matches marked `API_UNAVAILABLE` and keeps the `demo` simulator running independently.

## Verification

Unit and integration tests in `server/tests/cricketDataIntegration.test.ts` use mocked `fetch` responses so running `npm test` never consumes real provider quota.
