import type { BallEvent, Match, WicketAlertEvent } from '@shared/types';
import { env } from '../config/env.js';
import { matchEventBus } from './matchEventBus.js';
import { PushNotificationService } from './pushService.js';

export const pushNotificationService = new PushNotificationService(env.push);

let activePushService: PushNotificationService = pushNotificationService;

export function setPushServiceForTesting(service: PushNotificationService | null): void {
  activePushService = service ?? pushNotificationService;
}

export function getActivePushService(): PushNotificationService {
  return activePushService;
}

/**
 * Pure helper converting any persisted wicket `BallEvent` + `Match` metadata
 * into a globally unique `WicketAlertEvent`.
 * Reusable for both the live simulator and future external Cricket API feeds.
 */
export function buildWicketAlertEvent(
  match: Match,
  ballEvent: BallEvent
): WicketAlertEvent | null {
  if (!ballEvent.wicket) {
    return null;
  }

  const inningsInfo = match.innings.find((inn) => inn.number === ballEvent.innings);
  const teamCode = inningsInfo?.battingCode ?? match.teams[0]?.code ?? 'TEAM';
  const teamObj = match.teams.find(
    (t) => t.code.toUpperCase() === teamCode.toUpperCase()
  );
  const teamName = teamObj?.name ?? teamCode;

  return {
    type: 'wicket',
    eventId: `${ballEvent.matchId}:${ballEvent.cycle}:${ballEvent.seq}`,
    matchId: ballEvent.matchId,
    matchTitle: match.title,
    teamCode,
    teamName,
    dismissedPlayer: ballEvent.wicket.dismissedPlayer,
    dismissalKind: ballEvent.wicket.kind,
    ...(ballEvent.wicket.fielder ? { fielder: ballEvent.wicket.fielder } : {}),
    bowler: ballEvent.bowler,
    score: ballEvent.score,
    seq: ballEvent.seq,
    cycle: ballEvent.cycle,
    innings: ballEvent.innings,
    ts: ballEvent.ts
  };
}

/**
 * Emits a unique wicket alert across WebSocket + Redis Pub/Sub and triggers
 * background Web Push delivery when VAPID is configured (never blocks scoring).
 */
export async function emitWicketNotification(
  match: Match,
  ballEvent: BallEvent,
  options: { skipPush?: boolean } = {}
): Promise<WicketAlertEvent | null> {
  const alert = buildWicketAlertEvent(match, ballEvent);
  if (!alert) {
    return null;
  }

  await matchEventBus.publishWicketEvent(alert);

  if (!options.skipPush && activePushService.isConfigured()) {
    void activePushService.sendWicketPush(alert).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[PUSH] Background wicket push failed for "${alert.eventId}": ${msg}`);
    });
  }

  return alert;
}
