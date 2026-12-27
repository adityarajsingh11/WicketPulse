import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose';
import type {
  BatterScorecardEntry,
  BowlerScorecardEntry,
  CricketCoverageInfo,
  CricketDataProviderName,
  ExtrasBreakdown,
  FallOfWicket,
  InningsSummary,
  Match,
  MatchFormat,
  MatchSourceStatus,
  MatchSourceType,
  MatchStatus,
  ProviderAttribution,
  Team,
  TeamPlayer,
  TossInfo
} from '@shared/types';

export interface ISimulatorLease {
  active: boolean;
  intervalMs: number;
  ownerInstanceId: string | null;
  leaseUntil: Date | null;
  lastTickAt: Date | null;
}

export interface IMatch {
  _id: string;
  title: string;
  format: MatchFormat;
  oversLimit: number | null;
  status: MatchStatus;
  venue: string;
  startTime: Date | null;
  predictionDeadline: Date | null;
  isDemo: boolean;
  sourceType: MatchSourceType;
  provider: CricketDataProviderName | null;
  providerMatchId: string | null;
  lastSyncedAt: Date | null;
  dataUpdatedAt: Date | null;
  sourceStatus: MatchSourceStatus;
  seriesName: string | null;
  coverage?: CricketCoverageInfo;
  attribution: ProviderAttribution | null;
  cycle: number;
  teams: Team[];
  toss: TossInfo | null;
  currentInnings: 1 | 2 | 3 | 4;
  innings: InningsSummary[];
  seq: number;
  version: number;
  resultText: string | null;
  completedAt: Date | null;
  simulator: ISimulatorLease;
  createdBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type MatchDocument = HydratedDocument<IMatch>;

const teamPlayerSchema = new Schema<TeamPlayer>(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER'],
      default: 'ALL_ROUNDER'
    }
  },
  { _id: false }
);

const teamSchema = new Schema<Team>(
  {
    code: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 6 },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    color: { type: String, trim: true, default: '#22c55e' },
    players: { type: [teamPlayerSchema], default: [] }
  },
  { _id: false }
);

const tossSchema = new Schema<TossInfo>(
  {
    winnerCode: { type: String, required: true, trim: true, uppercase: true },
    decision: { type: String, required: true, enum: ['BAT', 'BOWL'] }
  },
  { _id: false }
);

const extrasSchema = new Schema<ExtrasBreakdown>(
  {
    wides: { type: Number, required: true, min: 0, default: 0 },
    noBalls: { type: Number, required: true, min: 0, default: 0 },
    byes: { type: Number, required: true, min: 0, default: 0 },
    legByes: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0, default: 0 }
  },
  { _id: false }
);

const batterEntrySchema = new Schema<BatterScorecardEntry>(
  {
    playerId: { type: String, required: true },
    name: { type: String, required: true },
    runs: { type: Number, required: true, min: 0, default: 0 },
    balls: { type: Number, required: true, min: 0, default: 0 },
    fours: { type: Number, required: true, min: 0, default: 0 },
    sixes: { type: Number, required: true, min: 0, default: 0 },
    strikeRate: { type: Number, required: true, min: 0, default: 0 },
    dismissal: { type: String, required: true, default: 'not out' },
    isOut: { type: Boolean, required: true, default: false },
    isOnStrike: { type: Boolean, required: true, default: false }
  },
  { _id: false }
);

const bowlerEntrySchema = new Schema<BowlerScorecardEntry>(
  {
    playerId: { type: String, required: true },
    name: { type: String, required: true },
    legalBalls: { type: Number, required: true, min: 0, default: 0 },
    overs: { type: String, required: true, default: '0.0' },
    runsConceded: { type: Number, required: true, min: 0, default: 0 },
    wickets: { type: Number, required: true, min: 0, default: 0 },
    economy: { type: Number, required: true, min: 0, default: 0 },
    wides: { type: Number, required: true, min: 0, default: 0 },
    noBalls: { type: Number, required: true, min: 0, default: 0 }
  },
  { _id: false }
);

const fallOfWicketSchema = new Schema<FallOfWicket>(
  {
    wicketNumber: { type: Number, required: true, min: 1 },
    score: { type: Number, required: true, min: 0 },
    overs: { type: String, required: true },
    batterName: { type: String, required: true },
    seq: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const inningsSummarySchema = new Schema<InningsSummary>(
  {
    number: { type: Number, required: true, enum: [1, 2, 3, 4] },
    battingCode: { type: String, required: true, trim: true, uppercase: true },
    bowlingCode: { type: String, required: true, trim: true, uppercase: true },
    runs: { type: Number, required: true, min: 0, default: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10, default: 0 },
    legalBalls: { type: Number, required: true, min: 0, default: 0 },
    overs: { type: String, required: true, default: '0.0' },
    target: { type: Number, min: 1 },
    runRate: { type: Number, min: 0, default: 0 },
    requiredRunRate: { type: Number, default: null },
    extras: { type: extrasSchema, default: undefined },
    strikerId: { type: String, default: null },
    nonStrikerId: { type: String, default: null },
    bowlerId: { type: String, default: null },
    nextBatterIndex: { type: Number, min: 0, default: 2 },
    battingCard: { type: [batterEntrySchema], default: undefined },
    bowlingCard: { type: [bowlerEntrySchema], default: undefined },
    fallOfWickets: { type: [fallOfWicketSchema], default: undefined }
  },
  { _id: false }
);

const simulatorSchema = new Schema<ISimulatorLease>(
  {
    active: { type: Boolean, required: true, default: false },
    intervalMs: { type: Number, required: true, default: 3000, min: 500, max: 10000 },
    ownerInstanceId: { type: String, default: null },
    leaseUntil: { type: Date, default: null },
    lastTickAt: { type: Date, default: null }
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    _id: {
      type: String,
      required: true,
      trim: true
    },
    title: {
      type: String,
      required: [true, 'Match title is required'],
      trim: true,
      minlength: [3, 'Match title must be at least 3 characters'],
      maxlength: [120, 'Match title must be at most 120 characters']
    },
    format: {
      type: String,
      enum: ['TEST', 'ODI', 'T20', 'T10', 'T5', 'CUSTOM'] satisfies MatchFormat[],
      default: 'T5',
      required: true
    },
    oversLimit: {
      type: Number,
      required: false,
      min: [1, 'oversLimit must be at least 1'],
      max: [50, 'oversLimit must be at most 50'],
      default: null
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'LIVE', 'INNINGS_BREAK', 'COMPLETED'] satisfies MatchStatus[],
      default: 'UPCOMING',
      required: true
    },
    venue: {
      type: String,
      trim: true,
      maxlength: [120, 'Venue must be at most 120 characters'],
      default: ''
    },
    startTime: {
      type: Date,
      default: null
    },
    predictionDeadline: {
      type: Date,
      default: null
    },
    isDemo: {
      type: Boolean,
      required: true,
      default: false
    },
    sourceType: {
      type: String,
      enum: ['REAL_API', 'SIMULATOR', 'API_UNAVAILABLE'] satisfies MatchSourceType[],
      default: 'SIMULATOR',
      required: true
    },
    provider: {
      type: String,
      enum: ['sportscore', 'cricketdata', null],
      default: null
    },
    providerMatchId: {
      type: String,
      trim: true,
      default: null
    },
    lastSyncedAt: {
      type: Date,
      default: null
    },
    dataUpdatedAt: {
      type: Date,
      default: null
    },
    sourceStatus: {
      type: String,
      enum: ['ok', 'stale', 'unavailable'] satisfies MatchSourceStatus[],
      default: 'ok',
      required: true
    },
    seriesName: {
      type: String,
      trim: true,
      default: null
    },
    coverage: {
      type: new Schema<CricketCoverageInfo>(
        {
          liveScores: { type: Boolean, default: false },
          fixtures: { type: Boolean, default: false },
          scorecard: { type: Boolean, default: false },
          ballByBall: { type: Boolean, default: false },
          teams: { type: Boolean, default: false },
          players: { type: Boolean, default: false },
          series: { type: Boolean, default: false }
        },
        { _id: false }
      ),
      default: undefined
    },
    attribution: {
      type: new Schema<ProviderAttribution>(
        {
          label: { type: String, required: true, trim: true },
          url: { type: String, required: true, trim: true }
        },
        { _id: false }
      ),
      default: null
    },
    cycle: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    teams: {
      type: [teamSchema],
      required: true,
      validate: {
        validator(value: Team[]): boolean {
          return (
            Array.isArray(value) &&
            value.length === 2 &&
            value[0]?.code.toUpperCase() !== value[1]?.code.toUpperCase()
          );
        },
        message: 'A match must have exactly 2 distinct teams'
      }
    },
    toss: {
      type: tossSchema,
      default: null
    },
    currentInnings: {
      type: Number,
      enum: [1, 2, 3, 4],
      default: 1,
      required: true
    },
    innings: {
      type: [inningsSummarySchema],
      default: []
    },
    seq: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    version: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    resultText: {
      type: String,
      trim: true,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    },
    simulator: {
      type: simulatorSchema,
      default: () => ({
        active: false,
        intervalMs: 3000,
        ownerInstanceId: null,
        leaseUntil: null,
        lastTickAt: null
      })
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

matchSchema.index({ status: 1 });
matchSchema.index({ status: 1, startTime: -1 });
matchSchema.index({ status: 1, completedAt: 1 });
matchSchema.index(
  { provider: 1, providerMatchId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      provider: { $type: 'string' },
      providerMatchId: { $type: 'string' }
    }
  }
);

export const MatchModel: Model<IMatch> =
  (mongoose.models.Match as Model<IMatch> | undefined) ??
  mongoose.model<IMatch>('Match', matchSchema);

export function toPublicMatch(doc: MatchDocument): Match {
  const plain = doc.toObject<IMatch>();
  const firstTeam = plain.teams[0];
  const secondTeam = plain.teams[1];
  if (!firstTeam || !secondTeam) {
    throw new Error(`Match "${plain._id}" is missing required pair of teams`);
  }

  return {
    id: plain._id,
    title: plain.title,
    format: plain.format,
    oversLimit: plain.oversLimit,
    status: plain.status,
    venue: plain.venue,
    startTime: plain.startTime ? new Date(plain.startTime).toISOString() : null,
    predictionDeadline: plain.predictionDeadline
      ? new Date(plain.predictionDeadline).toISOString()
      : null,
    isDemo: plain.isDemo ?? plain._id === 'demo',
    sourceType:
      plain.sourceType ?? (plain.provider ? 'REAL_API' : 'SIMULATOR'),
    provider: plain.provider ?? null,
    providerMatchId: plain.providerMatchId ?? null,
    lastSyncedAt: plain.lastSyncedAt ? new Date(plain.lastSyncedAt).toISOString() : null,
    dataUpdatedAt: plain.dataUpdatedAt ? new Date(plain.dataUpdatedAt).toISOString() : null,
    sourceStatus: plain.sourceStatus ?? 'ok',
    seriesName: plain.seriesName ?? null,
    ...(plain.coverage
      ? {
          coverage: {
            liveScores: Boolean(plain.coverage.liveScores),
            fixtures: Boolean(plain.coverage.fixtures),
            scorecard: Boolean(plain.coverage.scorecard),
            ballByBall: Boolean(plain.coverage.ballByBall),
            teams: Boolean(plain.coverage.teams),
            players: Boolean(plain.coverage.players),
            series: Boolean(plain.coverage.series)
          },
          ballByBallAvailable: Boolean(plain.coverage.ballByBall)
        }
      : {
          ballByBallAvailable: !plain.provider
        }),
    attribution: plain.attribution
      ? { label: plain.attribution.label, url: plain.attribution.url }
      : null,
    cycle: plain.cycle,
    teams: [
      {
        code: firstTeam.code,
        name: firstTeam.name,
        color: firstTeam.color,
        players: firstTeam.players.map((player) => ({
          id: player.id,
          name: player.name,
          role: player.role
        }))
      },
      {
        code: secondTeam.code,
        name: secondTeam.name,
        color: secondTeam.color,
        players: secondTeam.players.map((player) => ({
          id: player.id,
          name: player.name,
          role: player.role
        }))
      }
    ],
    toss: plain.toss
      ? {
          winnerCode: plain.toss.winnerCode,
          decision: plain.toss.decision
        }
      : null,
    currentInnings: plain.currentInnings,
    innings: plain.innings.map((inn) => ({
      number: inn.number,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: inn.overs,
      ...(inn.target !== undefined ? { target: inn.target } : {}),
      ...(inn.runRate !== undefined ? { runRate: inn.runRate } : {}),
      ...(inn.requiredRunRate !== undefined ? { requiredRunRate: inn.requiredRunRate } : {}),
      ...(inn.extras ? { extras: { ...inn.extras } } : {}),
      ...(inn.strikerId !== undefined ? { strikerId: inn.strikerId } : {}),
      ...(inn.nonStrikerId !== undefined ? { nonStrikerId: inn.nonStrikerId } : {}),
      ...(inn.bowlerId !== undefined ? { bowlerId: inn.bowlerId } : {}),
      ...(inn.nextBatterIndex !== undefined ? { nextBatterIndex: inn.nextBatterIndex } : {}),
      ...(inn.battingCard ? { battingCard: inn.battingCard.map((b) => ({ ...b })) } : {}),
      ...(inn.bowlingCard ? { bowlingCard: inn.bowlingCard.map((b) => ({ ...b })) } : {}),
      ...(inn.fallOfWickets ? { fallOfWickets: inn.fallOfWickets.map((f) => ({ ...f })) } : {})
    })),
    seq: plain.seq,
    version: plain.version,
    resultText: plain.resultText,
    simulator: {
      active: plain.simulator?.active ?? false,
      intervalMs: plain.simulator?.intervalMs ?? 3000,
      lastTickAt: plain.simulator?.lastTickAt ? new Date(plain.simulator.lastTickAt).toISOString() : null
    },
    createdAt: new Date(plain.createdAt).toISOString(),
    updatedAt: new Date(plain.updatedAt).toISOString()
  };
}
