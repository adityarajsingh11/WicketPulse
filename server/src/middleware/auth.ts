import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import mongoose from 'mongoose';
import type { UserRole } from '@shared/types';
import type { AppEnv } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { toPublicUser, UserModel } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  const parts = headerValue.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }
  return parts[1].trim();
}

export interface AuthMiddleware {
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
  requireRole: (...roles: UserRole[]) => RequestHandler;
  requireAdmin: RequestHandler;
}

export function createAuthMiddleware(env: AppEnv): AuthMiddleware {
  const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(
        'Authentication token is required (Authorization: Bearer <token>)',
        HTTP_STATUS.UNAUTHORIZED,
        'AUTH_REQUIRED'
      );
    }

    if (!env.jwtSecret) {
      throw new AppError(
        'Authentication service is not configured (missing JWT_SECRET)',
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'JWT_NOT_CONFIGURED'
      );
    }

    let decoded: AccessTokenPayload;
    try {
      const verified = jwt.verify(token, env.jwtSecret);
      if (
        typeof verified !== 'object' ||
        verified === null ||
        typeof verified.sub !== 'string' ||
        !mongoose.Types.ObjectId.isValid(verified.sub)
      ) {
        throw new Error('Malformed token payload');
      }
      decoded = verified as AccessTokenPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new AppError('Authentication token has expired', HTTP_STATUS.UNAUTHORIZED, 'TOKEN_EXPIRED');
      }
      throw new AppError('Invalid authentication token', HTTP_STATUS.UNAUTHORIZED, 'INVALID_TOKEN');
    }

    const userDoc = await UserModel.findById(decoded.sub);
    if (!userDoc) {
      throw new AppError(
        'Authenticated user account no longer exists',
        HTTP_STATUS.UNAUTHORIZED,
        'INVALID_TOKEN'
      );
    }

    req.user = toPublicUser(userDoc);
    next();
  });

  const requireRole = (...allowedRoles: UserRole[]): RequestHandler => {
    return (req, _res, next) => {
      if (!req.user) {
        next(new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED'));
        return;
      }

      if (!allowedRoles.includes(req.user.role)) {
        next(
          new AppError(
            'You do not have permission to perform this action',
            HTTP_STATUS.FORBIDDEN,
            'FORBIDDEN'
          )
        );
        return;
      }

      next();
    };
  };

  const optionalAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token || !env.jwtSecret) {
      next();
      return;
    }

    try {
      const verified = jwt.verify(token, env.jwtSecret);
      if (
        typeof verified === 'object' &&
        verified !== null &&
        typeof verified.sub === 'string' &&
        mongoose.Types.ObjectId.isValid(verified.sub)
      ) {
        const userDoc = await UserModel.findById(verified.sub);
        if (userDoc) {
          req.user = toPublicUser(userDoc);
        }
      }
    } catch {
      // Optional auth ignores invalid/expired tokens and proceeds as guest
    }
    next();
  });

  return {
    requireAuth,
    optionalAuth,
    requireRole,
    requireAdmin: requireRole('admin')
  };
}
