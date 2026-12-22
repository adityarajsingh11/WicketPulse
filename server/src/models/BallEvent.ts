import mongoose, { type HydratedDocument, type Model, Schema } from 'mongoose';
import type {
  BallEvent,
  CommentarySource,
  CommentaryStatus,
  ExtraType,
  ScoreSnapshot,
  WicketInfo
} from '@shared/types';

export interface IBallEvent {
  matchId: string;
  seq: number;
  cycle: number;
  innings: 1 | 2;
  /** 1-based over number */
  over: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  runsBat: number;
  runsExtra: number;
  extraType: ExtraType;
  runsTotal: number;
  wicket: WicketInfo | null;
  score: ScoreSnapshot;
  batter: string;
  bowler: string;
  commentary: string | null;
  commentaryStatus: CommentaryStatus;
  commentarySource: CommentarySource | null;
  isAiGenerated: boolean;
  ts: Date;
}

export type BallEventDocument = HydratedDocument<IBallEvent>;

const wicketSchema = new Schema<WicketInfo>(
  {
    kind: {
      type: String,
      required: true,
      enum: ['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET']
    },
    dismissedPlayer: { type: String, required: true, trim: true },
    fielder: { type: String, trim: true, default: null }
  },
  { _id: false }
);

const scoreSnapshotSchema = new Schema<ScoreSnapshot>(
  {
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10 },
    overs: { type: String, required: true },
    legalBalls: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const ballEventSchema = new Schema<IBallEvent>(
  {
    matchId: { type: String, required: true, trim: true },
    seq: { type: Number, required: true, min: 1 },
    cycle: { type: Number, required: true, min: 1 },
    innings: { type: Number, required: true, enum: [1, 2] },
    over: { type: Number, required: true, min: 1 },
    ballInOver: { type: Number, required: true, min: 1 },
    isLegalDelivery: { type: Boolean, required: true },
    runsBat: { type: Number, required: true, min: 0, max: 6 },
    runsExtra: { type: Number, required: true, min: 0 },
    extraType: {
      type: String,
      required: true,
      enum: ['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'] satisfies ExtraType[]
    },
    runsTotal: { type: Number, required: true, min: 0 },
    wicket: { type: wicketSchema, default: null },
    score: { type: scoreSnapshotSchema, required: true },
    batter: { type: String, required: true, trim: true },
    bowler: { type: String, required: true, trim: true },
    commentary: { type: String, default: null },
    commentaryStatus: {
      type: String,
      required: true,
      enum: ['pending', 'ready'] satisfies CommentaryStatus[],
      default: 'pending'
    },
    commentarySource: {
      type: String,
      enum: ['gemini', 'groq', 'fallback', null],
      default: null
    },
    isAiGenerated: { type: Boolean, required: true, default: false },
    ts: { type: Date, required: true, default: () => new Date() }
  },
  {
    versionKey: false,
    timestamps: false
  }
);

// Enforces strictly unique sequence number per match and fast `?since=<seq>` replay
ballEventSchema.index({ matchId: 1, seq: 1 }, { unique: true });

// Supports fast per-cycle / innings / over aggregations (Phase 5 predictions & Phase 6 Ask AI)
ballEventSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 });

export const BallEventModel: Model<IBallEvent> =
  (mongoose.models.BallEvent as Model<IBallEvent> | undefined) ??
  mongoose.model<IBallEvent>('BallEvent', ballEventSchema);

export function toPublicBallEvent(doc: BallEventDocument | IBallEvent): BallEvent {
  return {
    type: 'ball',
    matchId: doc.matchId,
    seq: doc.seq,
    cycle: doc.cycle,
    innings: doc.innings,
    over: doc.over,
    ballInOver: doc.ballInOver,
    isLegalDelivery: doc.isLegalDelivery,
    runsBat: doc.runsBat,
    runsExtra: doc.runsExtra,
    extraType: doc.extraType,
    runsTotal: doc.runsTotal,
    wicket: doc.wicket
      ? {
          kind: doc.wicket.kind,
          dismissedPlayer: doc.wicket.dismissedPlayer,
          ...(doc.wicket.fielder ? { fielder: doc.wicket.fielder } : {})
        }
      : null,
    score: {
      runs: doc.score.runs,
      wickets: doc.score.wickets,
      overs: doc.score.overs,
      legalBalls: doc.score.legalBalls
    },
    batter: doc.batter,
    bowler: doc.bowler,
    commentary: doc.commentary,
    commentaryStatus: doc.commentaryStatus,
    commentarySource: doc.commentarySource,
    isAiGenerated: doc.isAiGenerated,
    ts: doc.ts instanceof Date ? doc.ts.toISOString() : new Date(doc.ts).toISOString()
  };
}
