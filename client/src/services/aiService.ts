import type { AskResponse, InningsAiSummary, InningsSummariesResponse } from '@shared/types';
import { apiClient } from './apiClient';

export async function askMatch(matchId: string, question: string): Promise<AskResponse> {
  const { data } = await apiClient.post<AskResponse>(
    `/matches/${encodeURIComponent(matchId)}/ask`,
    { question }
  );
  return data;
}

export async function fetchInningsSummaries(matchId: string): Promise<InningsAiSummary[]> {
  const { data } = await apiClient.get<InningsSummariesResponse>(
    `/matches/${encodeURIComponent(matchId)}/summaries`
  );
  return data.summaries;
}
