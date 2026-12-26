import type { WsServerMessage } from '@shared/types';
import { getAuthToken } from './apiClient';

const rawWsUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:5000/ws';
export const WS_BASE_URL: string = rawWsUrl.replace(/\/+$/, '');

export function buildMatchWsUrl(matchId: string, sinceSeq: number): string {
  const url = new URL(WS_BASE_URL);
  url.searchParams.set('matchId', matchId);
  url.searchParams.set('since', String(Math.max(0, Math.floor(sinceSeq))));

  const token = getAuthToken();
  if (token) {
    url.searchParams.set('token', token);
  }

  return url.toString();
}

export function parseWsServerMessage(rawData: string): WsServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || !('type' in parsed)) {
    return null;
  }

  const msg = parsed as { type: unknown };
  if (
    msg.type === 'connected' ||
    msg.type === 'ball' ||
    msg.type === 'wicket' ||
    msg.type === 'commentary' ||
    msg.type === 'innings_summary' ||
    msg.type === 'match_update' ||
    msg.type === 'provider_health' ||
    msg.type === 'replay_complete' ||
    msg.type === 'chat' ||
    msg.type === 'prediction_settled' ||
    msg.type === 'error' ||
    msg.type === 'pong'
  ) {
    return parsed as WsServerMessage;
  }

  return null;
}
