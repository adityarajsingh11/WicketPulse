# Database Design — WicketPulse

> MongoDB Atlas (Mongoose 8). Phases 2–3 implement `User`, `Match` (with scorecard & simulator lease fields), and `BallEvent` models with explicit indexes; Phases 4–6 collections remain planned.

## Design Principles
1. **String `_id` for matches** so the mandatory `"demo"` match ID works cleanly without Mongoose `ObjectId` cast errors.
2. **Separate `ball_events` collection** rather than embedding an unbounded array inside `matches` (protects Atlas M0 document size and performance).
3. **Monotonic `seq` per match** that never resets across `"demo"` 5-over cycles, keeping `?since=<seq>` replay always consistent.
4. **Database-enforced invariants** using unique compound indexes for duplicate prediction prevention, idempotent over settlement, and ball sequence uniqueness.

## Implemented Collections (Phases 2–5)

| Collection | `_id` | Key Fields | Indexes |
|---|---|---|---|
| `users` | `ObjectId` | `name` (2–80), `email` (lowercase, trimmed), `passwordHash` (`select: false`, bcrypt), `role` (`"fan" \| "admin"`, default `"fan"`), `createdAt`, `updatedAt` | **Unique** `{ email: 1 }` |
| `matches` | `String` (`"demo"`, slug, etc.) | `title`, `format` (`T5\|T20\|ODI\|CUSTOM`), `oversLimit` (1–50), `status`, `venue`, `startTime`, `predictionDeadline`, `isDemo`, `cycle`, `teams[2]`, `toss`, `currentInnings` (1\|2), `innings[]`, `seq`, `version`, `resultText`, `simulator`, `createdBy`, timestamps | `{ status: 1 }`; `{ status: 1, startTime: -1 }` |
| `ball_events` | `ObjectId` | `matchId`, `seq`, `cycle`, `innings`, `over` (1-based), `ballInOver`, `isLegalDelivery`, `runsBat`, `runsExtra`, `extraType`, `runsTotal`, `wicket`, `score`, `batter`, `bowler`, `commentary`, `commentaryStatus`, `commentarySource`, `isAiGenerated`, `ts` | **Unique** `{ matchId: 1, seq: 1 }`; `{ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }` |
| `predictions` | `ObjectId` | `matchId`, `cycle`, `isDemo`, `userId`, `userName`, `type` (`MATCH_WINNER\|TOSS_WINNER\|FIRST_INNINGS_SCORE`), `value`, `status` (`PENDING\|WON\|LOST\|VOID`), `pointsAwarded`, `actualValue`, `settledAt`, timestamps | **Unique** `{ matchId: 1, userId: 1, type: 1, cycle: 1 }`; `{ matchId: 1, cycle: 1, status: 1 }`; `{ userId: 1, createdAt: -1 }`; `{ status: 1, settledAt: -1 }` |
| `prediction_settlements` | `ObjectId` | `matchId`, `cycle`, `isDemo`, `outcome` (`NORMAL\|TIE\|ABANDONED\|NO_RESULT`), `verified`, `source` (`official\|simulator`), `winnerCode`, `tossWinnerCode`, `firstInningsScore`, counts, `totalPointsAwarded`, `settledBy`, `settledAt` | **Unique** `{ matchId: 1, cycle: 1 }` |
| `chat_messages` | `ObjectId` | `matchId`, `userId`, `userName`, `role`, `text` (max 300), `clientMessageId`, `createdAt` | `{ matchId: 1, createdAt: -1 }`; Partial unique `{ matchId: 1, userId: 1, clientMessageId: 1 }` |
| `user_achievements` | `ObjectId` | `userId`, `code`, `title`, `description`, `awardedAt` | **Unique** `{ userId: 1, code: 1 }` |

**Admin Provisioning:** Public signup (`POST /api/auth/signup`) always writes `role: "fan"`. Admins are provisioned exclusively via the trusted script `npm --prefix server run seed:admin` using `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from `server/.env`.

## Planned Collections (Phases 4–6)

| Collection | `_id` | Key Fields | Indexes |
|---|---|---|---|
| `predictions` | `ObjectId` | `matchId`, `cycle`, `innings`, `over` (1-based), `userId`, `userName`, `bucket` (`"0-5" \| "6-10" \| "11+"`), `actualRuns`, `actualBucket`, `pointsAwarded` (`0 \| 3 \| 10`), `outcome`, `settledAt`, `createdAt` | Unique `{ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }` |
| `over_settlements` | `ObjectId` | `matchId`, `cycle`, `innings`, `over`, `actualRuns`, `actualBucket`, `settledAt` | Unique `{ matchId: 1, cycle: 1, innings: 1, over: 1 }` |
| `leaderboard_entries` | `ObjectId` | `matchId`, `userId`, `userName`, `points`, `exactCount`, `adjacentCount`, `totalPredictions`, `updatedAt` | Unique `{ matchId: 1, userId: 1 }`; Sort `{ matchId: 1, points: -1, exactCount: -1, updatedAt: 1 }` |
| `chat_messages` | `ObjectId` | `matchId`, `userId`, `userName`, `role`, `message` (mapped from `{ text }`), `moderationProvider` (`gemini \| groq`), `createdAt` | `{ matchId: 1, createdAt: -1 }`; optional TTL (30d) |
| `ai_cache` | `ObjectId` | `cacheKey`, `kind`, `response`, `provider`, `expiresAt` | Unique `{ cacheKey: 1 }`; TTL `{ expiresAt: 1 }, expireAfterSeconds: 0` |
# 🗄️ Database Design — WicketPulse

This document describes the database structure, collections, fields, indexes and data integrity rules used by WicketPulse.

**Database:** MongoDB Atlas  
**ODM:** Mongoose 8

The database design supports user authentication, cricket match management, ball-by-ball events, predictions, leaderboards and fan interactions.

> **Implementation Status:** The `User`, `Match` and `BallEvent` models were implemented during Phases 2–3. Additional collections and features are documented according to their implementation status below.

---

## 📑 Table of Contents

1. [Design Principles](#1-design-principles)
2. [Implemented Collections](#2-implemented-collections)
3. [Admin Provisioning](#3-admin-provisioning)
4. [Planned Collections](#4-planned-collections)
5. [Indexing Strategy](#5-indexing-strategy)

---

## 1. Design Principles

WicketPulse follows these database design principles to maintain data consistency, performance and reliable real-time match updates.

### 1.1 String-Based Match IDs

Match documents use a string `_id` instead of MongoDB's default `ObjectId`.

**Why?**

- Supports the mandatory `"demo"` match ID directly.
- Allows readable match identifiers and slugs.
- Avoids Mongoose `ObjectId` casting errors for string-based match IDs.

### 1.2 Separate Ball Events Collection

Ball events are stored in a dedicated `ball_events` collection instead of embedding an unlimited array inside match documents.

**Benefits:**

- Prevents unbounded growth of match documents.
- Protects against MongoDB Atlas M0 document-size limitations.
- Improves query performance for ball-by-ball history.
- Makes event retrieval and sequence-based replay easier.

### 1.3 Monotonic Sequence Numbers

Every ball event has a monotonically increasing `seq` value within its match.

**Important behaviour:**

- Sequence numbers never reset between `"demo"` match cycles.
- Each new ball receives a higher sequence number.
- Clients can request missed events using `?since=<seq>`.
- This keeps WebSocket replay consistent across demo cycles.

### 1.4 Database-Enforced Data Integrity

Unique compound indexes are used to prevent duplicate records and maintain important database invariants.

These include:

- Duplicate prediction prevention.
- Idempotent prediction settlement.
- Unique ball sequence numbers within a match.
- Duplicate user achievement prevention.

---

## 2. Implemented Collections

The following collections are documented as implemented in Phases 2–5.

### 2.1 Collection Overview

| Collection | `_id` Type | Primary Purpose |
|---|---|---|
| `users` | `ObjectId` | User accounts and authentication |
| `matches` | `String` | Match information, scorecards and simulator state |
| `ball_events` | `ObjectId` | Ball-by-ball match events |
| `predictions` | `ObjectId` | User match predictions |
| `prediction_settlements` | `ObjectId` | Verified prediction settlement records |
| `chat_messages` | `ObjectId` | Match chat messages |
| `user_achievements` | `ObjectId` | User achievements |

### 2.2 Users Collection

**Collection:** `users`

**Purpose:** Stores registered user accounts and authentication information.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique user identifier |
| `name` | String, 2–80 characters | User's display name |
| `email` | String, lowercase and trimmed | User's email address |
| `passwordHash` | String, `select: false` | Bcrypt-hashed password |
| `role` | `"fan" \| "admin"` | User role; defaults to `"fan"` |
| `createdAt` | Date | Account creation timestamp |
| `updatedAt` | Date | Last account update timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ email: 1 }` | Unique | Prevents duplicate email addresses |

**Important:** The password is stored as a hash, not as plain text. The `passwordHash` field is excluded from normal Mongoose query results using `select: false`.

### 2.3 Matches Collection

**Collection:** `matches`

**Purpose:** Stores match information, team details, scorecards, innings data and simulator state.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | String | Match identifier, such as `"demo"` or a slug |
| `title` | String | Match title |
| `format` | `T5 \| T20 \| ODI \| CUSTOM` | Match format |
| `oversLimit` | Number, 1–50 | Maximum overs |
| `status` | String | Current match status |
| `venue` | String | Match venue |
| `startTime` | Date | Scheduled start time |
| `predictionDeadline` | Date | Prediction deadline |
| `isDemo` | Boolean | Indicates whether the match is a demo |
| `cycle` | Number | Current demo or match cycle |
| `teams` | Array of 2 teams | Participating teams |
| `toss` | Object | Toss information |
| `currentInnings` | `1 \| 2` | Currently active innings |
| `innings` | Array | Innings and scorecard information |
| `seq` | Number | Latest match event sequence number |
| `version` | Number | Match version |
| `resultText` | String | Match result description |
| `simulator` | Object | Simulator and lease information |
| `createdBy` | User reference | User who created the match |
| Timestamps | Date fields | Creation and update timestamps |

**Indexes:**

| Index | Purpose |
|---|---|
| `{ status: 1 }` | Filters matches by status |
| `{ status: 1, startTime: -1 }` | Supports status-based match queries and start-time sorting |

### 2.4 Ball Events Collection

**Collection:** `ball_events`

**Purpose:** Stores individual delivery events separately from match documents.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique ball event identifier |
| `matchId` | String | Associated match ID |
| `seq` | Number | Monotonically increasing event sequence |
| `cycle` | Number | Match cycle |
| `innings` | Number | Innings number |
| `over` | Number, 1-based | Over number |
| `ballInOver` | Number | Delivery position within the over |
| `isLegalDelivery` | Boolean | Whether the delivery counts as legal |
| `runsBat` | Number | Runs scored by the batter |
| `runsExtra` | Number | Extra runs |
| `extraType` | String | Type of extra delivery |
| `runsTotal` | Number | Total runs from the delivery |
| `wicket` | Object / Null | Wicket information |
| `score` | Object | Updated match score |
| `batter` | String | Batter involved |
| `bowler` | String | Bowler involved |
| `commentary` | String / Null | Ball commentary |
| `commentaryStatus` | String | Commentary generation status |
| `commentarySource` | String / Null | Commentary provider |
| `isAiGenerated` | Boolean | Whether commentary is AI-generated |
| `ts` | Date | Event timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, seq: 1 }` | Unique | Prevents duplicate sequence numbers within a match |
| `{ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }` | Compound | Supports match, cycle, innings and over-based event queries |

### 2.5 Predictions Collection

**Collection:** `predictions`

**Purpose:** Stores user predictions for match outcomes.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique prediction identifier |
| `matchId` | String | Associated match ID |
| `cycle` | Number | Match cycle |
| `isDemo` | Boolean | Indicates demo match prediction |
| `userId` | User reference | User who submitted the prediction |
| `userName` | String | User display name |
| `type` | `MATCH_WINNER \| TOSS_WINNER \| FIRST_INNINGS_SCORE` | Prediction category |
| `value` | String / Number | Predicted value |
| `status` | `PENDING \| WON \| LOST \| VOID` | Prediction status |
| `pointsAwarded` | Number | Points awarded |
| `actualValue` | String / Number | Actual match outcome |
| `settledAt` | Date | Prediction settlement timestamp |
| Timestamps | Date fields | Creation and update timestamps |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, userId: 1, type: 1, cycle: 1 }` | Unique | Prevents duplicate predictions for the same match, user, type and cycle |
| `{ matchId: 1, cycle: 1, status: 1 }` | Compound | Retrieves predictions by match, cycle and status |
| `{ userId: 1, createdAt: -1 }` | Compound | Retrieves a user's recent predictions |
| `{ status: 1, settledAt: -1 }` | Compound | Supports settlement-related queries |

### 2.6 Prediction Settlements Collection

**Collection:** `prediction_settlements`

**Purpose:** Stores verified match outcomes and prediction settlement information.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique settlement identifier |
| `matchId` | String | Associated match ID |
| `cycle` | Number | Match cycle |
| `isDemo` | Boolean | Indicates demo match settlement |
| `outcome` | `NORMAL \| TIE \| ABANDONED \| NO_RESULT` | Match outcome category |
| `verified` | Boolean | Indicates whether the result is verified |
| `source` | `official \| simulator` | Result source |
| `winnerCode` | String | Winning team code |
| `tossWinnerCode` | String | Toss-winning team code |
| `firstInningsScore` | Number | First innings score |
| Counts | Numeric fields | Settlement counts |
| `totalPointsAwarded` | Number | Total points distributed |
| `settledBy` | User reference | Administrator who settled predictions |
| `settledAt` | Date | Settlement timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, cycle: 1 }` | Unique | Prevents duplicate settlements for the same match cycle |

### 2.7 Chat Messages Collection

**Collection:** `chat_messages`

**Purpose:** Stores messages sent by users in match-specific chat rooms.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique message identifier |
| `matchId` | String | Associated match ID |
| `userId` | User reference | Message sender |
| `userName` | String | Sender's display name |
| `role` | String | Sender's role |
| `text` | String, maximum 300 characters | Message content |
| `clientMessageId` | String | Optional client-generated message identifier |
| `createdAt` | Date | Message creation timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, createdAt: -1 }` | Compound | Retrieves recent messages for a match |
| `{ matchId: 1, userId: 1, clientMessageId: 1 }` | Partial Unique | Prevents duplicate client messages when the optional ID is present |

### 2.8 User Achievements Collection

**Collection:** `user_achievements`

**Purpose:** Stores achievements awarded to users.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique achievement record ID |
| `userId` | User reference | Associated user |
| `code` | String | Achievement identifier |
| `title` | String | Achievement title |
| `description` | String | Achievement description |
| `awardedAt` | Date | Achievement award timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ userId: 1, code: 1 }` | Unique | Prevents the same achievement from being awarded twice to a user |

---

## 3. Admin Provisioning

WicketPulse does not allow users to register themselves as administrators through public signup.

### Public Signup

**Endpoint:** `POST /api/auth/signup`

- Always assigns `role: "fan"`.
- Any client-provided `role` field is stripped or ignored.
- Users cannot promote their own accounts to administrator.

### Trusted Admin Seed Script

Administrators are provisioned exclusively through the trusted server-side seed script.

**Command:**

```bash
npm --prefix server run seed:admin
```

**Required Environment Variables:**

```env
ADMIN_NAME=Your Admin Name
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_password
```

These variables must be configured in `server/.env`.

**Security Note:** Never commit admin credentials or environment files to GitHub.

---

## 4. Planned Collections

The following collection designs are documented for the planned Phases 4–6 functionality.

### 4.1 Planned Collection Overview

| Collection | `_id` Type | Primary Purpose |
|---|---|---|
| `predictions` | `ObjectId` | Over-level prediction records |
| `over_settlements` | `ObjectId` | Settled over prediction results |
| `leaderboard_entries` | `ObjectId` | Match leaderboard records |
| `chat_messages` | `ObjectId` | Moderated chat message records |
| `ai_cache` | `ObjectId` | Cached AI responses |

### 4.2 Over Predictions Collection

**Collection:** `predictions`

**Purpose:** Stores user predictions for runs scored in a specific over.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique prediction identifier |
| `matchId` | String | Associated match ID |
| `cycle` | Number | Match cycle |
| `innings` | Number | Innings number |
| `over` | Number, 1-based | Over number |
| `userId` | User reference | User who submitted the prediction |
| `userName` | String | User display name |
| `bucket` | `"0-5" \| "6-10" \| "11+"` | Predicted runs bucket |
| `actualRuns` | Number | Actual runs scored |
| `actualBucket` | String | Actual runs bucket |
| `pointsAwarded` | `0 \| 3 \| 10` | Points awarded |
| `outcome` | String | Prediction outcome |
| `settledAt` | Date | Settlement timestamp |
| `createdAt` | Date | Prediction creation timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }` | Unique | Prevents duplicate over predictions by the same user |

### 4.3 Over Settlements Collection

**Collection:** `over_settlements`

**Purpose:** Stores the actual result of an over and its settlement information.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique settlement identifier |
| `matchId` | String | Associated match ID |
| `cycle` | Number | Match cycle |
| `innings` | Number | Innings number |
| `over` | Number | Over number |
| `actualRuns` | Number | Actual runs scored in the over |
| `actualBucket` | String | Actual runs bucket |
| `settledAt` | Date | Settlement timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, cycle: 1, innings: 1, over: 1 }` | Unique | Prevents duplicate settlements for the same over |

### 4.4 Leaderboard Entries Collection

**Collection:** `leaderboard_entries`

**Purpose:** Stores leaderboard statistics for users participating in a match.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique leaderboard record ID |
| `matchId` | String | Associated match ID |
| `userId` | User reference | Associated user |
| `userName` | String | User display name |
| `points` | Number | Total points |
| `exactCount` | Number | Number of exact predictions |
| `adjacentCount` | Number | Number of adjacent predictions |
| `totalPredictions` | Number | Total predictions submitted |
| `updatedAt` | Date | Last leaderboard update |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, userId: 1 }` | Unique | Prevents duplicate leaderboard records for a user in a match |
| `{ matchId: 1, points: -1, exactCount: -1, updatedAt: 1 }` | Compound | Supports leaderboard ranking and sorting |

### 4.5 Planned Chat Messages Collection

**Collection:** `chat_messages`

**Purpose:** Documents the planned moderated chat message structure with AI moderation provider information.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique message identifier |
| `matchId` | String | Associated match ID |
| `userId` | User reference | Message sender |
| `userName` | String | Sender's display name |
| `role` | String | Sender's role |
| `message` | String | Message content, mapped from the API `{ "text" }` field |
| `moderationProvider` | `gemini \| groq` | AI moderation provider |
| `createdAt` | Date | Message creation timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ matchId: 1, createdAt: -1 }` | Compound | Retrieves recent messages for a match |
| TTL index | Optional, 30 days | Automatically removes expired chat records when configured |

### 4.6 AI Cache Collection

**Collection:** `ai_cache`

**Purpose:** Stores cached AI responses to reduce repeated provider requests and improve response efficiency.

**Document Structure:**

| Field | Type / Rules | Description |
|---|---|---|
| `_id` | `ObjectId` | Unique cache record ID |
| `cacheKey` | String | Unique cache identifier |
| `kind` | String | Type of cached AI response |
| `response` | Mixed / Object | Cached response data |
| `provider` | String | AI provider used |
| `expiresAt` | Date | Cache expiration timestamp |

**Indexes:**

| Index | Type | Purpose |
|---|---|---|
| `{ cacheKey: 1 }` | Unique | Prevents duplicate cache keys |
| `{ expiresAt: 1 }` | TTL (`expireAfterSeconds: 0`) | Automatically removes expired cache records |

---

## 5. Indexing Strategy

WicketPulse uses MongoDB indexes to improve query performance and protect important data integrity rules.

### 5.1 Unique Indexes

Unique indexes prevent duplicate records in critical database operations.

| Collection | Unique Index | Purpose |
|---|---|---|
| `users` | `{ email: 1 }` | Unique email per user |
| `ball_events` | `{ matchId: 1, seq: 1 }` | Unique event sequence per match |
| `predictions` | `{ matchId: 1, userId: 1, type: 1, cycle: 1 }` | Prevents duplicate match predictions |
| `prediction_settlements` | `{ matchId: 1, cycle: 1 }` | Prevents duplicate match-cycle settlements |
| `user_achievements` | `{ userId: 1, code: 1 }` | Prevents duplicate user achievements |

### 5.2 Compound Indexes

Compound indexes support queries that filter or sort using multiple fields.

Examples include:

- Match filtering by status and start time.
- Ball event retrieval by match, cycle and innings.
- Prediction retrieval by match and status.
- User prediction history.
- Match chat history.
- Leaderboard ranking.

### 5.3 TTL Indexes

The planned `ai_cache` collection uses a TTL index on `expiresAt`.

```javascript
{
  expiresAt: 1
}
```

With:

```javascript
expireAfterSeconds: 0
```

MongoDB automatically removes expired cache records after their expiration time, subject to the TTL cleanup process.

The planned chat collection also documents an optional 30-day TTL index.

---

## 🏏 Database Design Summary

WicketPulse uses MongoDB Atlas as its primary persistent database.

The design separates match information from individual ball events, maintains sequence-based event recovery and uses compound unique indexes to protect prediction and settlement consistency.

Redis supports caching and real-time event broadcasting, while MongoDB remains the persistent source of application and match data.

**WicketPulse — Every Ball. Every Moment. Every Pulse.**