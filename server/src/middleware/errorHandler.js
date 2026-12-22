import { HTTP_STATUS } from '../constants/httpStatus.js';

export function createErrorHandler({ isProduction = false, isTest = false } = {}) {
  return (err, _req, res, _next) => {
    let statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
    let code = err.code || 'INTERNAL_ERROR';
    let message = err.message || 'An unexpected error occurred';

    // Malformed JSON payload from express.json()
    if (err.type === 'entity.parse.failed') {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      code = 'INVALID_JSON';
      message = 'Request body contains invalid JSON';
    }

    // Payload exceeded configured JSON_BODY_LIMIT
    if (err.type === 'entity.too.large') {
      statusCode = 413;
      code = 'PAYLOAD_TOO_LARGE';
      message = 'Request payload exceeds the allowed size limit';
    }

    if (err.message === 'CORS_ORIGIN_DENIED') {
      statusCode = HTTP_STATUS.FORBIDDEN;
      code = 'CORS_ORIGIN_DENIED';
      message = 'Origin is not allowed by CORS policy';
    }

    const isServerError = statusCode >= 500;
    if (!isTest && isServerError) {
      console.error(`[ERROR] ${statusCode} ${code}: ${err.message}`);
    }

    const payload = {
      error: isProduction && isServerError ? 'Internal server error' : message,
      code
    };

    if (err.details !== undefined && !isProduction) {
      payload.details = err.details;
    }

    res.status(statusCode).json(payload);
  };
}
