import { z } from 'zod';

/* -------------------- Auth Schemas -------------------- */

/**
 * Intentionally omits `role`: public signup MUST always assign role "fan".
 * Unknown fields such as `role: "admin"` are stripped by Zod.
 */
export const signupSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254, 'Email must be at most 254 characters'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(128, 'Password must be at most 128 characters')
});

export type SignupBody = z.infer<typeof signupSchema>;
export type LoginBody = z.infer<typeof loginSchema>;

/* -------------------- Match Schemas -------------------- */

const MATCH_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export const matchIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(
      MATCH_ID_REGEX,
      'Match ID must start with a letter/digit and contain only letters, digits, hyphens, or underscores (max 64 chars)'
    )
});

export const matchFormatSchema = z.enum(['TEST', 'ODI', 'T20', 'T10', 'T5', 'CUSTOM']);
export const matchStatusSchema = z.enum(['UPCOMING', 'LIVE', 'INNINGS_BREAK', 'COMPLETED']);

export const listMatchesQuerySchema = z.object({
  status: matchStatusSchema.optional()
});

const teamPlayerSchema = z.object({
  id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(60),
  role: z.enum(['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER']).optional()
});

const teamSchema = z.object({
  code: z.string().trim().min(2).max(6).toUpperCase(),
  name: z.string().trim().min(2).max(60),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Team color must be a 6-digit hex color')
    .optional(),
  players: z.array(teamPlayerSchema).max(15).default([])
});

const tossSchema = z.object({
  winnerCode: z.string().trim().min(2).max(6).toUpperCase(),
  decision: z.enum(['BAT', 'BOWL'])
});

const inningsSummarySchema = z.object({
  number: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  battingCode: z.string().trim().min(2).max(6).toUpperCase(),
  bowlingCode: z.string().trim().min(2).max(6).toUpperCase(),
  runs: z.number().int().min(0).default(0),
  wickets: z.number().int().min(0).max(10).default(0),
  legalBalls: z.number().int().min(0).default(0),
  overs: z.string().trim().min(1).default('0.0'),
  target: z.number().int().min(1).optional()
});

export const createMatchSchema = z
  .object({
    id: z.string().trim().regex(MATCH_ID_REGEX, 'Invalid match ID format').optional(),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    format: matchFormatSchema.default('T5'),
    oversLimit: z.number().int().min(1).max(50).nullable().optional().default(5),
    status: matchStatusSchema.default('UPCOMING'),
    venue: z.string().trim().max(120).default(''),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO-8601 datetime' }).nullable().optional(),
    predictionDeadline: z
      .string()
      .datetime({ message: 'predictionDeadline must be a valid ISO-8601 datetime' })
      .nullable()
      .optional(),
    isDemo: z.boolean().optional(),
    teams: z.tuple([teamSchema, teamSchema]),
    toss: tossSchema.nullable().optional(),
    currentInnings: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(1),
    innings: z.array(inningsSummarySchema).max(4).optional(),
    resultText: z.string().trim().max(200).nullable().optional()
  })
  .superRefine((data, ctx) => {
    const [teamA, teamB] = data.teams;
    if (teamA.code === teamB.code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['teams'],
        message: 'Both teams must have distinct codes'
      });
    }
    if (data.toss && data.toss.winnerCode !== teamA.code && data.toss.winnerCode !== teamB.code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toss', 'winnerCode'],
        message: 'Toss winner must match one of the two teams'
      });
    }
  });

export const updateMatchSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    format: matchFormatSchema.optional(),
    oversLimit: z.number().int().min(1).max(50).optional(),
    status: matchStatusSchema.optional(),
    venue: z.string().trim().max(120).optional(),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO-8601 datetime' }).nullable().optional(),
    predictionDeadline: z
      .string()
      .datetime({ message: 'predictionDeadline must be a valid ISO-8601 datetime' })
      .nullable()
      .optional(),
    isDemo: z.boolean().optional(),
    teams: z.tuple([teamSchema, teamSchema]).optional(),
    toss: tossSchema.nullable().optional(),
    currentInnings: z.union([z.literal(1), z.literal(2)]).optional(),
    innings: z.array(inningsSummarySchema).max(2).optional(),
    resultText: z.string().trim().max(200).nullable().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  })
  .superRefine((data, ctx) => {
    if (data.teams) {
      const [teamA, teamB] = data.teams;
      if (teamA.code === teamB.code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['teams'],
          message: 'Both teams must have distinct codes'
        });
      }
      if (data.toss && data.toss.winnerCode !== teamA.code && data.toss.winnerCode !== teamB.code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toss', 'winnerCode'],
          message: 'Toss winner must match one of the two teams'
        });
      }
    }
  });

export type CreateMatchBody = z.infer<typeof createMatchSchema>;
export type UpdateMatchBody = z.infer<typeof updateMatchSchema>;

/* -------------------- Balls & Simulator Schemas -------------------- */

export const ballsQuerySchema = z.object({
  since: z
    .string()
    .optional()
    .transform((val) => (val === undefined || val === '' ? 0 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 0, {
      message: 'Query parameter "since" must be a non-negative integer'
    })
});

const deliveryWicketSchema = z.object({
  kind: z.enum(['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET']),
  fielder: z.string().trim().max(60).nullable().optional()
});

const deliveryInputSchema = z.object({
  runsBat: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6)]),
  extraType: z.enum(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE']).default('NONE'),
  extraRuns: z.number().int().min(1).max(6).optional(),
  wicket: deliveryWicketSchema.nullable().optional()
});

export const simulateBodySchema = z
  .object({
    action: z.enum(['step', 'start', 'pause', 'status']).default('step'),
    count: z.number().int().min(1).max(30).default(1),
    intervalMs: z.number().int().min(500).max(3000).optional(),
    delivery: deliveryInputSchema.optional()
  })
  .default({ action: 'step', count: 1 });

export type SimulateBody = z.infer<typeof simulateBodySchema>;

/* -------------------- Phase 5: Predictions, Leaderboard & Chat Schemas -------------------- */

export const predictionTypeSchema = z.enum([
  'MATCH_WINNER',
  'TOSS_WINNER',
  'FIRST_INNINGS_SCORE'
]);

export const submitPredictionSchema = z.object({
  type: predictionTypeSchema,
  value: z.union([z.string().trim().min(1).max(40), z.number().int().min(0).max(600)])
});

export type SubmitPredictionBody = z.infer<typeof submitPredictionSchema>;

export const settlePredictionsSchema = z.object({
  outcome: z.enum(['NORMAL', 'TIE', 'ABANDONED', 'NO_RESULT']),
  verified: z.boolean(),
  source: z.enum(['official', 'simulator']).default('official'),
  winnerCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
  tossWinnerCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
  firstInningsScore: z.number().int().min(0).max(600).optional()
});

export type SettlePredictionsBody = z.infer<typeof settlePredictionsSchema>;

export const leaderboardQuerySchema = z.object({
  scope: z.enum(['global', 'weekly']).default('global'),
  limit: z
    .string()
    .optional()
    .transform((val) => (val === undefined || val === '' ? 50 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 1 && val <= 100, {
      message: 'Query parameter "limit" must be an integer between 1 and 100'
    })
});

export const chatMessageBodySchema = z.object({
  text: z
    .string({ required_error: 'Message text is required' })
    .trim()
    .min(1, 'Message cannot be empty')
    .max(300, 'Message must be at most 300 characters'),
  clientMessageId: z.string().trim().min(1).max(64).optional()
});

export type ChatMessageBody = z.infer<typeof chatMessageBodySchema>;

export const chatHistoryQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((val) => (val === undefined || val === '' ? 30 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 1 && val <= 100, {
      message: 'Query parameter "limit" must be an integer between 1 and 100'
    }),
  before: z
    .string()
    .datetime({ message: 'Query parameter "before" must be a valid ISO-8601 datetime' })
    .optional()
});

/* -------------------- Phase 6: Ask the Match Schema -------------------- */

export const askQuestionSchema = z.object({
  question: z
    .string({ required_error: 'Question is required' })
    .trim()
    .min(3, 'Question must be at least 3 characters')
    .max(300, 'Question must be at most 300 characters')
});

export type AskQuestionBody = z.infer<typeof askQuestionSchema>;
