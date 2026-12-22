import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AuthResponse, User } from '@shared/types';
import type { AppEnv } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { toPublicUser, UserModel } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import type { LoginBody, SignupBody } from '../utils/validation.js';

const BCRYPT_ROUNDS = 10;

function ensureJwtSecret(env: AppEnv): string {
  if (!env.jwtSecret) {
    throw new AppError(
      'Authentication service is not configured (missing JWT_SECRET)',
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'JWT_NOT_CONFIGURED'
    );
  }
  return env.jwtSecret;
}

function signAccessToken(user: User, env: AppEnv): string {
  const secret = ensureJwtSecret(env);
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn']
  };
  return jwt.sign({ sub: user.id, role: user.role }, secret, options);
}

export async function signupUser(input: SignupBody, env: AppEnv): Promise<AuthResponse> {
  ensureJwtSecret(env);

  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError(
      'An account with this email already exists',
      HTTP_STATUS.CONFLICT,
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  // Public registration MUST always receive the "fan" role.
  const userDoc = await UserModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'fan'
  });

  const user = toPublicUser(userDoc);
  const token = signAccessToken(user, env);
  return { token, user };
}

export async function loginUser(input: LoginBody, env: AppEnv): Promise<AuthResponse> {
  ensureJwtSecret(env);

  const normalizedEmail = input.email.trim().toLowerCase();
  const userDoc = await UserModel.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!userDoc) {
    throw new AppError(
      'Invalid email or password',
      HTTP_STATUS.UNAUTHORIZED,
      'INVALID_CREDENTIALS'
    );
  }

  const isPasswordValid = await bcrypt.compare(input.password, userDoc.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(
      'Invalid email or password',
      HTTP_STATUS.UNAUTHORIZED,
      'INVALID_CREDENTIALS'
    );
  }

  const user = toPublicUser(userDoc);
  const token = signAccessToken(user, env);
  return { token, user };
}
