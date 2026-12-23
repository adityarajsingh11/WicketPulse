import mongoose, { type Model, Schema, Types } from 'mongoose';
import type { MatchOutcomeType } from '@shared/types';

export interface IPredictionSettlement {
  matchId: string;
  cycle: number;
  isDemo: boolean;
  outcome: MatchOutcomeType;
  verified: boolean;
  source: 'official' | 'simulator';
  winnerCode: string | null;
  tossWinnerCode: string | null;
  firstInningsScore: number | null;
  settledCount: number;
  wonCount: number;
  lostCount: number;
  voidCount: number;
  totalPointsAwarded: number;
  settledBy: Types.ObjectId | null;
  settledAt: Date;
}

const predictionSettlementSchema = new Schema<IPredictionSettlement>(
  {
    matchId: { type: String, required: true, trim: true },
    cycle: { type: Number, required: true, min: 1 },
    isDemo: { type: Boolean, required: true, default: false },
    outcome: {
      type: String,
      required: true,
      enum: ['NORMAL', 'TIE', 'ABANDONED', 'NO_RESULT'] satisfies MatchOutcomeType[]
    },
    verified: { type: Boolean, required: true, default: true },
    source: { type: String, required: true, enum: ['official', 'simulator'], default: 'official' },
    winnerCode: { type: String, default: null },
    tossWinnerCode: { type: String, default: null },
    firstInningsScore: { type: Number, default: null },
    settledCount: { type: Number, required: true, default: 0 },
    wonCount: { type: Number, required: true, default: 0 },
    lostCount: { type: Number, required: true, default: 0 },
    voidCount: { type: Number, required: true, default: 0 },
    totalPointsAwarded: { type: Number, required: true, default: 0 },
    settledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    settledAt: { type: Date, required: true, default: () => new Date() }
  },
  {
    versionKey: false
  }
);

// Enforces idempotent settlement — a match cycle can only be settled once!
predictionSettlementSchema.index({ matchId: 1, cycle: 1 }, { unique: true });

export const PredictionSettlementModel: Model<IPredictionSettlement> =
  (mongoose.models.PredictionSettlement as Model<IPredictionSettlement> | undefined) ??
  mongoose.model<IPredictionSettlement>('PredictionSettlement', predictionSettlementSchema);
