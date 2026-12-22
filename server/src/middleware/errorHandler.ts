import type { ErrorRequestHandler } from 'express';
import type { ApiErrorResponse } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

interface HttpLikeError extends Error {
  statusCode?: number;
  code?: string;
  type?: string;
  details?: unknown;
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
    let code = err instanceof AppError ? err.code : (errorObj.code ?? 'INTERNAL_ERROR');
    let message = errorObj.message || 'An unexpected error occurred';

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

    const isServerError = statusCode >= 500;
    if (!isTest && isServerError) {
      console.error(`[ERROR] ${statusCode} ${code}: ${errorObj.message}`);
    }

    const payload: ApiErrorResponse = {
      error: isProduction && isServerError ? 'Internal server error' : message,
      code
    };

    const details = err instanceof AppError ? err.details : errorObj.details;
    if (details !== undefined && !isProduction) {
      payload.details = details;
    }

    res.status(statusCode).json(payload);
  };
}
