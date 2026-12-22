import { API_ENDPOINTS } from '../constants/appConfig.js';
import { apiClient } from './apiClient.js';

export async function fetchHealth() {
  const { data } = await apiClient.get(API_ENDPOINTS.HEALTH);
  return data;
}

export async function fetchReadiness() {
  try {
    const response = await apiClient.get(API_ENDPOINTS.HEALTH_READY);
    return { httpStatus: response.status, data: response.data };
  } catch (err) {
    // /api/health/ready legitimately returns 503 when MongoDB is disconnected
    if (err.status === 503) {
      return { httpStatus: 503, data: null, error: err };
    }
    throw err;
  }
}
