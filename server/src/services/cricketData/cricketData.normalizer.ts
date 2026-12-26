import type {
  BallEvent,
  BatterScorecardEntry,
  BowlerScorecardEntry,
  ExtraType,
  InningsSummary,
  MatchFormat,
  MatchStatus,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedSeries,
  NormalizedTeam,
  ProviderAttribution,
  Team,
  WicketInfo
} from '@shared/types';
import type {
  ExternalMatchSnapshot,
  ExternalScorecardResult
} from './cricketData.types.js';
import type {
  ValidatedCricketDataMatch,
  ValidatedCricketDataPlayer,
  ValidatedCricketDataScorecard,
  ValidatedCricketDataSeries,
  ValidatedSportScoreMatch,
  ValidatedSportScoreTeam
} from './cricketData.validator.js';

export const SPORTSCORE_ATTRIBUTION: ProviderAttribution = Object.freeze({
  label: 'Powered by SportScore',
  url: 'https://sportscore.com'
});

function deriveTeamCode(name: string, shortName?: string): string {
  const candidate = (shortName ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (candidate.length >= 2 && candidate.length <= 6) {
    return candidate;
  }
  const letters = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (letters.length >= 2 && letters.length <= 6) {
    return letters;
  }
  const fallback = name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return fallback.length >= 2 ? fallback : 'TMA';
}

function normalizeDistinctTeamPair(rawA: Team, rawB: Team): [Team, Team] {
  if (rawA.code === rawB.code) {
    const adjusted = `${rawB.code.slice(0, 5)}2`;
    return [rawA, { ...rawB, code: adjusted }];
  }
  return [rawA, rawB];
}

function normalizeFormat(raw?: string): { format: MatchFormat; oversLimit: number | null } {
  const lower = (raw ?? '').toLowerCase();
  if (/\btest\b|test series|first[- ]?class/i.test(lower)) {
    return { format: 'TEST', oversLimit: null };
  }
  if (/\bt10\b/i.test(lower)) return { format: 'T10', oversLimit: 10 };
  if (/\bt5\b/i.test(lower)) return { format: 'T5', oversLimit: 5 };
  if (/\bt20\b|t20i|twenty/i.test(lower)) return { format: 'T20', oversLimit: 20 };
  if (/\bodi\b|one[- ]?day|\b50 overs?\b/i.test(lower)) {
    return { format: 'ODI', oversLimit: 50 };
  }
  return { format: 'CUSTOM', oversLimit: 20 };
}

function normalizeStatus(raw?: string, started?: boolean, ended?: boolean): MatchStatus {
  if (ended === true) return 'COMPLETED';
  const lower = (raw ?? '').toLowerCase();
  if (/(won|completed|finished|ended|result|abandon|no result|drawn|tied|stumps)/i.test(lower)) {
    return 'COMPLETED';
  }
  if (/(innings break|break|lunch|tea)/i.test(lower)) {
    return 'INNINGS_BREAK';
  }
  if (started === true || /(live|in progress|batting|bowling|opt to)/i.test(lower)) {
    return 'LIVE';
  }
  return 'UPCOMING';
}

function parseOversToLegalBalls(oversInput: number | string | undefined): {
  overs: string;
  legalBalls: number;
} {
  if (oversInput === undefined || oversInput === null) {
    return { overs: '0.0', legalBalls: 0 };
  }
  const str = String(oversInput).trim();
  const [wholeRaw, ballsRaw] = str.split('.');
  const whole = Number.parseInt(wholeRaw ?? '0', 10);
  const balls = Number.parseInt((ballsRaw ?? '0').slice(0, 1), 10);
  if (!Number.isFinite(whole) || whole < 0) {
    return { overs: '0.0', legalBalls: 0 };
  }
  const safeBalls = Number.isFinite(balls) && balls >= 0 && balls <= 5 ? balls : 0;
  return {
    overs: `${whole}.${safeBalls}`,
    legalBalls: whole * 6 + safeBalls
  };
}

function parseDateSafe(raw?: string | null): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeExtraType(raw?: string): ExtraType {
  const upper = (raw ?? '').toUpperCase();
  if (upper.includes('WIDE') || upper === 'WD') return 'WIDE';
  if (upper.includes('NO') || upper === 'NB') return 'NO_BALL';
  if (upper.includes('LEG') || upper === 'LB') return 'LEG_BYE';
  if (upper.includes('BYE') || upper === 'B') return 'BYE';
  return 'NONE';
}

function normalizeWicketKind(raw?: string): WicketInfo['kind'] {
  const upper = (raw ?? '').toUpperCase();
  if (upper.includes('CAUGHT')) return 'CAUGHT';
  if (upper.includes('LBW')) return 'LBW';
  if (upper.includes('RUN')) return 'RUN_OUT';
  if (upper.includes('STUMP')) return 'STUMPED';
  if (upper.includes('HIT')) return 'HIT_WICKET';
  return 'BOWLED';
}

export function buildInternalRealMatchId(
  provider: 'sportscore' | 'cricketdata',
  providerMatchId: string
): string {
  const clean = providerMatchId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
  const prefix = provider === 'sportscore' ? 'ss' : 'cd';
  return `${prefix}-${clean}`;
}

function deriveSportScoreMatchId(raw: ValidatedSportScoreMatch): string {
  if (raw.id !== undefined && String(raw.id).trim().length > 0) {
    return String(raw.id).trim();
  }

  const startDate = parseDateSafe(raw.time ?? raw.start_time ?? raw.date);
  const dateSuffix = startDate ? `-${startDate.toISOString().slice(0, 10)}` : '';

  if (typeof raw.url === 'string' && raw.url.trim().length > 0) {
    const slug = raw.url
      .trim()
      .replace(/^https?:\/\/[^/]+/i, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/^cricket\/match\//i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug.length > 0) {
      return `${slug}${dateSuffix}`.slice(0, 48);
    }
  }

  const homeSlug = (raw.home_slug ?? '').trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  const awaySlug = (raw.away_slug ?? '').trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `${homeSlug}-vs-${awaySlug}${dateSuffix}`.slice(0, 48);
}

function normalizeSportScoreStatus(
  status?: string,
  statusText?: string | null,
  resultText?: string | null,
  winner?: string | null
): MatchStatus {
  const s = (status ?? '').trim().toLowerCase();
  const st = (statusText ?? '').trim().toLowerCase();
  const res = (resultText ?? '').trim();
  const win = (winner ?? '').trim();

  if (
    res.length > 0 ||
    win.length > 0 ||
    /(finished|completed|ended|won|result|abandon|no result|drawn|tied|cancelled|canceled)/i.test(
      `${s} ${st}`
    )
  ) {
    return 'COMPLETED';
  }

  // Do NOT treat status: "live" alone as active play when status_text indicates a break or end of day
  if (/(end of day|stumps|innings break|break|lunch|tea|delay|rain|postponed|suspended)/i.test(st)) {
    return 'INNINGS_BREAK';
  }

  if (/(live|in progress|in_progress|batting|bowling)/i.test(s)) {
    return 'LIVE';
  }

  return normalizeStatus(statusText ?? status);
}

export function normalizeSportScoreMatch(raw: ValidatedSportScoreMatch): ExternalMatchSnapshot {
  const providerMatchId = deriveSportScoreMatchId(raw);
  const rawTeamA = raw.home_team ?? raw.teams?.[0];
  const rawTeamB = raw.away_team ?? raw.teams?.[1];

  const nameA = rawTeamA?.name ?? raw.home?.trim() ?? 'Team A';
  const nameB = rawTeamB?.name ?? raw.away?.trim() ?? 'Team B';
  const teams = normalizeDistinctTeamPair(
    {
      code: deriveTeamCode(nameA, rawTeamA?.code ?? rawTeamA?.short_name ?? rawTeamA?.shortName),
      name: nameA,
      color: '#22c55e',
      players: []
    },
    {
      code: deriveTeamCode(nameB, rawTeamB?.code ?? rawTeamB?.short_name ?? rawTeamB?.shortName),
      name: nameB,
      color: '#3b82f6',
      players: []
    }
  );

  const seriesName =
    typeof raw.series === 'string'
      ? raw.series
      : raw.series && typeof raw.series === 'object' && typeof raw.series.name === 'string'
        ? raw.series.name
        : typeof raw.tournament === 'string'
          ? raw.tournament
          : raw.tournament && typeof raw.tournament === 'object' && typeof raw.tournament.name === 'string'
            ? raw.tournament.name
            : typeof raw.competition === 'string' && raw.competition.trim().length > 0
              ? raw.competition.trim()
              : null;

  const { format, oversLimit } = normalizeFormat(
    raw.format ?? raw.match_type ?? seriesName ?? undefined
  );
  const status = normalizeSportScoreStatus(
    raw.status ?? raw.state,
    raw.status_text,
    raw.result_text ?? raw.result,
    raw.winner
  );
  const venueRaw = raw.venue;
  const venue =
    typeof venueRaw === 'string' && venueRaw.trim().length > 0
      ? venueRaw.trim()
      : venueRaw && typeof venueRaw === 'object' && typeof venueRaw.name === 'string'
        ? venueRaw.name.trim()
        : '';

  // Combine home_innings / away_innings when present (actual live SportScore format)
  const combinedInnings: Array<{
    teamCode: string;
    oppCode: string;
    runs: number;
    wickets: number;
    overs: number | string | undefined;
  }> = [];

  if (Array.isArray(raw.home_innings) || Array.isArray(raw.away_innings)) {
    const pushTeamInnings = (
      list: typeof raw.home_innings,
      teamCode: string,
      oppCode: string
    ) => {
      for (const inn of list ?? []) {
        if (inn.super_over) continue;
        const runs = typeof inn.runs === 'number' ? inn.runs : 0;
        const wickets = Math.min(10, Math.max(0, inn.wickets ?? 0));
        const { legalBalls } = parseOversToLegalBalls(inn.overs);
        // Skip empty unstarted placeholder innings (0/0 in 0 overs)
        if (runs === 0 && wickets === 0 && legalBalls === 0) continue;
        combinedInnings.push({ teamCode, oppCode, runs, wickets, overs: inn.overs });
      }
    };
    pushTeamInnings(raw.home_innings, teams[0].code, teams[1].code);
    pushTeamInnings(raw.away_innings, teams[1].code, teams[0].code);
  } else {
    const rawInnings = raw.innings ?? raw.scorecard ?? [];
    for (let idx = 0; idx < rawInnings.length; idx++) {
      const inn = rawInnings[idx]!;
      const battingTeam = idx === 0 ? teams[0] : teams[1];
      const bowlingTeam = idx === 0 ? teams[1] : teams[0];
      const runs =
        typeof inn.runs === 'number'
          ? inn.runs
          : Number.parseInt(String(inn.score ?? 0), 10) || 0;
      const wickets = Math.min(10, Math.max(0, inn.wickets ?? 0));
      combinedInnings.push({
        teamCode: deriveTeamCode(inn.batting_team ?? inn.team ?? battingTeam.name, battingTeam.code),
        oppCode: deriveTeamCode(inn.bowling_team ?? bowlingTeam.name, bowlingTeam.code),
        runs,
        wickets,
        overs: inn.overs
      });
    }
  }

  const maxInnings = format === 'TEST' ? 4 : 2;
  const innings: InningsSummary[] = combinedInnings.slice(0, maxInnings).map((inn, idx) => {
    const number = (idx + 1) as 1 | 2 | 3 | 4;
    const { overs, legalBalls } = parseOversToLegalBalls(inn.overs);
    const runRate = legalBalls > 0 ? Number(((inn.runs * 6) / legalBalls).toFixed(2)) : 0;
    return {
      number,
      battingCode: inn.teamCode,
      bowlingCode: inn.oppCode,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls,
      overs,
      runRate
    };
  });

  const deliveries: Array<Omit<BallEvent, 'matchId' | 'cycle'>> = (raw.deliveries ?? [])
    .filter((d) => typeof d.over === 'number' && typeof d.ball === 'number')
    .map((d, idx) => {
      const extraType = normalizeExtraType(d.extra_type);
      const isLegalDelivery = extraType !== 'WIDE' && extraType !== 'NO_BALL';
      const runsBat = Math.min(6, Math.max(0, d.runs ?? 0));
      const runsExtra = Math.max(0, d.extras ?? 0);
      const seq = typeof d.seq === 'number' && d.seq > 0 ? Math.floor(d.seq) : idx + 1;
      const wicket: WicketInfo | null = d.is_wicket
        ? {
            kind: normalizeWicketKind(d.wicket_kind),
            dismissedPlayer: d.dismissed_player ?? d.batter ?? 'Batter'
          }
        : null;

      return {
        type: 'ball',
        seq,
        innings: d.innings === 2 ? 2 : 1,
        over: Math.max(1, Math.floor(d.over ?? 1)),
        ballInOver: Math.max(1, Math.floor(d.ball ?? 1)),
        isLegalDelivery,
        runsBat,
        runsExtra,
        extraType,
        runsTotal: runsBat + runsExtra,
        wicket,
        score: {
          runs: innings[d.innings === 2 ? 1 : 0]?.runs ?? 0,
          wickets: innings[d.innings === 2 ? 1 : 0]?.wickets ?? 0,
          overs: innings[d.innings === 2 ? 1 : 0]?.overs ?? '0.0',
          legalBalls: innings[d.innings === 2 ? 1 : 0]?.legalBalls ?? 0
        },
        batter: d.batter ?? 'Batter',
        bowler: d.bowler ?? 'Bowler',
        commentary: d.commentary ?? null,
        commentaryStatus: d.commentary ? 'ready' : 'pending',
        commentarySource: d.commentary ? 'fallback' : null,
        isAiGenerated: false,
        ts: parseDateSafe(d.timestamp)?.toISOString() ?? new Date().toISOString()
      };
    });

  const resultTextRaw = (raw.result_text ?? raw.result ?? '').trim();

  const currentInnings = (Math.min(4, Math.max(1, innings.length || 1))) as 1 | 2 | 3 | 4;

  return {
    provider: 'sportscore',
    providerMatchId,
    title: raw.title ?? raw.name ?? `${teams[0].name} vs ${teams[1].name}`,
    format,
    oversLimit,
    status,
    venue,
    startTime: parseDateSafe(raw.start_time ?? raw.time ?? raw.date),
    seriesName,
    teams,
    innings,
    currentInnings,
    resultText: resultTextRaw.length > 0 ? resultTextRaw : null,
    dataUpdatedAt: parseDateSafe(raw.updated_at),
    coverage: {
      liveScores: true,
      fixtures: true,
      scorecard: innings.length > 0,
      // Explicitly false unless actual delivery data is supplied
      ballByBall: deliveries.length > 0,
      teams: true,
      players: false,
      series: Boolean(seriesName)
    },
    attribution: SPORTSCORE_ATTRIBUTION,
    deliveries
  };
}

export function normalizeSportScoreFixture(raw: ValidatedSportScoreMatch): NormalizedFixture {
  const snap = normalizeSportScoreMatch(raw);
  return {
    id: buildInternalRealMatchId('sportscore', snap.providerMatchId),
    provider: 'sportscore',
    providerMatchId: snap.providerMatchId,
    title: snap.title,
    status: snap.status,
    format: snap.format,
    venue: snap.venue,
    startTime: snap.startTime ? snap.startTime.toISOString() : null,
    seriesName: snap.seriesName,
    teams: snap.teams,
    sourceType: 'REAL_API',
    dataUpdatedAt: snap.dataUpdatedAt ? snap.dataUpdatedAt.toISOString() : null,
    attribution: SPORTSCORE_ATTRIBUTION
  };
}

export function normalizeSportScoreTeam(raw: ValidatedSportScoreTeam, idx: number): NormalizedTeam {
  const name = raw.name ?? `Team ${idx + 1}`;
  const providerTeamId = String(raw.id ?? name.toLowerCase().replace(/\s+/g, '-'));
  return {
    id: `ss-team-${providerTeamId}`,
    provider: 'sportscore',
    providerTeamId,
    name,
    code: deriveTeamCode(name, raw.code ?? raw.short_name ?? raw.shortName),
    country: raw.country ?? null,
    logoUrl: raw.logo ?? null
  };
}

export function normalizeCricketDataMatch(raw: ValidatedCricketDataMatch): ExternalMatchSnapshot {
  const nameA = raw.teamInfo?.[0]?.name ?? raw.teams?.[0] ?? 'Team A';
  const nameB = raw.teamInfo?.[1]?.name ?? raw.teams?.[1] ?? 'Team B';
  const teams = normalizeDistinctTeamPair(
    {
      code: deriveTeamCode(nameA, raw.teamInfo?.[0]?.shortname),
      name: nameA,
      color: '#22c55e',
      players: []
    },
    {
      code: deriveTeamCode(nameB, raw.teamInfo?.[1]?.shortname),
      name: nameB,
      color: '#3b82f6',
      players: []
    }
  );

  const { format, oversLimit } = normalizeFormat(raw.matchType);
  const status = normalizeStatus(raw.status, raw.matchStarted, raw.matchEnded);
  const maxInnings = format === 'TEST' ? 4 : 2;
  const innings: InningsSummary[] = (raw.score ?? []).slice(0, maxInnings).map((sc, idx) => {
    const number = (idx + 1) as 1 | 2 | 3 | 4;
    const inningLabel = (sc.inning ?? '').toLowerCase();
    const matchedTeamIdx = teams.findIndex((t) =>
      inningLabel.includes(t.name.toLowerCase())
    );
    const battingIdx = matchedTeamIdx >= 0 ? matchedTeamIdx : idx % 2;
    const bowlingIdx = battingIdx === 0 ? 1 : 0;
    const battingTeam = teams[battingIdx]!;
    const bowlingTeam = teams[bowlingIdx]!;
    const runs = Math.max(0, sc.r ?? 0);
    const wickets = Math.min(10, Math.max(0, sc.w ?? 0));
    const { overs, legalBalls } = parseOversToLegalBalls(sc.o);
    const runRate = legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0;

    return {
      number,
      battingCode: battingTeam.code,
      bowlingCode: bowlingTeam.code,
      runs,
      wickets,
      legalBalls,
      overs,
      runRate
    };
  });

  const currentInnings = (Math.min(4, Math.max(1, innings.length || 1))) as 1 | 2 | 3 | 4;

  return {
    provider: 'cricketdata',
    providerMatchId: raw.id,
    title: raw.name ?? `${teams[0].name} vs ${teams[1].name}`,
    format,
    oversLimit,
    status,
    venue: raw.venue ?? '',
    startTime: parseDateSafe(raw.dateTimeGMT ?? raw.date),
    seriesName: null,
    teams,
    innings,
    currentInnings,
    resultText: status === 'COMPLETED' ? raw.status ?? null : null,
    dataUpdatedAt: null,
    coverage: {
      liveScores: true,
      fixtures: true,
      scorecard: false,
      ballByBall: false,
      teams: true,
      players: true,
      series: true
    },
    attribution: null,
    deliveries: []
  };
}

export function normalizeCricketDataScorecard(
  raw: ValidatedCricketDataScorecard
): ExternalScorecardResult {
  const base = normalizeCricketDataMatch(raw);
  const maxInnings = base.format === 'TEST' ? 4 : 2;
  const innings: InningsSummary[] = (raw.scorecard ?? []).slice(0, maxInnings).map((inn, idx) => {
    const baseInn = base.innings[idx];
    const inningLabel = (inn.inning ?? '').toLowerCase();
    const matchedTeamIdx = base.teams.findIndex((t) =>
      inningLabel.includes(t.name.toLowerCase())
    );
    const battingIdx = matchedTeamIdx >= 0 ? matchedTeamIdx : idx % 2;
    const bowlingIdx = battingIdx === 0 ? 1 : 0;

    const battingCard: BatterScorecardEntry[] = (inn.batting ?? []).map((b, bIdx) => ({
      playerId: b.batsman?.id ?? `bat-${bIdx + 1}`,
      name: b.batsman?.name ?? `Batter ${bIdx + 1}`,
      runs: Math.max(0, b.r ?? 0),
      balls: Math.max(0, b.b ?? 0),
      fours: Math.max(0, b['4s'] ?? 0),
      sixes: Math.max(0, b['6s'] ?? 0),
      strikeRate: Math.max(0, b.sr ?? 0),
      dismissal: b['dismissal-text'] ?? 'not out',
      isOut: Boolean(b['dismissal-text'] && !/not out/i.test(b['dismissal-text'])),
      isOnStrike: false
    }));

    const bowlingCard: BowlerScorecardEntry[] = (inn.bowling ?? []).map((bw, bwIdx) => {
      const { overs, legalBalls } = parseOversToLegalBalls(bw.o);
      return {
        playerId: bw.bowler?.id ?? `bowl-${bwIdx + 1}`,
        name: bw.bowler?.name ?? `Bowler ${bwIdx + 1}`,
        legalBalls,
        overs,
        runsConceded: Math.max(0, bw.r ?? 0),
        wickets: Math.max(0, bw.w ?? 0),
        economy: Math.max(0, bw.eco ?? 0),
        wides: Math.max(0, bw.wd ?? 0),
        noBalls: Math.max(0, bw.nb ?? 0)
      };
    });

    const rawExtras = inn.extras;
    const extras = rawExtras
      ? {
          wides: Math.max(0, rawExtras.w ?? 0),
          noBalls: Math.max(0, rawExtras.nb ?? 0),
          byes: Math.max(0, rawExtras.b ?? 0),
          legByes: Math.max(0, rawExtras.lb ?? 0),
          total: Math.max(
            0,
            rawExtras.r ??
              (rawExtras.w ?? 0) + (rawExtras.nb ?? 0) + (rawExtras.b ?? 0) + (rawExtras.lb ?? 0)
          )
        }
      : undefined;

    return {
      number: (idx + 1) as 1 | 2 | 3 | 4,
      battingCode: baseInn?.battingCode ?? base.teams[battingIdx]!.code,
      bowlingCode: baseInn?.bowlingCode ?? base.teams[bowlingIdx]!.code,
      runs: baseInn?.runs ?? battingCard.reduce((sum, r) => sum + r.runs, 0) + (extras?.total ?? 0),
      wickets: baseInn?.wickets ?? bowlingCard.reduce((sum, r) => sum + r.wickets, 0),
      legalBalls: baseInn?.legalBalls ?? 0,
      overs: baseInn?.overs ?? '0.0',
      runRate: baseInn?.runRate ?? 0,
      ...(extras ? { extras } : {}),
      battingCard,
      bowlingCard
    };
  });

  return {
    provider: 'cricketdata',
    providerMatchId: raw.id,
    innings,
    dataUpdatedAt: null,
    attribution: null
  };
}

export function normalizeCricketDataPlayer(raw: ValidatedCricketDataPlayer): NormalizedPlayer {
  return {
    id: `cd-player-${raw.id}`,
    provider: 'cricketdata',
    providerPlayerId: raw.id,
    name: raw.name,
    country: raw.country ?? null,
    role: raw.role ?? null,
    battingStyle: raw.battingStyle ?? null,
    bowlingStyle: raw.bowlingStyle ?? null,
    dateOfBirth: raw.dateOfBirth ?? null
  };
}

export function normalizeCricketDataSeries(raw: ValidatedCricketDataSeries): NormalizedSeries {
  return {
    id: `cd-series-${raw.id}`,
    provider: 'cricketdata',
    providerSeriesId: raw.id,
    name: raw.name,
    startDate: raw.startDate ?? null,
    endDate: raw.endDate ?? null,
    matchCount: raw.matches ?? null
  };
}
