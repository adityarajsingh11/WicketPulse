import type { RedisStatus } from '@shared/types';

export const REDIS_CHANNEL_PREFIX = 'wicketpulse:match:';
export const REDIS_CHANNEL_SUFFIX = ':events';
export const REDIS_CHAT_SUFFIX = ':chat';
export const REDIS_COMMENTARY_SUFFIX = ':commentary';

export function getMatchChannel(matchId: string): string {
  return `${REDIS_CHANNEL_PREFIX}${matchId}${REDIS_CHANNEL_SUFFIX}`;
}

export function getMatchChatChannel(matchId: string): string {
  return `${REDIS_CHANNEL_PREFIX}${matchId}${REDIS_CHAT_SUFFIX}`;
}

export function getMatchCommentaryChannel(matchId: string): string {
  return `${REDIS_CHANNEL_PREFIX}${matchId}${REDIS_COMMENTARY_SUFFIX}`;
}

export function extractMatchIdFromChannel(channel: string): string | null {
  if (!channel.startsWith(REDIS_CHANNEL_PREFIX) || !channel.endsWith(REDIS_CHANNEL_SUFFIX)) {
    return null;
  }
  const matchId = channel.slice(
    REDIS_CHANNEL_PREFIX.length,
    channel.length - REDIS_CHANNEL_SUFFIX.length
  );
  return matchId.length > 0 ? matchId : null;
}

export function extractMatchIdFromChatChannel(channel: string): string | null {
  if (!channel.startsWith(REDIS_CHANNEL_PREFIX) || !channel.endsWith(REDIS_CHAT_SUFFIX)) {
    return null;
  }
  const matchId = channel.slice(
    REDIS_CHANNEL_PREFIX.length,
    channel.length - REDIS_CHAT_SUFFIX.length
  );
  return matchId.length > 0 ? matchId : null;
}

export function extractMatchIdFromCommentaryChannel(channel: string): string | null {
  if (!channel.startsWith(REDIS_CHANNEL_PREFIX) || !channel.endsWith(REDIS_COMMENTARY_SUFFIX)) {
    return null;
  }
  const matchId = channel.slice(
    REDIS_CHANNEL_PREFIX.length,
    channel.length - REDIS_COMMENTARY_SUFFIX.length
  );
  return matchId.length > 0 ? matchId : null;
}

export type PubSubMessageHandler = (channel: string, rawMessage: string) => void;

export interface PubSubTransport {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  publish(channel: string, message: string): Promise<boolean>;
  subscribe(channel: string): Promise<boolean>;
  unsubscribe(channel: string): Promise<void>;
  onMessage(handler: PubSubMessageHandler): void;
  getStatus(): RedisStatus;
  isAvailable(): boolean;
  /** Optional cache helpers used for Redis leaderboard caching */
  getCache?(key: string): Promise<string | null>;
  setCache?(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  deleteCache?(...keys: string[]): Promise<boolean>;
}
