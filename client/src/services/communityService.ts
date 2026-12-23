import type {
  ChatHistoryResponse,
  ChatMessage,
  ChatPostResponse,
  LeaderboardResponse,
  LeaderboardScope,
  MatchPrediction,
  MatchPredictionsResponse,
  SettlePredictionsRequest,
  SettlePredictionsResponse,
  SubmitPredictionRequest,
  UserProfileStats
} from '@shared/types';
import { apiClient } from './apiClient';

export async function fetchMatchPredictions(matchId: string): Promise<MatchPredictionsResponse> {
  const { data } = await apiClient.get<MatchPredictionsResponse>(
    `/matches/${encodeURIComponent(matchId)}/predictions`
  );
  return data;
}

export async function submitMatchPrediction(
  matchId: string,
  payload: SubmitPredictionRequest
): Promise<{ prediction: MatchPrediction; updated: boolean }> {
  const { data } = await apiClient.post<{ prediction: MatchPrediction; updated: boolean }>(
    `/matches/${encodeURIComponent(matchId)}/predictions`,
    payload
  );
  return data;
}

export async function settleMatchPredictions(
  matchId: string,
  payload: SettlePredictionsRequest
): Promise<SettlePredictionsResponse> {
  const { data } = await apiClient.post<SettlePredictionsResponse>(
    `/matches/${encodeURIComponent(matchId)}/predictions/settle`,
    payload
  );
  return data;
}

export async function fetchLeaderboard(
  scope: LeaderboardScope = 'global',
  limit = 50
): Promise<LeaderboardResponse> {
  const { data } = await apiClient.get<LeaderboardResponse>('/leaderboard', {
    params: { scope, limit }
  });
  return data;
}

export async function fetchMyProfileStats(): Promise<UserProfileStats> {
  const { data } = await apiClient.get<UserProfileStats>('/users/me/profile');
  return data;
}

export async function fetchMatchChatHistory(
  matchId: string,
  limit = 30,
  before?: string
): Promise<ChatHistoryResponse> {
  const { data } = await apiClient.get<ChatHistoryResponse>(
    `/matches/${encodeURIComponent(matchId)}/chat`,
    { params: { limit, ...(before ? { before } : {}) } }
  );
  return data;
}

export async function postMatchChat(
  matchId: string,
  text: string,
  clientMessageId?: string
): Promise<ChatMessage> {
  const { data } = await apiClient.post<ChatPostResponse>(
    `/matches/${encodeURIComponent(matchId)}/chat`,
    { text, ...(clientMessageId ? { clientMessageId } : {}) }
  );
  return data.message;
}
