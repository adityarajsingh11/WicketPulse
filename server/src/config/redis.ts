import type { RedisStatus } from '@shared/types';

export const REDIS_CHANNEL_PREFIX = 'wicketpulse:match:';
export const REDIS_CHANNEL_SUFFIX = ':events';

export function getMatchChannel(matchId: string): string {
  return `${REDIS_CHANNEL_PREFIX}${matchId}${REDIS_CHANNEL_SUFFIX}`;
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
}
