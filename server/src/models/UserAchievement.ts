import mongoose, { type Model, Schema, Types } from 'mongoose';
import type { AchievementBadge, AchievementCode } from '@shared/types';

export interface IUserAchievement {
  userId: Types.ObjectId;
  code: AchievementCode;
  title: string;
  description: string;
  awardedAt: Date;
}

const userAchievementSchema = new Schema<IUserAchievement>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    code: {
      type: String,
      required: true,
      enum: [
        'FIRST_PREDICTION',
        'FIRST_WIN',
        'FIVE_WINS',
        'CENTURION',
        'SHARPSHOOTER',
        'CHAT_STARTER'
      ] satisfies AchievementCode[]
    },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    awardedAt: { type: Date, required: true, default: () => new Date() }
  },
  {
    versionKey: false
  }
);

// Prevent duplicate achievement awards per user
userAchievementSchema.index({ userId: 1, code: 1 }, { unique: true });

export const UserAchievementModel: Model<IUserAchievement> =
  (mongoose.models.UserAchievement as Model<IUserAchievement> | undefined) ??
  mongoose.model<IUserAchievement>('UserAchievement', userAchievementSchema);

export function toPublicAchievement(doc: IUserAchievement): AchievementBadge {
  return {
    code: doc.code,
    title: doc.title,
    description: doc.description,
    awardedAt: new Date(doc.awardedAt).toISOString()
  };
}
