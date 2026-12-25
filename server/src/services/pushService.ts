// import webpush from 'web-push';
import webpush = require('web-push');
import type { PushConfigResponse, PushSubscriptionInput, WicketAlertEvent } from '@shared/types';
import { type PushConfig } from '../config/env.js';
import { PushSubscriptionModel } from '../models/PushSubscription.js';

export interface PushDeliverySummary {
  sent: number;
  failed: number;
  removedStale: number;
  skipped: boolean;
}

export interface PushSenderAdapter {
  sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string
  ): Promise<unknown>;
}

/**
 * Web Push delivery service backed by VAPID keys stored strictly in backend env.
 * Never logs or exposes `VAPID_PRIVATE_KEY`.
 */
export class PushNotificationService {
  private readonly config: PushConfig;
  private readonly sender: PushSenderAdapter;
  private vapidInitialized = false;

  constructor(config: PushConfig, sender?: PushSenderAdapter) {
    this.config = config;
    if (sender) {
      this.sender = sender;
      this.vapidInitialized = config.configured;
    } else {
      if (config.configured) {
        webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
        this.vapidInitialized = true;
      }
      this.sender = {
        sendNotification: (sub, payload) => webpush.sendNotification(sub, payload)
      };
    }
  }

  public isConfigured(): boolean {
    return this.config.configured && this.vapidInitialized;
  }

  public getPublicConfig(): PushConfigResponse {
    if (!this.isConfigured()) {
      return { configured: false, publicKey: null };
    }
    return { configured: true, publicKey: this.config.publicKey };
  }

  public async saveSubscription(
    input: PushSubscriptionInput,
    userId?: string | null
  ): Promise<{ endpoint: string; matchId: string | null }> {
    const matchId = input.matchId?.trim() ? input.matchId.trim() : null;
    await PushSubscriptionModel.findOneAndUpdate(
      { endpoint: input.endpoint },
      {
        $set: {
          endpoint: input.endpoint,
          keys: {
            p256dh: input.keys.p256dh,
            auth: input.keys.auth
          },
          userId: userId ?? null,
          matchId
        }
      },
      { upsert: true, new: true }
    );
    return { endpoint: input.endpoint, matchId };
  }

  public async removeSubscription(endpoint: string): Promise<boolean> {
    const res = await PushSubscriptionModel.deleteOne({ endpoint });
    return res.deletedCount > 0;
  }

  public async sendWicketPush(alert: WicketAlertEvent): Promise<PushDeliverySummary> {
    if (!this.isConfigured()) {
      return { sent: 0, failed: 0, removedStale: 0, skipped: true };
    }

    const subs = await PushSubscriptionModel.find({
      $or: [{ matchId: null }, { matchId: alert.matchId }]
    }).lean();

    if (subs.length === 0) {
      return { sent: 0, failed: 0, removedStale: 0, skipped: false };
    }

    const payload = JSON.stringify({
      type: 'wicket',
      eventId: alert.eventId,
      title: `WICKET! ${alert.dismissedPlayer} OUT`,
      body: `${alert.matchTitle} · ${alert.teamCode} ${alert.score.runs}/${alert.score.wickets} (${alert.score.overs} ov)`,
      matchId: alert.matchId,
      url: `/matches/${alert.matchId}`,
      ts: alert.ts
    });

    let sent = 0;
    let failed = 0;
    let removedStale = 0;

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await this.sender.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
            },
            payload
          );
          sent += 1;
        } catch (err) {
          failed += 1;
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await PushSubscriptionModel.deleteOne({ endpoint: sub.endpoint });
            removedStale += 1;
          }
        }
      })
    );

    return { sent, failed, removedStale, skipped: false };
  }
}
