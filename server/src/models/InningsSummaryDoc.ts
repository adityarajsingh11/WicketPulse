import mongoose, { type HydratedDocument, type Model, Schema, type Types } from 'mongoose';
import type { CommentarySource, InningsAiSummary } from '@shared/types';

export interface IInningsSummaryDoc {
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  battingCode: string;
  bowlingCode: string;
  runs: number;
  wickets: number;
  overs: string;
  summary: string;
  highlights: string[];
  source: CommentarySource;
  isAiGenerated: boolean;
  model: string | null;
  generatedAt: Date;
}

export type InningsSummaryDocument = HydratedDocument<IInningsSummaryDoc>;

const inningsSummaryDocSchema = new Schema<IInningsSummaryDoc>(
  {
    matchId: { type: String, required: true, trim: true },
    cycle: { type: Number, required: true, min: 1 },
    innings: { type: Number, required: true, enum: [1, 2] },
    battingCode: { type: String, required: true, trim: true, uppercase: true },
    bowlingCode: { type: String, required: true, trim: true, uppercase: true },
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10 },
    overs: { type: String, required: true },
    summary: { type: String, required: true, trim: true, maxlength: 1000 },
    highlights: {
      type: [String],
      required: true,
      validate: {
        validator(val: string[]): boolean {
          return Array.isArray(val) && val.length === 3;
        },
        message: 'Innings summary must contain exactly 3 highlights'
      }
    },
    source: {
      type: String,
      required: true,
      enum: ['gemini', 'groq', 'fallback'] satisfies CommentarySource[]
    },
    isAiGenerated: { type: Boolean, required: true, default: false },
    model: { type: String, default: null },
    generatedAt: { type: Date, required: true, default: () => new Date() }
  },
  {
    versionKey: false,
    timestamps: false
  }
);

// Strictly prevents duplicate summaries for the same match cycle & innings
inningsSummaryDocSchema.index({ matchId: 1, cycle: 1, innings: 1 }, { unique: true });

export const InningsSummaryModel: Model<IInningsSummaryDoc> =
  (mongoose.models.InningsSummary as Model<IInningsSummaryDoc> | undefined) ??
  mongoose.model<IInningsSummaryDoc>('InningsSummary', inningsSummaryDocSchema);

export function toPublicInningsSummary(
  doc: InningsSummaryDocument | (IInningsSummaryDoc & { _id: Types.ObjectId })
): InningsAiSummary {
  const h0 = doc.highlights[0] ?? 'Innings completed cleanly.';
  const h1 = doc.highlights[1] ?? 'Steady scoring throughout the innings.';
  const h2 = doc.highlights[2] ?? 'All stored deliveries accounted for.';

  return {
    id: doc._id.toString(),
    matchId: doc.matchId,
    cycle: doc.cycle,
    innings: doc.innings,
    battingCode: doc.battingCode,
    bowlingCode: doc.bowlingCode,
    runs: doc.runs,
    wickets: doc.wickets,
    overs: doc.overs,
    summary: doc.summary,
    highlights: [h0, h1, h2],
    source: doc.source,
    isAiGenerated: doc.isAiGenerated,
    model: doc.model,
    generatedAt: new Date(doc.generatedAt).toISOString()
  };
}
