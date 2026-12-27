import type {
  BallEvent,
  CricketDataHealthResponse,
  Match,
  MatchSourceType,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedScorecard,
  NormalizedSeries,
  NormalizedTeam
} from '@shared/types';
import { type CricketDataConfig, env } from '../../config/env.js';
import { BallEventModel, toPublicBallEvent } from '../../models/BallEvent.js';
import { MatchModel, toPublicMatch } from '../../models/Match.js';
import { DEMO_MATCH_ID } from '../demoFixture.js';
import { matchEventBus } from '../matchEventBus.js';
import { emitWicketNotification } from '../wicketNotificationService.js';
import { CricketDataHealthMonitor } from './cricketData.health.js';
import { buildInternalRealMatchId } from './cricketData.normalizer.js';
import {
  COMPLETED_SCORECARD_CACHE_TTL_SECONDS,
  CricketDataQuotaManager,
  DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS
} from './cricketData.quotaManager.js';
import type {
  CricketDataProvider,
  ExternalMatchSnapshot
} from './cricketData.types.js';
import { CricketDataOrgProvider } from './providers/cricketData.provider.js';
import { SportScoreProvider } from './providers/sportScore.provider.js';

export interface CricketDataServiceOptions {
  config?: CricketDataConfig;
  sportScoreProvider?: CricketDataProvider;
  cricketDataProvider?: CricketDataProvider;
  quotaManager?: CricketDataQuotaManager;
  healthMonitor?: CricketDataHealthMonitor;
}

/**
 * Orchestrates hybrid real cricket data synchronization:
 * - Primary: SportScore (anonymous free tier + optional API key)
 * - Secondary: CricketData / CricAPI v1 (100 hits/day hard budget)
 * - Preserves the `demo` simulator match untouched
 * - Never fabricates deliveries or overwrites newer real data with stale snapshots
 */
export class CricketDataService {
  public readonly quotaManager: CricketDataQuotaManager;
  public readonly healthMonitor: CricketDataHealthMonitor;
  private readonly sportScore: CricketDataProvider;
  private readonly cricketData: CricketDataProvider;
  private lastSyncAt: Date | null = null;
  private syncRunning = false;
  private readonly inFlightScorecards = new Map<string, Promise<NormalizedScorecard | null>>();

  constructor(options: CricketDataServiceOptions = {}) {
    const config = options.config ?? env.cricketData;
    this.quotaManager = options.quotaManager ?? new CricketDataQuotaManager();
    this.healthMonitor = options.healthMonitor ?? new CricketDataHealthMonitor();

    this.sportScore =
      options.sportScoreProvider ??
      new SportScoreProvider({
        baseUrl: config.sportScoreBaseUrl,
        apiKey: config.sportScoreApiKey,
        quotaManager: this.quotaManager,
        healthMonitor: this.healthMonitor
      });

    this.cricketData =
      options.cricketDataProvider ??
      new CricketDataOrgProvider({
        baseUrl: config.cricketDataBaseUrl,
        apiKey: config.cricketDataApiKey,
        quotaManager: this.quotaManager,
        healthMonitor: this.healthMonitor
      });
  }

  public setSyncRunning(running: boolean): void {
    this.syncRunning = running;
  }

  public getHealthStatus(): CricketDataHealthResponse {
    const ssSnapshot = this.healthMonitor.getSnapshot(
      'sportscore',
      this.sportScore.isConfigured(),
      this.sportScore.anonymousAccessSupported,
      this.quotaManager.getQuotaReport('sportscore')
    );
    const cdSnapshot = this.healthMonitor.getSnapshot(
      'cricketdata',
      this.cricketData.isConfigured(),
      this.cricketData.anonymousAccessSupported,
      this.quotaManager.getQuotaReport('cricketdata')
    );

    const overallSourceState: MatchSourceType =
      ssSnapshot.status !== 'unavailable' || cdSnapshot.status !== 'unavailable'
        ? 'REAL_API'
        : 'API_UNAVAILABLE';

    return {
      overallSourceState,
      providers: {
        sportscore: ssSnapshot,
        cricketdata: cdSnapshot
      },
      lastSyncAt: this.lastSyncAt ? this.lastSyncAt.toISOString() : null,
      syncRunning: this.syncRunning,
      checkedAt: new Date().toISOString()
    };
  }

  /**
   * Upserts a validated external match snapshot into MongoDB using `{ provider, providerMatchId }`.
   * Guarantees:
   * - Never overwrites `demo`
   * - Never replaces newer verified data with stale `dataUpdatedAt`
   * - Never fabricates deliveries
   */
  public async upsertExternalMatch(snapshot: ExternalMatchSnapshot): Promise<{
    match: Match;
    newBalls: BallEvent[];
  }> {
    const internalId = buildInternalRealMatchId(snapshot.provider, snapshot.providerMatchId);
    if (internalId === DEMO_MATCH_ID) {
      throw new Error('Refusing to overwrite demo simulator match with external data');
    }

    const existing = await MatchModel.findOne({
      provider: snapshot.provider,
      providerMatchId: snapshot.providerMatchId
    });

    const now = new Date();

    if (
      existing &&
      existing.dataUpdatedAt &&
      snapshot.dataUpdatedAt &&
      snapshot.dataUpdatedAt.getTime() < existing.dataUpdatedAt.getTime()
    ) {
      // Stale snapshot protection — keep existing newer state
      return { match: toPublicMatch(existing), newBalls: [] };
    }

    // Preserve verified venue / startTime / seriesName — never overwrite with empty/null provider values
    let resolvedVenue = snapshot.venue?.trim() ? snapshot.venue.trim() : existing?.venue ?? '';
    if (!resolvedVenue && snapshot.provider === 'sportscore') {
      const teamA = snapshot.teams[0]?.name ?? '';
      const teamB = snapshot.teams[1]?.name ?? '';
      if (teamA && teamB) {
        const matchedCd = await MatchModel.findOne({
          provider: 'cricketdata',
          format: snapshot.format,
          venue: { $ne: '' },
          'teams.name': { $all: [new RegExp(teamA, 'i'), new RegExp(teamB, 'i')] }
        })
          .select('venue')
          .lean();
        if (matchedCd?.venue) {
          resolvedVenue = matchedCd.venue;
        }
      }
    }
    const resolvedStartTime = snapshot.startTime ?? existing?.startTime ?? null;
    const resolvedSeriesName = snapshot.seriesName ?? existing?.seriesName ?? null;
    // Record completedAt ONCE when a match first transitions to COMPLETED (never overwritten on re-sync)
    const resolvedCompletedAt =
      snapshot.status === 'COMPLETED'
        ? existing?.completedAt ?? now
        : null;

    const savedDoc = await MatchModel.findOneAndUpdate(
      existing
        ? { _id: existing._id }
        : { provider: snapshot.provider, providerMatchId: snapshot.providerMatchId },
      {
        $set: {
          title: snapshot.title,
          format: snapshot.format,
          oversLimit: snapshot.oversLimit,
          status: snapshot.status,
          venue: resolvedVenue,
          startTime: resolvedStartTime,
          isDemo: false,
          sourceType: 'REAL_API',
          provider: snapshot.provider,
          providerMatchId: snapshot.providerMatchId,
          lastSyncedAt: now,
          ...(snapshot.dataUpdatedAt ? { dataUpdatedAt: snapshot.dataUpdatedAt } : {}),
          sourceStatus: 'ok',
          seriesName: resolvedSeriesName,
          completedAt: resolvedCompletedAt,
          teams: snapshot.teams,
          innings: snapshot.innings,
          currentInnings: snapshot.currentInnings,
          resultText: snapshot.resultText,
          coverage: snapshot.coverage,
          attribution: snapshot.attribution
        },
        $setOnInsert: {
          _id: internalId,
          cycle: 1,
          seq: 0,
          version: 0
        }
      },
      { upsert: true, new: true }
    );

    const newBalls: BallEvent[] = [];

    if (snapshot.deliveries.length > 0) {
      let maxSeq = savedDoc.seq;
      const sorted = [...snapshot.deliveries].sort((a, b) => a.seq - b.seq);

      for (const del of sorted) {
        if (del.seq <= savedDoc.seq) {
          continue;
        }
        try {
          const created = await BallEventModel.create({
            matchId: savedDoc._id,
            seq: del.seq,
            cycle: savedDoc.cycle,
            innings: del.innings,
            over: del.over,
            ballInOver: del.ballInOver,
            isLegalDelivery: del.isLegalDelivery,
            runsBat: del.runsBat,
            runsExtra: del.runsExtra,
            extraType: del.extraType,
            runsTotal: del.runsTotal,
            wicket: del.wicket,
            score: del.score,
            batter: del.batter,
            bowler: del.bowler,
            commentary: del.commentary,
            commentaryStatus: del.commentaryStatus,
            commentarySource: del.commentarySource,
            isAiGenerated: false,
            ts: new Date(del.ts)
          });

          const pubBall = toPublicBallEvent(created);
          newBalls.push(pubBall);
          maxSeq = Math.max(maxSeq, pubBall.seq);
        } catch (err) {
          if ((err as { code?: number }).code !== 11000) {
            throw err;
          }
        }
      }

      if (maxSeq > savedDoc.seq) {
        savedDoc.seq = maxSeq;
        await savedDoc.save();
      }
    }

    const publicMatch = toPublicMatch(savedDoc);

    // Emit normalized match update & any newly persisted real deliveries over existing WS bus
    matchEventBus.publishMatchUpdate(publicMatch);
    for (const ball of newBalls) {
      await matchEventBus.publishBallEvent(ball, publicMatch);
      if (ball.wicket) {
        await emitWicketNotification(publicMatch, ball);
      }
    }

    return { match: publicMatch, newBalls };
  }

  public async getLiveMatches(): Promise<{
    matches: Match[];
    sourceType: MatchSourceType;
    provider: 'sportscore' | 'cricketdata' | null;
    attribution: { label: string; url: string } | null;
  }> {
    let snapshots: ExternalMatchSnapshot[] = [];
    let usedProvider: 'sportscore' | 'cricketdata' | null = null;

    // 1. Primary: SportScore
    try {
      snapshots = await this.sportScore.getLiveMatches();
      usedProvider = 'sportscore';
    } catch {
      // 2. Secondary fallback: CricketData (only if configured and within 100/day budget)
      if (this.cricketData.isConfigured()) {
        try {
          snapshots = await this.cricketData.getLiveMatches();
          usedProvider = 'cricketdata';
        } catch {
          usedProvider = null;
        }
      }
    }

    if (usedProvider) {
      const persisted: Match[] = [];
      for (const snap of snapshots) {
        const { match } = await this.upsertExternalMatch(snap);
        persisted.push(match);
      }
      this.lastSyncAt = new Date();
      matchEventBus.publishProviderHealth(this.getHealthStatus());
      return {
        matches: persisted,
        sourceType: 'REAL_API',
        provider: usedProvider,
        attribution:
          usedProvider === 'sportscore'
            ? { label: 'Powered by SportScore', url: 'https://sportscore.com' }
            : null
      };
    }

    // 3. Both unavailable: return last verified real matches from MongoDB marked API_UNAVAILABLE
    const cachedReal = await MatchModel.find({ provider: { $ne: null } })
      .sort({ lastSyncedAt: -1 })
      .limit(50);

    matchEventBus.publishProviderHealth(this.getHealthStatus());

    return {
      matches: cachedReal.map((doc) => ({
        ...toPublicMatch(doc),
        sourceType: 'API_UNAVAILABLE',
        sourceStatus: 'unavailable'
      })),
      sourceType: 'API_UNAVAILABLE',
      provider: null,
      attribution: null
    };
  }

  public async getFixtures(offset = 0): Promise<{
    fixtures: NormalizedFixture[];
    sourceType: MatchSourceType;
    attribution: { label: string; url: string } | null;
  }> {
    try {
      const fixtures = await this.sportScore.getFixtures(offset);
      return {
        fixtures,
        sourceType: 'REAL_API',
        attribution: { label: 'Powered by SportScore', url: 'https://sportscore.com' }
      };
    } catch {
      if (this.cricketData.isConfigured()) {
        try {
          const fixtures = await this.cricketData.getFixtures(offset);
          return { fixtures, sourceType: 'REAL_API', attribution: null };
        } catch {
          // Fall through
        }
      }
      return { fixtures: [], sourceType: 'API_UNAVAILABLE', attribution: null };
    }
  }

  /**
   * Dedicated SportScore-only upcoming fixtures sync.
   * - Never calls CricketData (preserves daily free-tier budget strictly for enrichment/fallback).
   * - Persists only valid UPCOMING fixtures using stable `{ provider, providerMatchId }` keys.
   * - Never overwrites existing LIVE, INNINGS_BREAK, or COMPLETED match records.
   */
  public async syncSportScoreFixtures(offset = 0): Promise<{
    fetched: number;
    upcomingNormalized: number;
    inserted: number;
    updated: number;
    skipped: number;
  }> {
    const fixtures = await this.sportScore.getFixtures(offset);
    const upcoming = fixtures.filter((f) => f.status === 'UPCOMING');
    let inserted = 0;
    let updated = 0;
    let skipped = 0;

    for (const fixture of upcoming) {
      const internalId = buildInternalRealMatchId('sportscore', fixture.providerMatchId);
      if (internalId === DEMO_MATCH_ID) {
        skipped += 1;
        continue;
      }

      const existing = await MatchModel.findOne({
        provider: 'sportscore',
        providerMatchId: fixture.providerMatchId
      })
        .select('_id status dataUpdatedAt venue startTime seriesName')
        .lean();

      if (
        existing &&
        (existing.status === 'LIVE' ||
          existing.status === 'INNINGS_BREAK' ||
          existing.status === 'COMPLETED')
      ) {
        skipped += 1;
        continue;
      }

      const incomingUpdatedAt = fixture.dataUpdatedAt ? new Date(fixture.dataUpdatedAt) : null;
      if (
        existing?.dataUpdatedAt &&
        incomingUpdatedAt &&
        incomingUpdatedAt.getTime() < new Date(existing.dataUpdatedAt).getTime()
      ) {
        skipped += 1;
        continue;
      }

      const startTime = fixture.startTime
        ? new Date(fixture.startTime)
        : existing?.startTime ?? null;
      const resolvedVenue = fixture.venue?.trim() ? fixture.venue.trim() : existing?.venue ?? '';
      const resolvedSeriesName = fixture.seriesName ?? existing?.seriesName ?? null;
      const now = new Date();
      const oversLimit =
        fixture.format === 'TEST'
          ? null
          : fixture.format === 'T10'
            ? 10
            : fixture.format === 'T5'
              ? 5
              : fixture.format === 'ODI'
                ? 50
                : 20;

      await MatchModel.findOneAndUpdate(
        existing
          ? { _id: existing._id }
          : { provider: 'sportscore', providerMatchId: fixture.providerMatchId },
        {
          $set: {
            title: fixture.title,
            format: fixture.format,
            oversLimit,
            status: 'UPCOMING',
            venue: resolvedVenue,
            startTime,
            isDemo: false,
            sourceType: 'REAL_API',
            provider: 'sportscore',
            providerMatchId: fixture.providerMatchId,
            lastSyncedAt: now,
            ...(incomingUpdatedAt ? { dataUpdatedAt: incomingUpdatedAt } : {}),
            sourceStatus: 'ok',
            seriesName: resolvedSeriesName,
            teams: fixture.teams,
            coverage: {
              liveScores: true,
              fixtures: true,
              scorecard: false,
              ballByBall: false,
              teams: true,
              players: false,
              series: Boolean(fixture.seriesName)
            },
            attribution: fixture.attribution ?? {
              label: 'Powered by SportScore',
              url: 'https://sportscore.com'
            }
          },
          $setOnInsert: {
            _id: internalId,
            innings: [],
            currentInnings: 1,
            resultText: null,
            cycle: 1,
            seq: 0,
            version: 0
          }
        },
        { upsert: true, new: true }
      );

      if (existing) {
        updated += 1;
      } else {
        inserted += 1;
      }
    }

    return {
      fetched: fixtures.length,
      upcomingNormalized: upcoming.length,
      inserted,
      updated,
      skipped
    };
  }

  public async getMatchById(internalOrProviderId: string): Promise<Match | null> {
    const existing = await MatchModel.findById(internalOrProviderId);
    if (existing) {
      if (existing.provider === 'sportscore' && existing.providerMatchId) {
        try {
          const fresh = await this.sportScore.getMatchDetails(existing.providerMatchId);
          if (fresh) {
            return (await this.upsertExternalMatch(fresh)).match;
          }
        } catch {
          return { ...toPublicMatch(existing), sourceType: 'API_UNAVAILABLE', sourceStatus: 'unavailable' };
        }
      }
      return toPublicMatch(existing);
    }

    // Attempt direct SportScore fetch by provider ID
    try {
      const snap = await this.sportScore.getMatchDetails(internalOrProviderId);
      if (snap) {
        return (await this.upsertExternalMatch(snap)).match;
      }
    } catch {
      // Unavailable
    }

    return null;
  }

  public async getScorecard(matchId: string): Promise<NormalizedScorecard | null> {
    const inFlight = this.inFlightScorecards.get(matchId);
    if (inFlight) {
      return inFlight;
    }

    const task = this.fetchScorecardInternal(matchId).finally(() => {
      this.inFlightScorecards.delete(matchId);
    });
    this.inFlightScorecards.set(matchId, task);
    return task;
  }

  private async fetchScorecardInternal(matchId: string): Promise<NormalizedScorecard | null> {
    const existing = await MatchModel.findById(matchId);
    if (!existing) {
      return null;
    }

    if (!existing.provider || !existing.providerMatchId) {
      const pub = toPublicMatch(existing);
      return {
        matchId: pub.id,
        provider: 'simulator',
        sourceType: 'SIMULATOR',
        sourceStatus: 'ok',
        innings: pub.innings,
        lastSyncedAt: pub.updatedAt ?? null,
        dataUpdatedAt: pub.updatedAt ?? null,
        attribution: null
      };
    }

    const hasDetailedStoredCard = existing.innings.some(
      (inn) => (inn.battingCard?.length ?? 0) > 0 || (inn.bowlingCard?.length ?? 0) > 0
    );

    // Completed match with persisted detailed scorecard -> serve straight from MongoDB (0 API hits!)
    if (existing.status === 'COMPLETED' && hasDetailedStoredCard) {
      const pub = toPublicMatch(existing);
      return {
        matchId: pub.id,
        provider: existing.provider,
        sourceType: pub.sourceType ?? 'REAL_API',
        sourceStatus: pub.sourceStatus ?? 'ok',
        innings: pub.innings,
        lastSyncedAt: pub.lastSyncedAt ?? null,
        dataUpdatedAt: pub.dataUpdatedAt ?? null,
        attribution: pub.attribution ?? null
      };
    }

    // Use CricketData scorecard enrichment if configured (10 hits/call -> aggressive caching!)
    let targetCricketDataId: string | null =
      existing.provider === 'cricketdata' ? existing.providerMatchId : null;

    // Cross-provider enrichment for SportScore matches: ONLY match an existing CricketData record in MongoDB (0 list hits)
    if (!targetCricketDataId && existing.provider === 'sportscore' && this.cricketData.isConfigured()) {
      const teamA = existing.teams[0]?.name ?? '';
      const teamB = existing.teams[1]?.name ?? '';
      if (teamA && teamB) {
        const matchedCd = await MatchModel.findOne({
          provider: 'cricketdata',
          format: existing.format,
          'teams.name': { $all: [new RegExp(teamA, 'i'), new RegExp(teamB, 'i')] }
        })
          .select('providerMatchId venue')
          .lean();
        if (matchedCd?.providerMatchId) {
          targetCricketDataId = matchedCd.providerMatchId;
          if (!existing.venue && matchedCd.venue) {
            existing.venue = matchedCd.venue;
            await existing.save();
          }
        }
      }
    }

    if (targetCricketDataId && this.cricketData.isConfigured()) {
      const cacheTtlSeconds =
        existing.status === 'COMPLETED'
          ? COMPLETED_SCORECARD_CACHE_TTL_SECONDS
          : DEFAULT_CRICKETDATA_CACHE_TTL_SECONDS;
      try {
        const sc = await this.cricketData.getScorecard(targetCricketDataId, {
          cacheTtlSeconds
        });
        if (sc) {
          const hasDetails = sc.innings.some(
            (inn) => (inn.battingCard?.length ?? 0) > 0 || (inn.bowlingCard?.length ?? 0) > 0
          );
          if (hasDetails) {
            existing.innings = sc.innings;
          }
          existing.lastSyncedAt = new Date();
          existing.sourceStatus = 'ok';
          await existing.save();
          return {
            matchId: existing._id,
            provider: existing.provider,
            sourceType: 'REAL_API',
            sourceStatus: 'ok',
            innings: hasDetails ? sc.innings : existing.innings,
            lastSyncedAt: existing.lastSyncedAt.toISOString(),
            dataUpdatedAt: sc.dataUpdatedAt ? sc.dataUpdatedAt.toISOString() : null,
            attribution: existing.attribution ?? sc.attribution
          };
        }
      } catch {
        // Fallback to stored verified snapshot below
      }
    }

    const pub = toPublicMatch(existing);
    return {
      matchId: pub.id,
      provider: existing.provider,
      sourceType: pub.sourceType ?? 'REAL_API',
      sourceStatus: pub.sourceStatus ?? 'ok',
      innings: pub.innings,
      lastSyncedAt: pub.lastSyncedAt ?? null,
      dataUpdatedAt: pub.dataUpdatedAt ?? null,
      attribution: pub.attribution ?? null
    };
  }

  public async getBallByBall(matchId: string): Promise<{
    matchId: string;
    available: boolean;
    message?: string;
    balls: BallEvent[];
  } | null> {
    const existing = await MatchModel.findById(matchId);
    if (!existing) return null;

    const docs = await BallEventModel.find({ matchId }).sort({ seq: 1 }).lean();
    const balls = docs.map((d) => toPublicBallEvent(d));

    if (existing.provider && balls.length === 0) {
      return {
        matchId,
        available: false,
        message: 'Ball-by-ball data unavailable for this match.',
        balls: []
      };
    }

    return {
      matchId,
      available: true,
      balls
    };
  }

  public async getTeams(query?: string): Promise<NormalizedTeam[]> {
    try {
      return await this.sportScore.getTeams(query);
    } catch {
      return [];
    }
  }

  public async getPlayer(playerId: string): Promise<NormalizedPlayer | null> {
    if (!this.cricketData.isConfigured()) {
      return null;
    }
    try {
      return await this.cricketData.getPlayer(playerId);
    } catch {
      return null;
    }
  }

  public async getSeries(offset = 0): Promise<NormalizedSeries[]> {
    if (!this.cricketData.isConfigured()) {
      return [];
    }
    try {
      return await this.cricketData.getSeries(offset);
    } catch {
      return [];
    }
  }
}

export const cricketDataService = new CricketDataService();
