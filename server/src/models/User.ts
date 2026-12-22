import mongoose, { type HydratedDocument, type Model, Schema } from 'mongoose';
import type { User, UserRole } from '@shared/types';

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: [254, 'Email must be at most 254 characters']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false
    },
    role: {
      type: String,
      enum: {
        values: ['fan', 'admin'] satisfies UserRole[],
        message: 'Role must be either "fan" or "admin"'
      },
      default: 'fan',
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        const { _id, passwordHash: _passwordHash, ...rest } = ret as {
          _id: unknown;
          passwordHash?: string;
          [key: string]: unknown;
        };
        return {
          id: String(_id),
          ...rest
        };
      }
    }
  }
);

// Unique email index (case-insensitive via lowercase normalization)
userSchema.index({ email: 1 }, { unique: true });

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser> | undefined) ?? mongoose.model<IUser>('User', userSchema);

export function toPublicUser(doc: UserDocument): User {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    createdAt: doc.createdAt.toISOString()
  };
}
