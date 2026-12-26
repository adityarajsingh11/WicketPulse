import type { CricketDataProviderName } from '@shared/types';
import { CricketProviderError } from './cricketData.types.js';

export interface FetchJsonOptions {
  provider: CricketDataProviderName;
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  fetchImpl?: typeof fetch;
}

export interface FetchJsonResult {
  data: unknown;
  latencyMs: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyHttpError(
  provider: CricketDataProviderName,
  status: number
): CricketProviderError {
  if (status === 429) {
    return new CricketProviderError(provider, {
      code: 'RATE_LIMITED',
      message: `HTTP 429 rate limit exceeded`,
      statusCode: 429,
      retryable: false
    });
  }
  if (status === 401 || status === 403) {
    return new CricketProviderError(provider, {
      code: 'INVALID_CREDENTIALS',
      message: `HTTP ${status} authentication failed`,
      statusCode: status,
      retryable: false
    });
  }
  return new CricketProviderError(provider, {
    code: 'HTTP_ERROR',
    message: `HTTP ${status}`,
    statusCode: status,
    retryable: status >= 500
  });
}

/**
 * Shared HTTP JSON fetcher with AbortController timeout, error classification,
 * and bounded exponential backoff retry for transient failures only.
 * Never logs URLs containing API keys or credentials.
 */
export async function fetchProviderJson(options: FetchJsonOptions): Promise<FetchJsonResult> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const maxRetries = options.maxRetries ?? 1;
  const retryBaseDelayMs = options.retryBaseDelayMs ?? 300;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  let lastError: CricketProviderError | null = null;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    timer.unref?.();
    const startedAt = Date.now();

    try {
      const response = await fetchFn(options.url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(options.headers ?? {})
        },
        signal: controller.signal
      });

      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        const err = classifyHttpError(options.provider, response.status);
        lastError = err;
        if (!err.info.retryable || attempt > maxRetries) {
          throw err;
        }
        await sleep(retryBaseDelayMs * Math.pow(2, attempt - 1));
        continue;
      }

      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new CricketProviderError(options.provider, {
          code: 'INVALID_RESPONSE',
          message: 'Provider returned non-JSON response',
          retryable: false
        });
      }

      return { data, latencyMs };
    } catch (err) {
      if (err instanceof CricketProviderError) {
        lastError = err;
        if (!err.info.retryable || attempt > maxRetries) {
          throw err;
        }
      } else if (err instanceof Error && err.name === 'AbortError') {
        lastError = new CricketProviderError(options.provider, {
          code: 'TIMEOUT',
          message: `Request timed out after ${timeoutMs}ms`,
          retryable: true
        });
        if (attempt > maxRetries) {
          throw lastError;
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Network failure';
        lastError = new CricketProviderError(options.provider, {
          code: 'NETWORK_ERROR',
          message: msg,
          retryable: true
        });
        if (attempt > maxRetries) {
          throw lastError;
        }
      }

      await sleep(retryBaseDelayMs * Math.pow(2, attempt - 1));
    } finally {
      clearTimeout(timer);
    }
  }

  throw (
    lastError ??
    new CricketProviderError(options.provider, {
      code: 'NETWORK_ERROR',
      message: 'Unknown provider fetch failure',
      retryable: false
    })
  );
}
