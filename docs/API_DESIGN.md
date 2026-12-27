# 🔌 API Design — WicketPulse

This document describes the REST API and WebSocket protocol used by WicketPulse, including endpoint paths, authentication, request formats, response structures, validation rules and error handling.

> **Important:** Mandatory evaluator endpoints must remain directly under `/api/*`. Do not move them to `/api/v1/*`.

---

## 📖 Table of Contents

- [🩺 Health Endpoints](#-health-endpoints)
- [🔐 Authentication Endpoints](#-authentication-endpoints)
- [🏏 Match Management Endpoints](#-match-management-endpoints)
- [🎮 Cricket Engine & Live Simulator](#-cricket-engine--live-simulator)
- [🏆 Predictions, Leaderboards, Chat & Profile](#-predictions-leaderboards-chat--profile)
- [🤖 AI Intelligence Endpoints](#-ai-intelligence-endpoints)
- [🔄 WebSocket Protocol](#-websocket-protocol)
- [🌐 Real Cricket Data Integration](#-real-cricket-data-integration)
- [🧩 Additional Helper Endpoints](#-additional-helper-endpoints)

---

## 🩺 Health Endpoints

**Implementation:** Phase 1

These endpoints check whether the backend application is running and whether its database connection is ready.

### `GET /api/health`

Checks the basic health of the backend server.

**Response:** `200 OK`

The response body must have this exact structure:

```json
{
  "status": "ok"
}
```

### `GET /api/health/ready`

An optional diagnostic endpoint that checks MongoDB connectivity.

| Condition | HTTP Status |
|---|---|
| MongoDB connected | `200 OK` |
| MongoDB unconfigured or disconnected | `503 Service Unavailable` |

**Note:** This endpoint is independent of `/api/health` and must never change its response or behaviour.

---

## 🔐 Authentication Endpoints

**Implementation:** Phase 2

WicketPulse uses JWT-based authentication. Passwords are securely hashed using `bcryptjs`.

### `POST /api/auth/signup`

Registers a new user account.

**Access:** Public

**Request Body:**

```json
{
  "name": "Aditya",
  "email": "aditya@example.com",
  "password": "password123"
}
```

**Validation and Behaviour:**

- `name`, `email` and `password` are required.
- Password must contain at least 8 characters.
- Every newly registered user is assigned `role: "fan"`.
- Any client-supplied `role` field is stripped or ignored.
- Passwords are hashed using `bcryptjs` with 10 salt rounds.
- Duplicate email addresses return `409 EMAIL_ALREADY_EXISTS`.

**Success Response:** `201 Created`

```json
{
  "token": "<jwt>",
  "user": {
    "id": "...",
    "name": "Aditya",
    "email": "aditya@example.com",
    "role": "fan",
    "createdAt": "..."
  }
}
```

### `POST /api/auth/login`

Authenticates an existing user.

**Access:** Public

**Request Body:**

```json
{
  "email": "aditya@example.com",
  "password": "password123"
}
```

**Validation and Behaviour:**

- Requires a registered email and the corresponding password.
- Invalid credentials return `401 INVALID_CREDENTIALS`.

**Success Response:** `200 OK`

```json
{
  "token": "<jwt>",
  "user": {
    "id": "...",
    "name": "Aditya",
    "email": "aditya@example.com",
    "role": "...",
    "createdAt": "..."
  }
}
```

### `GET /api/auth/me`

Returns the currently authenticated user's information.

**Access:** Authenticated users

**Authorization Header:**

```http
Authorization: Bearer <token>
```

**Success Response:** `200 OK`

```json
{
  "user": {
    "id": "...",
    "name": "Aditya",
    "email": "aditya@example.com",
    "role": "...",
    "createdAt": "..."
  }
}
```

**Authentication Errors:**

Returns `401 Unauthorized` when the token is:

- Missing.
- Malformed.
- Invalid.
- Expired.

---

## 🏏 Match Management Endpoints

**Implementation:** Phase 2

These endpoints allow users to retrieve matches and administrators to create, update or delete matches.

### `GET /api/matches`

Returns the available matches.

**Access:** Public

The match list may include records synchronized from configured real cricket data providers as well as application-managed/demo matches. Provider-specific payloads are normalized by the backend before being stored and exposed through the existing match API. The response contract remains `{ "matches": [] }`; raw provider payloads are not returned directly to clients.

**Optional Query Parameter:**

```http
GET /api/matches?status=LIVE
```

Supported status values:

- `UPCOMING`
- `LIVE`
- `INNINGS_BREAK`
- `COMPLETED`

**Success Response:** `200 OK`

```json
{
  "matches": []
}
```

### `GET /api/matches/:id`

Returns details of a specific match.

**Access:** Public

**Example:**

```http
GET /api/matches/demo
```

**Validation and Behaviour:**

- Accepts a URL-safe string as the match ID.
- The `demo` match ID is supported natively.
- Invalid IDs return `400 INVALID_PARAMS`.
- Missing matches return `404 MATCH_NOT_FOUND`.

**Success Response:** `200 OK`

```json
{
  "match": {
    "...": "..."
  }
}
```

### `POST /api/matches`

Creates a new match.

**Access:** Admin only

**Authorization Header:**

```http
Authorization: Bearer <admin-jwt>
```

**Permission Rules:**

- Requires a valid JWT.
- Requires `role === "admin"`.
- Unauthenticated requests return `401`.
- Authenticated users with the `fan` role receive `403 Forbidden`.

**Request Body Fields:**

The endpoint validates the following fields:

| Field | Description |
|---|---|
| Team pair | Two distinct teams are required |
| `id` | Optional match ID |
| `title` | Match title |
| `format` | Match format |
| `oversLimit` | Maximum overs |
| `status` | Match status |
| `venue` | Match venue |
| `startTime` | Scheduled start time |
| `toss` | Toss information |
| `currentInnings` | Current innings |
| `innings` | Innings information |
| `resultText` | Match result text |

**Success Response:** `201 Created`

```json
{
  "match": {
    "...": "..."
  }
}
```

**Error:** `409 MATCH_ALREADY_EXISTS` when the supplied match ID already exists.

### `PATCH /api/matches/:id`

Updates an existing match.

**Access:** Admin only

**Authorization Header:**

```http
Authorization: Bearer <admin-jwt>
```

**Validation and Behaviour:**

- Requires administrator authentication.
- Accepts a partial update body.
- At least one field must be provided.
- Validates toss and team consistency.
- Increments the match `version` after an update.
- Returns `404 MATCH_NOT_FOUND` if the match does not exist.

**Success Response:** `200 OK`

```json
{
  "match": {
    "...": "..."
  }
}
```

### `DELETE /api/matches/:id`

Deletes an existing match.

**Access:** Admin only

**Authorization Header:**

```http
Authorization: Bearer <admin-jwt>
```

**Success Response:** `200 OK`

```json
{
  "deleted": true,
  "id": "..."
}
```

**Error:** `404 MATCH_NOT_FOUND` if the match does not exist.

---

## 🎮 Cricket Engine & Live Simulator

**Implementation:** Phase 3

These endpoints provide ball-by-ball match data and administrator controls for the demo match simulator.

The demo simulator is an application-managed source of match events and operates independently of external cricket API credentials or provider availability. It remains available for development and demonstration even when real cricket data providers are not configured. A provider outage does not automatically convert a real match into a simulated match; real-data synchronization and demo simulation remain separate flows.

### `GET /api/matches/:id/balls`

Returns ball events recorded for a match.

**Access:** Public

**Query Parameter:**

```http
GET /api/matches/demo/balls?since=10
```

| Parameter | Description |
|---|---|
| `since` | Returns events with a sequence number greater than this value |
| Default | `0` |
| Validation | Must be a non-negative integer |

Invalid query values return `400 INVALID_QUERY`.

**Success Response:** `200 OK`

The response must maintain the exact top-level structure shown below. Ball events are sorted by ascending `seq`, and only events satisfying `seq > since` are returned.

```json
{
  "balls": [
    {
      "type": "ball",
      "matchId": "demo",
      "seq": 1,
      "cycle": 1,
      "innings": 1,
      "over": 1,
      "ballInOver": 1,
      "isLegalDelivery": true,
      "runsBat": 4,
      "runsExtra": 0,
      "extraType": "NONE",
      "runsTotal": 4,
      "wicket": null,
      "score": {
        "runs": 4,
        "wickets": 0,
        "overs": "0.1",
        "legalBalls": 1
      },
      "batter": "R. Sharma",
      "bowler": "J. Bumrah",
      "commentary": null,
      "commentaryStatus": "pending",
      "commentarySource": null,
      "isAiGenerated": false,
      "ts": "..."
    }
  ]
}
```

**Error:** `404 MATCH_NOT_FOUND` if the requested match does not exist.

### `POST /api/matches/:id/simulate`

Controls the match simulator.

**Access:** Admin only

**Authorization Header:**

```http
Authorization: Bearer <admin-jwt>
```

**Optional Request Body:**

If no body is provided, the default action is one simulation step.

```json
{
  "action": "step",
  "count": 1
}
```

**Supported Actions:**

| Action | Description |
|---|---|
| `step` | Simulates a specified number of deliveries |
| `start` | Starts automatic simulation |
| `pause` | Pauses automatic simulation |
| `status` | Retrieves simulator status |

**Request Parameters:**

| Field | Validation | Description |
|---|---|---|
| `action` | `step`, `start`, `pause` or `status` | Simulator operation |
| `count` | Integer `1–30` | Number of deliveries for `step` |
| `intervalMs` | Integer `500–3000` | Automatic simulation interval; default `3000` |
| `delivery` | Optional | Explicit delivery override |

The optional `delivery` object supports:

- `runsBat`
- `extraType`
- `extraRuns`
- `wicket`

**Success Response:** `200 OK`

```json
{
  "match": {
    "...": "..."
  },
  "simulatedBalls": [],
  "simulator": {
    "matchId": "demo",
    "running": true,
    "intervalMs": 3000
  }
}
```

**Error:** `409 SIMULATOR_ALREADY_RUNNING` if another simulator instance already holds an active lease.

---

## 🏆 Predictions, Leaderboards, Chat & Profile

**Implementation:** Phase 5

This module provides match predictions, prediction settlement, leaderboards, user statistics and real-time fan chat.

### 5.1 Match Predictions

#### `GET /api/matches/:id/predictions`

Returns prediction information for a match.

**Access:** Public

**Behaviour:**

- Returns aggregate prediction counts.
- When authenticated using `Authorization: Bearer <token>`, also includes the caller's own predictions.

**Response includes:**

- `isDemo`
- `predictionDeadline`
- `locked`
- `scoringRules`
- `summaries`
- `userPredictions`

#### `POST /api/matches/:id/predictions`

Submits a prediction for a match.

**Access:** Authenticated users

**Authorization Header:**

```http
Authorization: Bearer <token>
```

**Request Body:**

```json
{
  "type": "MATCH_WINNER",
  "value": "IND"
}
```

Supported prediction types:

| Type | Description |
|---|---|
| `MATCH_WINNER` | Predict the match winner |
| `TOSS_WINNER` | Predict the toss winner |
| `FIRST_INNINGS_SCORE` | Predict the first innings score |

The `value` field accepts a string or number.

**Prediction Rules:**

- Only one prediction is allowed per `(matchId, userId, type, cycle)`.
- Users can edit their predictions before the prediction lock or deadline.
- Locked predictions cannot be modified.

**Error:** `409 PREDICTIONS_LOCKED` when the prediction period has ended or predictions are locked.

#### `POST /api/matches/:id/predictions/settle`

Settles predictions after the match result is available.

**Access:** Admin only

**Request Body:**

```json
{
  "outcome": "NORMAL",
  "verified": true,
  "source": "official",
  "winnerCode": "IND",
  "tossWinnerCode": "IND",
  "firstInningsScore": 180
}
```

**Supported Values:**

| Field | Allowed Values |
|---|---|
| `outcome` | `NORMAL`, `TIE`, `ABANDONED`, `NO_RESULT` |
| `verified` | `true` |
| `source` | `official`, `simulator` |
| `winnerCode` | Optional |
| `tossWinnerCode` | Optional |
| `firstInningsScore` | Optional |

**Settlement Rules:**

- Rejects unverified results with `400`.
- Rejects simulated results for real matches with `403`.
- Prevents duplicate settlement using `409 ALREADY_SETTLED`.
- Voids predictions for ties, abandoned matches and no-result matches.
- Invalidates Redis leaderboard caches after settlement.
- Broadcasts `prediction_settled` through WebSocket.

### 5.2 Leaderboards

#### `GET /api/matches/:id/leaderboard`

Returns the leaderboard for a specific match.

#### `GET /api/leaderboard`

Returns the global or weekly leaderboard.

**Example:**

```http
GET /api/leaderboard?scope=global&limit=50
```

**Query Parameters:**

| Parameter | Description |
|---|---|
| `scope` | `global` or `weekly` |
| `limit` | Maximum number of entries; default `50` |

**Response Structure:**

Both leaderboard endpoints return:

```json
{
  "scope": "global",
  "matchId": "...",
  "cached": true,
  "generatedAt": "...",
  "entries": [
    {
      "rank": 1,
      "userId": "...",
      "userName": "...",
      "points": 100,
      "wonCount": 10,
      "lostCount": 2,
      "totalPredictions": 12,
      "accuracy": 83.33
    }
  ]
}
```

`matchId` is applicable to the match-specific leaderboard.

### 5.3 User Profile

#### `GET /api/users/me/profile`

Returns the authenticated user's profile and prediction statistics.

**Access:** Authenticated users

**Response includes:**

| Field | Description |
|---|---|
| `user` | User information |
| `totalPoints` | Total prediction points |
| `totalPredictions` | Number of predictions |
| `wonCount` | Correct predictions |
| `lostCount` | Incorrect predictions |
| `voidCount` | Voided predictions |
| `pendingCount` | Pending predictions |
| `accuracy` | Prediction accuracy |
| `globalRank` | Global leaderboard position |
| `weeklyRank` | Weekly leaderboard position |
| `achievements` | User achievements |
| `recentPredictions` | Recent prediction history |

### 5.4 Fan Chat

#### `GET /api/matches/:id/chat`

Returns paginated chat history for a match.

**Access:** Public

**Example:**

```http
GET /api/matches/demo/chat?limit=30&before=<iso>
```

**Query Parameters:**

| Parameter | Description |
|---|---|
| `limit` | Maximum messages returned; default `30` |
| `before` | ISO timestamp used for pagination |

**Response Structure:**

```json
{
  "messages": [],
  "nextCursor": "...",
  "hasMore": true
}
```

#### `POST /api/matches/:id/chat`

Sends a message to the match chat.

**Access:** Authenticated users

**Request Body:**

```json
{
  "text": "What a great shot!",
  "clientMessageId": "optional-client-id"
}
```

The `clientMessageId` field is optional. The mandatory request contract `{ "text": "..." }` remains supported.

**Rate Limiting:**

- Maximum 5 messages per user within 10 seconds.
- Exceeding the limit returns `429 RATE_LIMITED`.

**Moderation:**

- Basic Phase 5 moderation rejects abusive or spam patterns.
- Rejected messages return `422 MODERATION_REJECTED`.
- AI-based moderation is introduced in Phase 6.

**Message Processing:**

1. The message is validated and moderated.
2. The message is persisted to MongoDB.
3. The server broadcasts the `chat` event through WebSocket and Redis Pub/Sub.

---

## 🤖 AI Intelligence Endpoints

**Implementation:** Phase 6

WicketPulse integrates Google Gemini and Groq to provide match-related answers, commentary, innings summaries and chat moderation.

### 6.1 Ask the Match

#### `POST /api/matches/:id/ask`

Allows authenticated users to ask questions about a match.

**Access:** Authenticated users (M6-B)

**Request Body:**

```json
{
  "question": "Who is the top scorer in this match?"
}
```

**Validation:**

- Minimum question length: 3 characters.
- Maximum question length: 300 characters.

**Success Response:** `200 OK`

The response must follow this exact top-level structure:

```json
{
  "answer": "..."
}
```

**AI Behaviour:**

- Answers are grounded strictly in verified statistics stored in MongoDB.
- Supported match information includes:
  - Current score.
  - Top scorer.
  - Wickets.
  - Run rate.
  - Player figures.
  - Match status.
- Safely refuses questions that cannot be answered using available verified data.

**Rate Limit:** 10 requests per user within 60 seconds. Requests exceeding this limit return `429`.

### 6.2 Innings Summaries

#### `GET /api/matches/:id/summaries`

Returns generated innings summaries for a match.

**Access:** Public (G2)

**Success Response:** `200 OK`

```json
{
  "matchId": "...",
  "summaries": [
    {
      "id": "...",
      "cycle": 1,
      "innings": 1,
      "battingCode": "IND",
      "bowlingCode": "AUS",
      "runs": 180,
      "wickets": 5,
      "overs": "20.0",
      "summary": "...",
      "highlights": [
        "...",
        "...",
        "..."
      ],
      "source": "gemini",
      "isAiGenerated": true,
      "model": "...",
      "generatedAt": "..."
    }
  ]
}
```

**Supported `source` values:**

- `gemini`
- `groq`
- `fallback`

Each summary includes three highlight items.

### 6.3 AI Commentary — WebSocket Event

AI-generated commentary is delivered through the WebSocket connection.

**Event:** `commentary`

```json
{
  "type": "commentary",
  "matchId": "...",
  "seq": 1,
  "commentary": "...",
  "commentaryStatus": "ready",
  "commentarySource": "gemini",
  "isAiGenerated": true,
  "ts": "..."
}
```

**Supported `commentarySource` values:**

- `gemini`
- `groq`
- `fallback`

### 6.4 Innings Summary — WebSocket Event

**Event:** `innings_summary`

```json
{
  "type": "innings_summary",
  "matchId": "...",
  "summary": {
    "...": "InningsAiSummary"
  },
  "ts": "..."
}
```

The `summary` object contains the innings AI summary data.

### 6.5 AI Chat Moderation Update

**Endpoint:** `POST /api/matches/:id/chat`

**Implementation:** Phase 6 moderation update (M5)

The chat moderation system combines deterministic checks with AI-based moderation.

**Moderation Flow:**

1. A deterministic pre-filter checks incoming messages.
2. Messages that pass the initial checks are evaluated using the AI moderation tier.
3. The light moderation tier uses Gemini Flash-Lite, followed by Groq GPT-OSS 20B as the backup provider.
4. Moderation verdicts are cached to reduce repeated AI requests.

**Moderation Rules:**

| Condition | Behaviour |
|---|---|
| Abusive or inappropriate message | `422 MODERATION_REJECTED` |
| Both AI providers unavailable | `503 MODERATION_UNAVAILABLE` |
| Rejected message | Never persisted or broadcast |

**Note:** The moderation system must prevent rejected messages from reaching MongoDB, WebSocket clients or Redis Pub/Sub.

---

## 🔄 WebSocket Protocol

**Implementation:** Phase 4

WicketPulse uses native WebSocket communication to deliver real-time match events to connected clients.

### 7.1 Connection Endpoint

```text
ws://<host>/ws?matchId=<matchId>&since=<sequence>[&token=<jwt>]
```

**Example:**

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

### 7.2 Connection Parameters

| Parameter | Required | Description |
|---|---|---|
| `matchId` | Yes | URL-safe match ID, such as `demo` |
| `since` | No | Sequence number from which missed events should be replayed; default `0` |
| `token` | No | JWT for authenticated connections |

**Authentication:**

- JWT can be supplied through the `token` query parameter or an `Authorization: Bearer <token>` header.
- If a token is provided, the server verifies it.
- Invalid tokens close the connection with code `1008` and `INVALID_TOKEN`.
- Expired tokens close the connection with code `1008` and `TOKEN_EXPIRED`.
- Connections without a token are allowed for public, read-only match streaming.

**Sequence Validation:**

- `since` must be a non-negative integer.
- Values greater than the current `match.seq` are safely clamped.

### 7.3 Server-to-Client Events

The server sends the following event types to connected clients.

#### `connected`

Sent when a WebSocket connection is established.

```json
{
  "type": "connected",
  "matchId": "demo",
  "match": {},
  "latestSeq": 10,
  "authenticated": true,
  "broadcastMode": "redis_pubsub",
  "ts": "..."
}
```

Supported `broadcastMode` values:

- `redis_pubsub`
- `local_fallback`

#### `ball`

Broadcasts a new ball event.

```json
{
  "type": "ball",
  "...": "BallEvent"
}
```

**Guarantees:**

- `seq` is a monotonically increasing integer.
- Ball events are persisted in MongoDB before broadcasting.

#### `replay_complete`

Indicates that missed event replay has finished.

```json
{
  "type": "replay_complete",
  "matchId": "demo",
  "sinceSeq": 0,
  "replayedCount": 10,
  "latestSeq": 10,
  "ts": "..."
}
```

#### `error`

Reports a WebSocket error.

```json
{
  "type": "error",
  "code": "...",
  "message": "...",
  "matchId": "...",
  "ts": "..."
}
```

#### `pong`

Response to a client heartbeat ping.

```json
{
  "type": "pong",
  "ts": "..."
}
```

### 7.4 Client-to-Server Events

#### `ping`

Clients send a ping message to check the connection.

```json
{
  "type": "ping"
}
```

The server responds with a `pong` event.

### 7.5 Event Replay and Recovery

WicketPulse uses sequence-based event recovery to prevent clients from missing match updates.

**Replay Process:**

1. The client connects using `matchId` and its last received sequence number (`since`).
2. The server retrieves stored ball events from MongoDB.
3. All missed events with `seq > since` are replayed in ascending order.
4. The server sends `replay_complete` after replay finishes.
5. Live events are delivered to the connected client.
6. Duplicate overlapping events are removed.
7. Missing sequence numbers are backfilled to recover gaps.

**Guarantees:**

- Missed ball events are replayed from MongoDB.
- Events are delivered in ascending sequence order during replay.
- Duplicate overlaps are deduplicated.
- Sequence gaps are backfilled.
- MongoDB remains the persistent source for event recovery.

---

## 🌐 Real Cricket Data Integration

**Implementation:** Real Cricket Data Integration

WicketPulse integrates external cricket data providers to retrieve real-world cricket information. Provider communication is handled by the backend; the frontend continues to consume WicketPulse's own normalized REST API and WebSocket contracts.

### 8.1 Configured Providers

| Provider | Role | Configuration |
|---|---|---|
| SportScore | Primary cricket data provider | `SPORTSCORE_API_KEY`, `SPORTSCORE_BASE_URL` |
| CricketData / CricAPI | Secondary cricket data provider | `CRICKETDATA_API_KEY`, `CRICKETDATA_BASE_URL` |

Provider credentials must remain on the backend and must never be exposed in frontend environment variables or API responses.

### 8.2 Backend Integration Flow

The cricket data integration service coordinates provider access and prepares external data for WicketPulse.

1. The backend checks whether cricket data synchronization is enabled.
2. The integration service accesses a configured provider according to the provider configuration and integration logic.
3. Provider responses are processed through the adapter and normalizer.
4. The validator checks normalized data before it is accepted by the application.
5. The quota manager tracks provider usage and helps enforce configured request limits.
6. Valid cricket data is synchronized into MongoDB using WicketPulse's internal match data model.
7. The application serves normalized match information through its existing match APIs.

Provider-specific response formats should not leak into the frontend contract.

### 8.3 Provider Configuration

The following environment variables configure the external cricket data integration:

```env
# Primary Cricket Data Provider
SPORTSCORE_API_KEY=
SPORTSCORE_BASE_URL=https://sportscore.com

# Secondary Cricket Data Provider
CRICKETDATA_API_KEY=
CRICKETDATA_BASE_URL=https://api.cricapi.com/v1

# Cricket Data Synchronization
CRICKET_SYNC_ENABLED=true
```

Keep API keys private and configure them only in the backend environment. Use the actual values and variable names defined by the backend environment configuration.

### 8.4 Real Data and Demo Simulator Separation

WicketPulse supports two separate match-data flows:

| Flow | Data Source | Purpose |
|---|---|---|
| Real cricket data | Configured external cricket provider(s) | Retrieve and synchronize real-world cricket match information |
| Demo match | Internal Cricket Engine and Simulator | Generate simulated ball-by-ball events for testing and demonstration |

The demo simulator does not depend on a real cricket API key. If external provider credentials are missing or a provider is unavailable, the demo match can still be operated through the simulator.

This is not an automatic conversion of a real match into a simulated match. Real match data and demo simulation remain distinct so simulated events are not presented as official live data.

### 8.5 API Contract

External provider endpoints are consumed server-side by the cricket data integration service. They are not part of the public WicketPulse REST API contract documented in this file.

Clients continue to use the existing WicketPulse endpoints, including:

- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/matches/:id/balls`

No provider-specific endpoint, credential, or raw provider response should be exposed to the client. Any future public cricket-data route must be documented here only after its actual route, access rules, request parameters, and response schema are verified in the backend implementation.

---

## 🧩 Additional Helper Endpoints

Helper endpoints can be added as the application evolves.

Examples include:

- `GET /api/auth/me`
- `GET /api/matches/:id/scorecard`
- `GET /api/matches/:id/chat` — chat history

**Important API Compatibility Rule:**

Future helper routes must remain separate from mandatory evaluator contracts.

They must never change:

- Existing mandatory endpoint paths.
- Existing request payload structures.
- Existing response payload structures.
- Existing validation requirements.
- Existing status codes and error contracts.

All mandatory endpoints must continue to be available directly under `/api/*`.

---

**WicketPulse — Every Ball. Every Moment. Every Pulse.**