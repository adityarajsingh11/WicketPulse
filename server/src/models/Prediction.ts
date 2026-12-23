import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose';
import type { MatchPrediction, PredictionStatus, PredictionType } from '@shared/types';

export interface IPrediction {
  matchId: string;
  cycle: number;
  isDemo: boolean;
  userId: Types.ObjectId;
  userName: string;
  type: PredictionType;
  value: string;
  status: PredictionStatus;
  pointsAwarded: number;
  actualValue: string | null;
  settledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PredictionDocument = HydratedDocument<IPrediction>;

const predictionSchema = new Schema<IPrediction>(
  {
    matchId: { type: String, required: true, trim: true },
    cycle: { type: Number, required: true, min: 1, default: 1 },
    isDemo: { type: Boolean, required: true, default: false },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true, maxlength: 80 },
    type: {
      type: String,
      required: true,
      enum: ['MATCH_WINNER', 'TOSS_WINNER', 'FIRST_INNINGS_SCORE'] satisfies PredictionType[]
    },
    value: { type: String, required: true, trim: true, maxlength: 40 },
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'WON', 'LOST', 'VOID'] satisfies PredictionStatus[],
      default: 'PENDING'
    },
    pointsAwarded: { type: Number, required: true, min: 0, default: 0 },
    actualValue: { type: String, default: null },
    settledAt: { type: Date, default: null }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// One prediction per user, match, prediction type, and cycle (allows edit before lock)
predictionSchema.index({ matchId: 1, userId: 1, type: 1, cycle: 1 }, { unique: true });
predictionSchema.index({ matchId: 1, cycle: 1, status: 1 });
predictionSchema.index({ userId: 1, createdAt: -1 });
predictionSchema.index({ status: 1, settledAt: -1 });

export const PredictionModel: Model<IPrediction> =
  (mongoose.models.Prediction as Model<IPrediction> | undefined) ??
  mongoose.model<IPrediction>('Prediction', predictionSchema);

export function toPublicPrediction(doc: PredictionDocument | (IPrediction & { _id: Types.ObjectId })): MatchPrediction {
  return {
    id: doc._id.toString(),
    matchId: doc.matchId,
    cycle: doc.cycle,
    isDemo: doc.isDemo,
    userId: doc.userId.toString(),
    userName: doc.userName,
    type: doc.type,
    value: doc.value,
    status: doc.status,
    pointsAwarded: doc.pointsAwarded,
    actualValue: doc.actualValue,
    settledAt: doc.settledAt ? new Date(doc.settledAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString()
  };
}
