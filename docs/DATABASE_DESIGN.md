# Database Design — WicketPulse

> MongoDB Atlas (Mongoose). No collections are written or migrated in Phase 1.

## Design Principles
1. **String `_id` for matches** so the mandatory `"demo"` match ID works cleanly without Mongoose `ObjectId` cast errors.
2. **Separate `ball_events` collection** rather than embedding an unbounded array inside `matches` (protects Atlas M0 document size and performance).
3. **Monotonic `seq` per match** that never resets across `"demo"` 5-over cycles, keeping `?since=<seq>` replay always consistent.
4. **Database-enforced invariants** using unique compound indexes for duplicate prediction prevention, idempotent over settlement, and ball sequence uniqueness.

## Planned Collections (Phases 2–6)

| Collection | `_id` | Key Fields | Indexes |
|---|---|---|---|
| `users` | `ObjectId` | `name`, `email` (lowercase), `passwordHash`, `role` (`"fan" \| "admin"`), `createdAt` | Unique `{ email: 1 }` |
| `matches` | `String` (`"demo"`, etc.) | `title`, `format`, `oversLimit` (`5` for `"demo"`), `status`, `cycle` (int, starts at `1`), `teams[]`, `currentInnings`, `innings[]`, `seq`, `version`, `simulator`, `result`, `archivedResults[]` | `{ status: 1 }` |
| `ball_events` | `ObjectId` | `matchId` (String), `cycle`, `seq`, `innings`, `over` (1-based), `ballInOver`, `isLegalDelivery`, `runsBat`, `extraType`, `runsExtra`, `runsTotal`, `wicket`, `scoreAfter`, `commentary`, `commentaryStatus` (`pending \| ready`), `commentarySource` (`gemini \| groq \| fallback`), `isAiGenerated` (boolean), `createdAt` | Unique `{ matchId: 1, seq: 1 }`; Stats `{ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }` |
| `predictions` | `ObjectId` | `matchId`, `cycle`, `innings`, `over` (1-based), `userId`, `userName`, `bucket` (`"0-5" \| "6-10" \| "11+"`), `actualRuns`, `actualBucket`, `pointsAwarded` (`0 \| 3 \| 10`), `outcome`, `settledAt`, `createdAt` | Unique `{ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }` |
| `over_settlements` | `ObjectId` | `matchId`, `cycle`, `innings`, `over`, `actualRuns`, `actualBucket`, `settledAt` | Unique `{ matchId: 1, cycle: 1, innings: 1, over: 1 }` |
| `leaderboard_entries` | `ObjectId` | `matchId`, `userId`, `userName`, `points`, `exactCount`, `adjacentCount`, `totalPredictions`, `updatedAt` | Unique `{ matchId: 1, userId: 1 }`; Sort `{ matchId: 1, points: -1, exactCount: -1, updatedAt: 1 }` |
| `chat_messages` | `ObjectId` | `matchId`, `userId`, `userName`, `role`, `message` (mapped from `{ text }`), `moderationProvider` (`gemini \| groq`), `createdAt` | `{ matchId: 1, createdAt: -1 }`; optional TTL (30d) |
| `ai_cache` | `ObjectId` | `cacheKey`, `kind`, `response`, `provider`, `expiresAt` | Unique `{ cacheKey: 1 }`; TTL `{ expiresAt: 1 }, expireAfterSeconds: 0` |
