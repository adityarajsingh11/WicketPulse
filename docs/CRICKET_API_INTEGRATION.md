# 🌐 Real Cricket Data Integration — WicketPulse

WicketPulse integrates external cricket data providers to deliver real-world match information while preserving its existing live match experience and demo simulator.

The integration follows a **hybrid cricket data architecture**, using SportScore as the primary provider and CricketData / CricAPI v1 as the secondary provider. Provider responses are validated, normalized and persisted in MongoDB before being exposed to the frontend.

The integration is designed to:
- Display verified real-world cricket data without fabricating scores.
- Support multiple providers through a common data integration layer.
- Handle provider failures, quota exhaustion and temporary unavailability.
- Keep the existing `demo` simulator operational independently of external APIs.
- Preserve the existing frontend UI and WebSocket architecture.

## 📖 Table of Contents

- [🏏 Cricket Data Providers](#-cricket-data-providers)
- [⚙️ Environment Configuration](#️-environment-configuration)
- [🔌 Cricket Data API Endpoints](#-cricket-data-api-endpoints)
- [🔄 Data Integration Architecture](#-data-integration-architecture)
- [🛡️ Source Isolation & Fallback Strategy](#️-source-isolation--fallback-strategy)
- [📊 Data Validation & Synchronization](#-data-validation--synchronization)
- [🧪 Testing & Verification](#-testing--verification)

## 🏏 Cricket Data Providers

WicketPulse uses two external providers with separate responsibilities and quota-management policies.

| Provider | Role | Authentication | Free-Tier Quota | Cache TTL | Attribution |
|---|---|---|---|---|---|
| **SportScore** | Primary | Anonymous access; optional API key | ~10,000 requests / 24 hours per IP (estimated) | 60 seconds | Required: visible `Powered by SportScore` link |
| **CricketData / CricAPI v1** | Secondary | Required API key (`apikey` query parameter) | 100 hits / day hard budget | 300 seconds | None |

### Primary Provider — SportScore

- Used as the first source for live match information.
- Supports anonymous requests; an optional API key can be configured.
- Provides match information through the SportScore integration adapter.
- Requires visible attribution through a `Powered by SportScore` link.
- Uses a 60-second cache TTL to reduce unnecessary requests.

### Secondary Provider — CricketData / CricAPI v1

- Acts as the backup cricket data provider.
- Requires `CRICKETDATA_API_KEY`.
- Supports additional cricket data enrichment, including scorecard, player and series information.
- Enforces a hard daily budget of 100 API hits.
- Uses provider quota information (`info.hitsToday` and `info.hitsLimit`) to track consumption.
- Uses a 300-second cache TTL.

**Provider selection:** SportScore is attempted first for primary live match retrieval. CricketData is used as the secondary provider when required and configured.

## ⚙️ Environment Configuration

Configure the following variables in `server/.env`:

```env
# ==========================================
# PRIMARY CRICKET DATA PROVIDER
# ==========================================
SPORTSCORE_API_KEY=
SPORTSCORE_BASE_URL=https://sportscore.com

# ==========================================
# SECONDARY CRICKET DATA PROVIDER
# ==========================================
CRICKETDATA_API_KEY=
CRICKETDATA_BASE_URL=https://api.cricapi.com/v1

# ==========================================
# CRICKET DATA SYNCHRONIZATION
# ==========================================
CRICKET_SYNC_ENABLED=true
```

### Security Considerations

- API credentials remain strictly on the backend.
- Provider API keys must never be exposed through frontend environment variables.
- Credentials must not be included in API responses, logs or WebSocket messages.
- The frontend communicates with WicketPulse backend endpoints instead of accessing external providers directly.

## 🔌 Cricket Data API Endpoints

WicketPulse exposes a unified REST API under `/api/cricket/*`. These endpoints abstract the underlying provider differences and return normalized cricket data.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/cricket/live` | Retrieves live matches using the primary provider, secondary provider and verified cached fallback. |
| `GET` | `/api/cricket/fixtures?offset=0` | Retrieves upcoming and recent fixtures. |
| `GET` | `/api/cricket/matches/:id` | Retrieves match details using an internal or provider match ID. |
| `GET` | `/api/cricket/matches/:id/scorecard` | Retrieves the normalized match scorecard, with CricketData enrichment when configured. |
| `GET` | `/api/cricket/matches/:id/ball-by-ball` | Retrieves persisted ball-by-ball deliveries when available. |
| `GET` | `/api/cricket/teams?q=` | Searches cricket teams through SportScore. |
| `GET` | `/api/cricket/players/:id` | Retrieves player information through CricketData. |
| `GET` | `/api/cricket/series?offset=0` | Retrieves cricket series through CricketData. |
| `GET` | `/api/cricket/data-health` | Reports provider health, source state, latency and quota counters. |

### Ball-by-Ball Availability

Ball-by-ball information is returned only when delivery data is available and persisted.

When the requested match does not have available delivery information, the endpoint returns:

```json
{
  "available": false,
  "message": "Ball-by-ball data unavailable for this match.",
  "balls": []
}
```

This prevents the application from presenting invented delivery information as real match data.

### Player API Availability

When CricketData credentials are unavailable, the player endpoint returns a safe unsupported response (`supported: false`) instead of attempting an unauthenticated provider request.

## 🔄 Data Integration Architecture

The cricket data integration layer separates provider-specific communication from the application's internal match data model.

### Integration Components

| Component | Responsibility |
|---|---|
| `cricketData.service.ts` | Coordinates provider requests and data retrieval. |
| `cricketData.adapter.ts` | Provides a common interface for provider integrations. |
| `cricketData.normalizer.ts` | Converts provider-specific responses into the normalized WicketPulse data structure. |
| `cricketData.validator.ts` | Validates incoming cricket data before persistence. |
| `cricketData.quotaManager.ts` | Tracks and manages provider request limits. |
| `cricketData.health.ts` | Reports provider availability and integration health. |
| `cricketData.types.ts` | Defines cricket data integration types and contracts. |
| `providers/` | Contains provider-specific integration implementations. |

### Data Retrieval Flow

1. The frontend requests cricket data through a WicketPulse REST endpoint.
2. The backend Cricket Data Service receives the request.
3. SportScore is attempted as the primary provider.
4. CricketData / CricAPI is used as the secondary provider when required and available.
5. Provider responses pass through normalization and validation.
6. Validated match information is persisted or updated in MongoDB.
7. The backend returns normalized data to the frontend.
8. If external providers are unavailable, the backend can serve the last verified persisted real-match data with an appropriate unavailable status.

## 🛡️ Source Isolation & Fallback Strategy

WicketPulse maintains strict separation between real cricket matches and simulator-generated matches.

### Match Source Identification

| Match Type | Source | Description |
|---|---|---|
| Demo Match | `SIMULATOR` | Generated and controlled by the internal cricket simulator. |
| Real Match | `REAL_API` | Retrieved from an external cricket data provider. |

Real match records contain:

- `sourceType: "REAL_API"`
- `provider`
- `providerMatchId`

The database uses a partial unique index on `{ provider: 1, providerMatchId: 1 }` to prevent duplicate provider match records.

### Real Match Protection

- The `demo` match remains strictly simulator-controlled.
- Real matches cannot be modified through simulator delivery generation.
- `stepMatchSimulation()` rejects real matches with HTTP `409 REAL_MATCH_SIMULATION_FORBIDDEN`.
- Provider snapshots with an older `dataUpdatedAt` timestamp cannot overwrite newer persisted match state.
- Real match scores are never generated using demo simulator logic.

### Provider Failure Handling

When the primary provider fails, the secondary provider can be used if configured and within its quota.

When both providers are unavailable or their quotas are exhausted:

1. WicketPulse serves the last verified persisted real-match information, when available.
2. The response identifies the source state as `API_UNAVAILABLE`.
3. Previously verified data is not presented as a newly confirmed live update.
4. The demo simulator continues operating independently.
5. No fabricated real-match scores or deliveries are generated.

### Source State Indicators

| State | Meaning |
|---|---|
| `REAL_API` | Real cricket data is available from an external provider. |
| `API_UNAVAILABLE` | External providers are unavailable, and cached verified data may be served. |
| `SIMULATOR` | Match data is generated by the internal demo simulator. |

## 📊 Data Validation & Synchronization

Before provider data is persisted, WicketPulse applies validation and normalization to maintain consistency across different cricket data sources.

### Data Processing

- Provider-specific response structures are converted into a common internal format.
- Required match fields are validated before database updates.
- Provider identifiers are retained for match identification and deduplication.
- Older provider snapshots are prevented from overwriting newer persisted state.
- Existing match records are updated instead of creating duplicate provider records.
- Scorecard and delivery information are exposed only when supported by available provider data.

### Synchronization Configuration

The `CRICKET_SYNC_ENABLED` environment variable controls the cricket data synchronization feature.

When enabled, the integration can retrieve and synchronize supported external cricket data through the backend service.

When disabled, external cricket data synchronization is turned off without affecting the independent demo simulator.

## 🧪 Testing & Verification

Cricket data integration is covered by unit and integration tests.

**Test file:**

```text
server/tests/cricketDataIntegration.test.ts
```

### Testing Strategy

- Provider responses are mocked using `fetch`.
- Primary provider response handling is tested.
- Secondary provider fallback is tested.
- Provider unavailability and quota exhaustion are tested.
- Data normalization and validation are tested.
- Duplicate provider match prevention is tested.
- Stale snapshot protection is tested.
- Real match simulator protection is tested.
- Cached verified data fallback is tested.

### Run Tests

```bash
cd server
npm test
```

Tests use mocked provider responses, so running the test suite does not consume actual SportScore or CricketData API quota.

---

**WicketPulse — Every Ball. Every Moment. Every Pulse.**