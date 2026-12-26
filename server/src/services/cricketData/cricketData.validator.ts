import { z } from 'zod';

/* -------------------- SportScore Validation Schemas -------------------- */

const sportScoreTeamSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    name: z.string().optional(),
    short_name: z.string().optional(),
    shortName: z.string().optional(),
    code: z.string().optional(),
    logo: z.string().optional().nullable(),
    country: z.string().optional().nullable()
  })
  .passthrough();

const sportScoreInningsSchema = z
  .object({
    number: z.number().optional(),
    innings: z.number().optional(),
    team: z.string().optional(),
    batting_team: z.string().optional(),
    bowling_team: z.string().optional(),
    runs: z.number().optional(),
    score: z.union([z.number(), z.string()]).optional(),
    wickets: z.number().optional(),
    overs: z.union([z.number(), z.string()]).optional(),
    super_over: z.boolean().optional()
  })
  .passthrough();

const sportScoreDeliverySchema = z
  .object({
    seq: z.number().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    innings: z.number().optional(),
    over: z.number().optional(),
    ball: z.number().optional(),
    runs: z.number().optional(),
    extras: z.number().optional(),
    extra_type: z.string().optional(),
    is_wicket: z.boolean().optional(),
    wicket_kind: z.string().optional(),
    dismissed_player: z.string().optional(),
    batter: z.string().optional(),
    bowler: z.string().optional(),
    commentary: z.string().optional().nullable(),
    timestamp: z.string().optional()
  })
  .passthrough();

export const sportScoreMatchSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    url: z.string().trim().min(1).optional().nullable(),
    title: z.string().optional(),
    name: z.string().optional(),
    status: z.string().optional(),
    status_text: z.string().optional().nullable(),
    state: z.string().optional(),
    format: z.string().optional(),
    match_type: z.string().optional(),
    overs_limit: z.number().optional(),
    venue: z.union([z.string(), z.object({ name: z.string().optional() }).passthrough()]).optional().nullable(),
    start_time: z.string().optional().nullable(),
    time: z.string().optional().nullable(),
    date: z.string().optional().nullable(),
    updated_at: z.string().optional().nullable(),
    series: z.union([z.string(), z.object({ name: z.string().optional() }).passthrough()]).optional().nullable(),
    tournament: z.union([z.string(), z.object({ name: z.string().optional() }).passthrough()]).optional().nullable(),
    competition: z.string().optional().nullable(),
    competition_slug: z.string().optional().nullable(),
    competition_logo: z.string().optional().nullable(),
    competition_popular: z.boolean().optional(),
    country: z.string().optional().nullable(),
    country_slug: z.string().optional().nullable(),
    home: z.string().optional().nullable(),
    away: z.string().optional().nullable(),
    home_slug: z.string().optional().nullable(),
    away_slug: z.string().optional().nullable(),
    home_logo: z.string().optional().nullable(),
    away_logo: z.string().optional().nullable(),
    home_team: sportScoreTeamSchema.optional(),
    away_team: sportScoreTeamSchema.optional(),
    teams: z.array(sportScoreTeamSchema).optional(),
    home_score: z.union([z.string(), z.number(), z.object({}).passthrough()]).optional().nullable(),
    away_score: z.union([z.string(), z.number(), z.object({}).passthrough()]).optional().nullable(),
    home_score_text: z.string().optional().nullable(),
    away_score_text: z.string().optional().nullable(),
    home_innings: z.array(sportScoreInningsSchema).optional(),
    away_innings: z.array(sportScoreInningsSchema).optional(),
    innings: z.array(sportScoreInningsSchema).optional(),
    scorecard: z.array(sportScoreInningsSchema).optional(),
    deliveries: z.array(sportScoreDeliverySchema).optional(),
    coverage_mlive: z.boolean().optional(),
    live_minute: z.union([z.string(), z.number()]).optional().nullable(),
    result: z.string().optional().nullable(),
    result_text: z.string().optional().nullable(),
    winner: z.string().optional().nullable()
  })
  .passthrough()
  .refine(
    (m) => {
      const hasExplicitId = m.id !== undefined && String(m.id).trim().length > 0;
      const hasUrl = typeof m.url === 'string' && m.url.trim().length > 0;
      const hasSlugAndTime =
        Boolean(m.home_slug?.trim()) &&
        Boolean(m.away_slug?.trim()) &&
        Boolean((m.time ?? m.start_time ?? m.date)?.trim());
      return hasExplicitId || hasUrl || hasSlugAndTime;
    },
    { message: 'SportScore match must provide a stable identifier (id, url, or slugs with start time)' }
  );

export const sportScoreListResponseSchema = z.union([
  z.array(sportScoreMatchSchema),
  z
    .object({
      data: z.array(sportScoreMatchSchema).optional(),
      matches: z.array(sportScoreMatchSchema).optional(),
      fixtures: z.array(sportScoreMatchSchema).optional(),
      results: z.array(sportScoreMatchSchema).optional()
    })
    .passthrough()
    .refine(
      (obj) =>
        Array.isArray(obj.data) ||
        Array.isArray(obj.matches) ||
        Array.isArray(obj.fixtures) ||
        Array.isArray(obj.results),
      { message: 'SportScore list response must contain a match array field' }
    )
]);

export const sportScoreTeamListResponseSchema = z.union([
  z.array(sportScoreTeamSchema),
  z
    .object({
      data: z.array(sportScoreTeamSchema).optional(),
      teams: z.array(sportScoreTeamSchema).optional(),
      results: z.array(sportScoreTeamSchema).optional()
    })
    .passthrough()
    .refine(
      (obj) =>
        Array.isArray(obj.data) ||
        Array.isArray(obj.teams) ||
        Array.isArray(obj.results),
      { message: 'SportScore team list response must contain a team array field' }
    )
]);

export type ValidatedSportScoreMatch = z.infer<typeof sportScoreMatchSchema>;
export type ValidatedSportScoreTeam = z.infer<typeof sportScoreTeamSchema>;

/* -------------------- CricketData / CricAPI v1 Validation Schemas -------------------- */

export const cricketDataInfoSchema = z
  .object({
    hitsToday: z.number().optional(),
    hitsUsed: z.number().optional(),
    hitsLimit: z.number().optional(),
    credits: z.number().optional(),
    server: z.number().optional(),
    offsetRows: z.number().optional(),
    totalRows: z.number().optional(),
    queryTime: z.number().optional()
  })
  .passthrough();

const cricketDataScoreEntrySchema = z
  .object({
    r: z.number().optional(),
    w: z.number().optional(),
    o: z.number().optional(),
    inning: z.string().optional()
  })
  .passthrough();

const cricketDataTeamInfoSchema = z
  .object({
    name: z.string().optional(),
    shortname: z.string().optional(),
    img: z.string().optional()
  })
  .passthrough();

export const cricketDataMatchSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().optional(),
    matchType: z.string().optional(),
    status: z.string().optional(),
    venue: z.string().optional().nullable(),
    date: z.string().optional().nullable(),
    dateTimeGMT: z.string().optional().nullable(),
    teams: z.array(z.string()).optional(),
    teamInfo: z.array(cricketDataTeamInfoSchema).optional(),
    score: z.array(cricketDataScoreEntrySchema).optional(),
    series_id: z.string().optional().nullable(),
    matchStarted: z.boolean().optional(),
    matchEnded: z.boolean().optional()
  })
  .passthrough();

const cricketDataBattingRowSchema = z
  .object({
    batsman: z.object({ id: z.string().optional(), name: z.string() }).passthrough().optional(),
    'dismissal-text': z.string().optional(),
    r: z.number().optional(),
    b: z.number().optional(),
    '4s': z.number().optional(),
    '6s': z.number().optional(),
    sr: z.number().optional()
  })
  .passthrough();

const cricketDataBowlingRowSchema = z
  .object({
    bowler: z.object({ id: z.string().optional(), name: z.string() }).passthrough().optional(),
    o: z.number().optional(),
    m: z.number().optional(),
    r: z.number().optional(),
    w: z.number().optional(),
    wd: z.number().optional(),
    nb: z.number().optional(),
    eco: z.number().optional()
  })
  .passthrough();

const cricketDataExtrasSchema = z
  .object({
    r: z.number().optional(),
    b: z.number().optional(),
    lb: z.number().optional(),
    w: z.number().optional(),
    nb: z.number().optional(),
    p: z.number().optional()
  })
  .passthrough();

const cricketDataScorecardInningSchema = z
  .object({
    inning: z.string().optional(),
    batting: z.array(cricketDataBattingRowSchema).optional(),
    bowling: z.array(cricketDataBowlingRowSchema).optional(),
    extras: cricketDataExtrasSchema.optional()
  })
  .passthrough();

export const cricketDataScorecardSchema = cricketDataMatchSchema
  .extend({
    scorecard: z.array(cricketDataScorecardInningSchema).optional()
  })
  .passthrough();

export const cricketDataPlayerSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    country: z.string().optional().nullable(),
    role: z.string().optional().nullable(),
    battingStyle: z.string().optional().nullable(),
    bowlingStyle: z.string().optional().nullable(),
    dateOfBirth: z.string().optional().nullable()
  })
  .passthrough();

export const cricketDataSeriesSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    matches: z.number().optional().nullable()
  })
  .passthrough();

export const cricketDataEnvelopeSchema = z
  .object({
    apikey: z.string().optional(),
    status: z.string().optional(),
    reason: z.string().optional(),
    data: z.unknown().optional(),
    info: cricketDataInfoSchema.optional()
  })
  .passthrough();

export type ValidatedCricketDataMatch = z.infer<typeof cricketDataMatchSchema>;
export type ValidatedCricketDataScorecard = z.infer<typeof cricketDataScorecardSchema>;
export type ValidatedCricketDataPlayer = z.infer<typeof cricketDataPlayerSchema>;
export type ValidatedCricketDataSeries = z.infer<typeof cricketDataSeriesSchema>;
