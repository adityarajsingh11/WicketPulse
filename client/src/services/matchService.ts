import type {
  CreateMatchInput,
  Match,
  MatchesResponse,
  MatchResponse,
  MatchStatus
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
  const { data } = await apiClient.get<MatchResponse>(`${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}`);
  return data.match;
}

export async function createMatch(input: CreateMatchInput): Promise<Match> {
  const { data } = await apiClient.post<MatchResponse>(API_ENDPOINTS.MATCHES, input);
  return data.match;
}

export async function deleteMatch(id: string): Promise<void> {
  await apiClient.delete(`${API_ENDPOINTS.MATCHES}/${encodeURIComponent(id)}`);
}
