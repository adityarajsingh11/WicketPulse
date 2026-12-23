import { Redis, type RedisOptions } from 'ioredis';
import type { RedisStatus } from '@shared/types';
import type { PubSubMessageHandler, PubSubTransport } from '../config/redis.js';

const MAX_RECONNECT_DELAY_MS = 10_000;

function createRedisOptions(redisUrl: string): RedisOptions {
  const isTls = redisUrl.startsWith('rediss://');
  return {
    lazyConnect: true,
    enableReadyCheck: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 5_000,
    ...(isTls ? { tls: {} } : {}),
    retryStrategy(times: number): number {
      return Math.min(200 * Math.pow(2, Math.min(times, 6)), MAX_RECONNECT_DELAY_MS);
    }
  };
}

/**
 * Dedicated Redis Pub/Sub service using separate publisher and subscriber connections.
 * Optional for local development: never throws unhandled errors or crashes Express if Redis is unreachable.
 * Never logs the raw REDIS_URL (which may contain credentials).
 */
export class RedisPubSubService implements PubSubTransport {
  private readonly redisUrl: string;
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private readonly activeChannels = new Set<string>();
  private readonly handlers = new Set<PubSubMessageHandler>();
  private lastError: string | null = null;
  private shuttingDown = false;

  constructor(redisUrl: string) {
    this.redisUrl = redisUrl.trim();
  }

  public isConfigured(): boolean {
    return this.redisUrl.length > 0;
  }

  public isAvailable(): boolean {
    return (
      this.publisher?.status === 'ready' &&
      this.subscriber?.status === 'ready'
    );
  }

  public onMessage(handler: PubSubMessageHandler): void {
    this.handlers.add(handler);
  }

  public async connect(): Promise<void> {
    if (!this.isConfigured()) {
      this.lastError = null;
      return;
    }

    this.shuttingDown = false;
    const options = createRedisOptions(this.redisUrl);

    this.publisher = new Redis(this.redisUrl, options);
    this.subscriber = new Redis(this.redisUrl, options);

    this.publisher.on('error', (err: Error) => {
      this.lastError = err.message;
      if (!this.shuttingDown) {
        console.warn(`[REDIS] Publisher error: ${err.message}`);
      }
    });

    this.subscriber.on('error', (err: Error) => {
      this.lastError = err.message;
      if (!this.shuttingDown) {
        console.warn(`[REDIS] Subscriber error: ${err.message}`);
      }
    });

    this.publisher.on('ready', () => {
      this.lastError = null;
      console.log('[REDIS] Publisher connected.');
    });

    this.subscriber.on('ready', () => {
      this.lastError = null;
      console.log('[REDIS] Subscriber connected.');
      void this.resubscribeAll();
    });

    this.subscriber.on('message', (channel: string, message: string) => {
      for (const handler of this.handlers) {
        handler(channel, message);
      }
    });

    try {
      await Promise.all([this.publisher.connect(), this.subscriber.connect()]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.lastError = message;
      console.warn(
        `[REDIS] Unavailable at startup (${message}). Running in degraded single-instance fallback mode.`
      );
    }
  }

  private async resubscribeAll(): Promise<void> {
    if (!this.subscriber || this.subscriber.status !== 'ready') {
      return;
    }
    const channels = [...this.activeChannels];
    if (channels.length === 0) return;

    try {
      await this.subscriber.subscribe(...channels);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.lastError = message;
      console.warn(`[REDIS] Failed to resubscribe channels: ${message}`);
    }
  }

  public async publish(channel: string, message: string): Promise<boolean> {
    if (!this.publisher || this.publisher.status !== 'ready') {
      return false;
    }

    try {
      await this.publisher.publish(channel, message);
      return true;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
      console.warn(`[REDIS] Publish failed on "${channel}": ${errMessage}`);
      return false;
    }
  }

  public async subscribe(channel: string): Promise<boolean> {
    this.activeChannels.add(channel);
    if (!this.subscriber || this.subscriber.status !== 'ready') {
      return false;
    }

    try {
      await this.subscriber.subscribe(channel);
      return true;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
      console.warn(`[REDIS] Subscribe failed on "${channel}": ${errMessage}`);
      return false;
    }
  }

  public async unsubscribe(channel: string): Promise<void> {
    this.activeChannels.delete(channel);
    if (!this.subscriber || this.subscriber.status !== 'ready') {
      return;
    }

    try {
      await this.subscriber.unsubscribe(channel);
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
    }
  }

  public async getCache(key: string): Promise<string | null> {
    if (!this.publisher || this.publisher.status !== 'ready') {
      return null;
    }
    try {
      return await this.publisher.get(key);
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
      return null;
    }
  }

  public async setCache(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!this.publisher || this.publisher.status !== 'ready') {
      return false;
    }
    try {
      await this.publisher.set(key, value, 'EX', Math.max(1, Math.floor(ttlSeconds)));
      return true;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
      return false;
    }
  }

  public async deleteCache(...keys: string[]): Promise<boolean> {
    if (keys.length === 0 || !this.publisher || this.publisher.status !== 'ready') {
      return false;
    }
    try {
      await this.publisher.del(...keys);
      return true;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.lastError = errMessage;
      return false;
    }
  }

  public getStatus(): RedisStatus {
    const pubState = this.publisher?.status ?? (this.isConfigured() ? 'disconnected' : 'unconfigured');
    const subState = this.subscriber?.status ?? (this.isConfigured() ? 'disconnected' : 'unconfigured');
    const connected = pubState === 'ready' && subState === 'ready';

    return {
      configured: this.isConfigured(),
      connected,
      mode: connected ? 'redis_pubsub' : 'local_fallback',
      publisherState: pubState,
      subscriberState: subState,
      error: this.lastError
    };
  }

  public async disconnect(): Promise<void> {
    this.shuttingDown = true;
    const pub = this.publisher;
    const sub = this.subscriber;
    this.publisher = null;
    this.subscriber = null;
    this.activeChannels.clear();

    const closeClient = async (client: Redis | null): Promise<void> => {
      if (!client) return;
      try {
        if (client.status === 'ready' || client.status === 'connect') {
          await client.quit();
        } else {
          client.disconnect(false);
        }
      } catch {
        client.disconnect(false);
      }
    };

    await Promise.all([closeClient(sub), closeClient(pub)]);
  }
}
