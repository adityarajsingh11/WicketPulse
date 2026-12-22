import type {
  BallEvent,
  BallsResponse,
  CreateMatchInput,
  Match,
  MatchesResponse,
  MatchResponse,
  MatchStatus,
  SimulateAction,
  SimulateResponse
} from '@shared/types';
import { API_ENDPOINTS } from '../constants/appConfig';
import { apiClient } from './apiClient';

export async function fetchMatches(status?: MatchStatus): Promise<Match[]> {
  const { data } = await apiClient.get<MatchesResponse>(API_ENDPOINTS.MATCHES, {
    params: status ? { status } : undefined
  });
  return data.matches;
}

export async function fetchMatchById(id: string): Promise<Match> {
  const { data } = await apiClient.get<MatchResponse>(
    `${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}`
  );
  return data.match;
}

export async function fetchMatchBalls(id: string, since = 0): Promise<BallEvent[]> {
  const { data } = await apiClient.get<BallsResponse>(
    `${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}/balls`,
    { params: { since } }
  );
  return data.balls;
}

export async function simulateMatch(
  id: string,
  payload: { action: SimulateAction; count?: number; intervalMs?: number } = { action: 'step' }
): Promise<SimulateResponse> {
  const { data } = await apiClient.post<SimulateResponse>(
    `${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}/simulate`,
    payload
  );
  return data;
}

export async function createMatch(input: CreateMatchInput): Promise<Match> {
  const { data } = await apiClient.post<MatchResponse>(API_ENDPOINTS.MATCHES, input);
  return data.match;
}

export async function deleteMatch(id: string): Promise<void> {
  await apiClient.delete(`${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}`);
}
