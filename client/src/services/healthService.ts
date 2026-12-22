import type {
  HealthResponse,
  NormalizedApiError,
  ReadinessResponse
} from '@shared/types';
import { API_ENDPOINTS } from '../constants/appConfig';
import { apiClient, isNormalizedApiError } from './apiClient';

export interface ReadinessResult {
  httpStatus: number;
  data: ReadinessResponse | null;
  error?: NormalizedApiError;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await apiClient.get<HealthResponse>(API_ENDPOINTS.HEALTH);
  return data;
}

export async function fetchReadiness(): Promise<ReadinessResult> {
  try {
    const response = await apiClient.get<ReadinessResponse>(API_ENDPOINTS.HEALTH_READY);
    return { httpStatus: response.status, data: response.data };
  } catch (err: unknown) {
    // /api/health/ready legitimately returns 503 when MongoDB is disconnected
    if (isNormalizedApiError(err) && err.status === 503) {
      return { httpStatus: 503, data: null, error: err };
    }
    throw err;
  }
}
