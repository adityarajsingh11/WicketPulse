import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

function formatZodIssues(issues: readonly { path: (string | number)[]; message: string }[]) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message
  }));
}

export function validateBody<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid request body',
          HTTP_STATUS.BAD_REQUEST,
          'VALIDATION_ERROR',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateParams<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(
        new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid route parameters',
          HTTP_STATUS.BAD_REQUEST,
          'INVALID_PARAMS',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    req.params = parsed.data as Record<string, string>;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid query parameters',
          HTTP_STATUS.BAD_REQUEST,
          'INVALID_QUERY',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    resAssignQuery(req, parsed.data as Record<string, unknown>);
    next();
  };
}

function resAssignQuery(req: { query: unknown }, value: Record<string, unknown>): void {
  Object.keys(req.query as Record<string, unknown>).forEach((key) => {
    delete (req.query as Record<string, unknown>)[key];
  });
  Object.assign(req.query as Record<string, unknown>, value);
}
