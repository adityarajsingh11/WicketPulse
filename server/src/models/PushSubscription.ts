import mongoose, { type HydratedDocument, Schema } from 'mongoose';

export interface IPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId?: string | null;
  matchId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PushSubscriptionDocument = HydratedDocument<IPushSubscription>;

const pushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    keys: {
      p256dh: { type: String, required: true, trim: true },
      auth: { type: String, required: true, trim: true }
    },
    userId: {
      type: String,
      default: null,
      index: true
    },
    matchId: {
      type: String,
      default: null,
      index: true
    }
  },
  {
    collection: 'push_subscriptions',
    timestamps: true
  }
);

export const PushSubscriptionModel =
  (mongoose.models.PushSubscription as mongoose.Model<IPushSubscription> | undefined) ??
  mongoose.model<IPushSubscription>('PushSubscription', pushSubscriptionSchema);
