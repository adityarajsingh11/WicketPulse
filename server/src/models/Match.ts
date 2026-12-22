import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose';
import type {
  InningsSummary,
  Match,
  MatchFormat,
  MatchStatus,
  Team,
  TeamPlayer,
  TossInfo
} from '@shared/types';

export interface IMatch {
  _id: string;
  title: string;
  format: MatchFormat;
  oversLimit: number;
  status: MatchStatus;
  venue: string;
  startTime: Date | null;
  cycle: number;
  teams: Team[];
  toss: TossInfo | null;
  currentInnings: 1 | 2;
  innings: InningsSummary[];
  seq: number;
  version: number;
  resultText: string | null;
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

const inningsSummarySchema = new Schema<InningsSummary>(
  {
    number: { type: Number, required: true, enum: [1, 2] },
    battingCode: { type: String, required: true, trim: true, uppercase: true },
    bowlingCode: { type: String, required: true, trim: true, uppercase: true },
    runs: { type: Number, required: true, min: 0, default: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10, default: 0 },
    legalBalls: { type: Number, required: true, min: 0, default: 0 },
    overs: { type: String, required: true, default: '0.0' },
    target: { type: Number, min: 1 }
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
      enum: ['T5', 'T20', 'ODI', 'CUSTOM'] satisfies MatchFormat[],
      default: 'T5',
      required: true
    },
    oversLimit: {
      type: Number,
      required: true,
      min: [1, 'oversLimit must be at least 1'],
      max: [50, 'oversLimit must be at most 50'],
      default: 5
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
      enum: [1, 2],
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

export const MatchModel: Model<IMatch> =
  (mongoose.models.Match as Model<IMatch> | undefined) ??
  mongoose.model<IMatch>('Match', matchSchema);

export function toPublicMatch(doc: MatchDocument): Match {
  const firstTeam = doc.teams[0];
  const secondTeam = doc.teams[1];
  if (!firstTeam || !secondTeam) {
    throw new Error(`Match "${doc._id}" is missing required pair of teams`);
  }

  return {
    id: doc._id,
    title: doc.title,
    format: doc.format,
    oversLimit: doc.oversLimit,
    status: doc.status,
    venue: doc.venue,
    startTime: doc.startTime ? doc.startTime.toISOString() : null,
    cycle: doc.cycle,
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
    toss: doc.toss
      ? {
          winnerCode: doc.toss.winnerCode,
          decision: doc.toss.decision
        }
      : null,
    currentInnings: doc.currentInnings,
    innings: doc.innings.map((inn) => ({
      number: inn.number,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: inn.overs,
      ...(inn.target !== undefined ? { target: inn.target } : {})
    })),
    seq: doc.seq,
    version: doc.version,
    resultText: doc.resultText,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}
