import { Types } from 'mongoose';
import type { AchievementBadge, AchievementCode } from '@shared/types';
import { PredictionModel } from '../models/Prediction.js';
import { ChatMessageModel } from '../models/ChatMessage.js';
import { toPublicAchievement, UserAchievementModel } from '../models/UserAchievement.js';

interface BadgeDefinition {
  readonly code: AchievementCode;
  readonly title: string;
  readonly description: string;
}

const BADGE_CATALOG: Readonly<Record<AchievementCode, BadgeDefinition>> = Object.freeze({
  FIRST_PREDICTION: {
    code: 'FIRST_PREDICTION',
    title: 'First Call',
    description: 'Submitted your first match prediction.'
  },
  FIRST_WIN: {
    code: 'FIRST_WIN',
    title: 'On the Board',
    description: 'Won your first settled prediction.'
  },
  FIVE_WINS: {
    code: 'FIVE_WINS',
    title: 'Sharp Predictor',
    description: 'Won 5 settled predictions.'
  },
  CENTURION: {
    code: 'CENTURION',
    title: 'Centurion',
    description: 'Earned 100 or more total prediction points.'
  },
  SHARPSHOOTER: {
    code: 'SHARPSHOOTER',
    title: 'Sharpshooter',
    description: 'Reached 60%+ accuracy across at least 5 settled predictions.'
  },
  CHAT_STARTER: {
    code: 'CHAT_STARTER',
    title: 'Crowd Voice',
    description: 'Sent your first message in a live match chat room.'
  }
});

async function awardBadgeIfMissing(userId: Types.ObjectId, code: AchievementCode): Promise<void> {
  const definition = BADGE_CATALOG[code];
  try {
    await UserAchievementModel.updateOne(
      { userId, code },
      {
        $setOnInsert: {
          userId,
          code: definition.code,
          title: definition.title,
          description: definition.description,
          awardedAt: new Date()
        }
      },
      { upsert: true }
    );
  } catch (err) {
    // Ignore duplicate key races cleanly
    const errCode = (err as { code?: number }).code;
    if (errCode !== 11000) {
      throw err;
    }
  }
}

export async function evaluatePredictionAchievements(userIdStr: string): Promise<void> {
  if (!Types.ObjectId.isValid(userIdStr)) return;
  const userId = new Types.ObjectId(userIdStr);

  const [totalPredictions, wonCount, lostCount, pointsAgg] = await Promise.all([
    PredictionModel.countDocuments({ userId }),
    PredictionModel.countDocuments({ userId, status: 'WON' }),
    PredictionModel.countDocuments({ userId, status: 'LOST' }),
    PredictionModel.aggregate<{ totalPoints: number }>([
      { $match: { userId, status: { $in: ['WON', 'LOST'] } } },
      { $group: { _id: null, totalPoints: { $sum: '$pointsAwarded' } } }
    ])
  ]);

  const totalPoints = pointsAgg[0]?.totalPoints ?? 0;
  const settledDecided = wonCount + lostCount;
  const accuracy = settledDecided > 0 ? (wonCount / settledDecided) * 100 : 0;

  if (totalPredictions >= 1) await awardBadgeIfMissing(userId, 'FIRST_PREDICTION');
  if (wonCount >= 1) await awardBadgeIfMissing(userId, 'FIRST_WIN');
  if (wonCount >= 5) await awardBadgeIfMissing(userId, 'FIVE_WINS');
  if (totalPoints >= 100) await awardBadgeIfMissing(userId, 'CENTURION');
  if (settledDecided >= 5 && accuracy >= 60) await awardBadgeIfMissing(userId, 'SHARPSHOOTER');
}

export async function evaluateChatAchievements(userIdStr: string): Promise<void> {
  if (!Types.ObjectId.isValid(userIdStr)) return;
  const userId = new Types.ObjectId(userIdStr);

  const count = await ChatMessageModel.countDocuments({ userId });
  if (count >= 1) {
    await awardBadgeIfMissing(userId, 'CHAT_STARTER');
  }
}

export async function getUserAchievements(userIdStr: string): Promise<AchievementBadge[]> {
  if (!Types.ObjectId.isValid(userIdStr)) return [];
  const docs = await UserAchievementModel.find({ userId: new Types.ObjectId(userIdStr) })
    .sort({ awardedAt: -1 })
    .lean();
  return docs.map((doc) => toPublicAchievement(doc));
}
