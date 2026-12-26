import type {
  BallEvent,
  CricketDataHealthResponse,
  Match,
  MatchSourceType,
  NormalizedFixture,
  NormalizedPlayer,
  NormalizedScorecard,
  NormalizedSeries,
  NormalizedTeam,
  ProviderAttribution
} from '@shared/types';
import { apiClient } from './apiClient';

export async function fetchCricketLive(): Promise<{
  matches: Match[];
  sourceType: MatchSourceType;
  provider: 'sportscore' | 'cricketdata' | null;
  attribution: ProviderAttribution | null;
}> {
  const { data } = await apiClient.get<{
    matches: Match[];
    sourceType: MatchSourceType;
    provider: 'sportscore' | 'cricketdata' | null;
    attribution: ProviderAttribution | null;
  }>('/cricket/live');
  return data;
}

export async function fetchCricketFixtures(offset = 0): Promise<{
  fixtures: NormalizedFixture[];
  sourceType: MatchSourceType;
  attribution: ProviderAttribution | null;
}> {
  const { data } = await apiClient.get<{
    fixtures: NormalizedFixture[];
    sourceType: MatchSourceType;
    attribution: ProviderAttribution | null;
  }>('/cricket/fixtures', { params: { offset } });
  return data;
}

export async function fetchCricketScorecard(matchId: string): Promise<NormalizedScorecard> {
  const { data } = await apiClient.get<{ scorecard: NormalizedScorecard }>(
    `/cricket/matches/${encodeURIComponent(matchId)}/scorecard`
  );
  return data.scorecard;
}

export async function fetchCricketBallByBall(matchId: string): Promise<{
  matchId: string;
  available: boolean;
  message?: string;
  balls: BallEvent[];
}> {
  const { data } = await apiClient.get<{
    matchId: string;
    available: boolean;
    message?: string;
    balls: BallEvent[];
  }>(`/cricket/matches/${encodeURIComponent(matchId)}/ball-by-ball`);
  return data;
}

export async function fetchCricketTeams(q?: string): Promise<NormalizedTeam[]> {
  const { data } = await apiClient.get<{ teams: NormalizedTeam[] }>('/cricket/teams', {
    params: q ? { q } : undefined
  });
  return data.teams;
}

export async function fetchCricketPlayer(playerId: string): Promise<NormalizedPlayer | null> {
  const { data } = await apiClient.get<{ player: NormalizedPlayer | null }>(
    `/cricket/players/${encodeURIComponent(playerId)}`
  );
  return data.player;
}

export async function fetchCricketSeries(offset = 0): Promise<NormalizedSeries[]> {
  const { data } = await apiClient.get<{ series: NormalizedSeries[] }>('/cricket/series', {
    params: { offset }
  });
  return data.series;
}

export async function fetchCricketDataHealth(): Promise<CricketDataHealthResponse> {
  const { data } = await apiClient.get<CricketDataHealthResponse>('/cricket/data-health');
  return data;
}
