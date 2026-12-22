import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorResponse, NormalizedApiError } from '@shared/types';
import { AUTH_TOKEN_STORAGE_KEY } from '../constants/appConfig';

const rawApiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';
export const API_BASE_URL: string = rawApiUrl.replace(/\/+$/, '');

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  }
}

export function getAuthToken(): string | null {
  if (memoryToken) {
    return memoryToken;
  }
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (stored) {
      memoryToken = stored;
      return stored;
    }
  }
  return null;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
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
