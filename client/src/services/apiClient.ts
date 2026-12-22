import axios, { AxiosError } from 'axios';
import type { ApiErrorResponse, NormalizedApiError } from '@shared/types';

const rawApiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';
export const API_BASE_URL: string = rawApiUrl.replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json'
  }
});

export function isNormalizedApiError(value: unknown): value is NormalizedApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    'code' in value &&
    'message' in value &&
    typeof value.status === 'number' &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  );
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const normalized: NormalizedApiError = {
      status: error.response?.status ?? 0,
      code:
        error.response?.data?.code ??
        (error.code === 'ECONNABORTED' ? 'TIMEOUT' : 'NETWORK_ERROR'),
      message:
        error.response?.data?.error ||
        error.message ||
        'Unable to reach the WicketPulse backend service.'
    };
    return Promise.reject(normalized);
  }
);
