import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose';
import type { ChatMessage, UserRole } from '@shared/types';

export interface IChatMessage {
  matchId: string;
  userId: Types.ObjectId;
  userName: string;
  role: UserRole;
  text: string;
  clientMessageId: string | null;
  createdAt: Date;
}

export type ChatMessageDocument = HydratedDocument<IChatMessage>;

const chatMessageSchema = new Schema<IChatMessage>(
  {
    matchId: { type: String, required: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true, maxlength: 80 },
    role: {
      type: String,
      required: true,
      enum: ['fan', 'admin'] satisfies UserRole[]
    },
    text: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [300, 'Message must be at most 300 characters']
    },
    clientMessageId: {
      type: String,
      trim: true,
      maxlength: 64,
      default: null
    },
    createdAt: {
      type: Date,
      required: true,
      default: () => new Date()
    }
  },
  {
    versionKey: false,
    timestamps: false
  }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });
chatMessageSchema.index(
  { matchId: 1, userId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } }
  }
);

export const ChatMessageModel: Model<IChatMessage> =
  (mongoose.models.ChatMessage as Model<IChatMessage> | undefined) ??
  mongoose.model<IChatMessage>('ChatMessage', chatMessageSchema);

export function toPublicChatMessage(
  doc: ChatMessageDocument | (IChatMessage & { _id: Types.ObjectId })
): ChatMessage {
  return {
    id: doc._id.toString(),
    matchId: doc.matchId,
    userId: doc.userId.toString(),
    userName: doc.userName,
    role: doc.role,
    text: doc.text,
    ...(doc.clientMessageId ? { clientMessageId: doc.clientMessageId } : {}),
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
