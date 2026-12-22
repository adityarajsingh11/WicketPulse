import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import type { ApiErrorResponse } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

interface HttpLikeError extends Error {
  statusCode?: number;
  code?: string | number;
  type?: string;
  details?: unknown;
  keyValue?: Record<string, unknown>;
}

export interface ErrorHandlerOptions {
  isProduction?: boolean;
  isTest?: boolean;
}

export function createErrorHandler({
  isProduction = false,
  isTest = false
}: ErrorHandlerOptions = {}): ErrorRequestHandler {
  return (err: unknown, _req, res, _next) => {
    const errorObj: HttpLikeError =
      err instanceof Error ? (err as HttpLikeError) : new Error('An unexpected error occurred');

    let statusCode =
      err instanceof AppError
        ? err.statusCode
        : (errorObj.statusCode ?? HTTP_STATUS.INTERNAL_SERVER_ERROR);
    let code =
      err instanceof AppError
        ? err.code
        : typeof errorObj.code === 'string'
          ? errorObj.code
          : 'INTERNAL_ERROR';
    let message = errorObj.message || 'An unexpected error occurred';
    let details = err instanceof AppError ? err.details : errorObj.details;

    // Malformed JSON payload from express.json()
    if (errorObj.type === 'entity.parse.failed') {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      code = 'INVALID_JSON';
      message = 'Request body contains invalid JSON';
    }

    // Payload exceeded configured JSON_BODY_LIMIT
    if (errorObj.type === 'entity.too.large') {
      statusCode = HTTP_STATUS.PAYLOAD_TOO_LARGE;
      code = 'PAYLOAD_TOO_LARGE';
      message = 'Request payload exceeds the allowed size limit';
    }

    if (errorObj.message === 'CORS_ORIGIN_DENIED') {
      statusCode = HTTP_STATUS.FORBIDDEN;
      code = 'CORS_ORIGIN_DENIED';
      message = 'Origin is not allowed by CORS policy';
    }

    // Mongoose validation errors
    if (err instanceof mongoose.Error.ValidationError) {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = Object.values(err.errors)[0]?.message ?? 'Validation failed';
      details = Object.values(err.errors).map((fieldErr) => ({
        field: fieldErr.path,
        message: fieldErr.message
      }));
    }

    // Mongoose cast errors (malformed IDs)
    if (err instanceof mongoose.Error.CastError) {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      code = 'INVALID_ID';
      message = `Invalid value for field "${err.path}"`;
    }

    // MongoDB duplicate key errors (11000)
    if (errorObj.code === 11000) {
      statusCode = HTTP_STATUS.CONFLICT;
      code = 'DUPLICATE_RESOURCE';
      const duplicateFields = Object.keys(errorObj.keyValue ?? {});
      message =
        duplicateFields.length > 0
          ? `A record with that ${duplicateFields.join(', ')} already exists`
          : 'Resource already exists';
    }

    const isServerError = statusCode >= 500;
    if (!isTest && isServerError) {
      console.error(`[ERROR] ${statusCode} ${code}: ${errorObj.message}`);
    }

    const payload: ApiErrorResponse = {
      error: isProduction && isServerError ? 'Internal server error' : message,
      code
    };

    if (details !== undefined && !isProduction) {
      payload.details = details;
    }

    res.status(statusCode).json(payload);
  };
}
