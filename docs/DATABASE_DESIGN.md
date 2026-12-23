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
