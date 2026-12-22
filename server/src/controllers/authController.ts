import type { RequestHandler } from 'express';
import type { AuthResponse, MeResponse } from '@shared/types';
import type { AppEnv } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { loginUser, signupUser } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { LoginBody, SignupBody } from '../utils/validation.js';

export function createAuthControllers(env: AppEnv): {
  signup: RequestHandler;
  login: RequestHandler;
  me: RequestHandler;
} {
  const signup: RequestHandler = asyncHandler(async (req, res) => {
    const result: AuthResponse = await signupUser(req.body as SignupBody, env);
    res.status(HTTP_STATUS.CREATED).json(result);
  });

  const login: RequestHandler = asyncHandler(async (req, res) => {
    const result: AuthResponse = await loginUser(req.body as LoginBody, env);
    res.status(HTTP_STATUS.OK).json(result);
  });

  const me: RequestHandler = (req, res, next) => {
    if (!req.user) {
      next(new AppError('Authentication is required', HTTP_STATUS.UNAUTHORIZED, 'AUTH_REQUIRED'));
      return;
    }
    const payload: MeResponse = { user: req.user };
    res.status(HTTP_STATUS.OK).json(payload);
  };

  return { signup, login, me };
}
