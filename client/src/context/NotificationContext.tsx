import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import type { WicketAlertEvent } from '@shared/types';
import {
  deletePushSubscription,
  fetchPushConfig,
  savePushSubscription,
  urlBase64ToUint8Array
} from '../services/notificationService';
import { playWicketSound, unlockWicketAudio } from '../utils/wicketSound';

export const WICKET_SOUND_STORAGE_KEY = 'wicketpulse_wicket_sound';
export const WICKET_AUTO_DISMISS_MS = 6000;
const MAX_SEEN_EVENT_IDS = 300;

export type BrowserNotificationPermissionState = NotificationPermission | 'unsupported';

interface NotificationContextValue {
  activeAlert: WicketAlertEvent | null;
  dismissAlert: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  permission: BrowserNotificationPermissionState;
  pushConfigured: boolean;
  pushSubscribed: boolean;
  pushBusy: boolean;
  statusNote: string | null;
  enableNotifications: () => Promise<void>;
  disableNotifications: () => Promise<void>;
  triggerWicketAlert: (alert: WicketAlertEvent) => boolean;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

function readStoredSoundPreference(): boolean {
  try {
    const raw = localStorage.getItem(WICKET_SOUND_STORAGE_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // Ignore storage read failures
  }
  return true;
}

function getBrowserPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

function formatDismissalText(alert: WicketAlertEvent): string {
  if (alert.dismissalKind === 'CAUGHT') {
    return alert.fielder
      ? `c ${alert.fielder} b ${alert.bowler}`
      : `c & b ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'STUMPED') {
    return alert.fielder ? `st ${alert.fielder} b ${alert.bowler}` : `st b ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'RUN_OUT') {
    return alert.fielder ? `run out (${alert.fielder})` : 'run out';
  }
  if (alert.dismissalKind === 'LBW') {
    return `lbw b ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'HIT_WICKET') {
    return `hit wicket b ${alert.bowler}`;
  }
  return `b ${alert.bowler}`;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [activeAlert, setActiveAlert] = useState<WicketAlertEvent | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readStoredSoundPreference());
  const [permission, setPermission] = useState<BrowserNotificationPermissionState>(() =>
    getBrowserPermission()
  );
  const [pushConfigured, setPushConfigured] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const dismissTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const permissionRef = useRef(permission);
  permissionRef.current = permission;

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const dismissAlert = useCallback(() => {
    clearDismissTimer();
    setActiveAlert(null);
  }, [clearDismissTimer]);

  // Check backend VAPID configuration & existing SW subscription on mount
  useEffect(() => {
    let cancelled = false;

    const inspectPushState = async () => {
      try {
        const cfg = await fetchPushConfig();
        if (cancelled) return;
        setPushConfigured(cfg.configured);
      } catch {
        if (!cancelled) setPushConfigured(false);
      }

      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration('/sw.js');
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          if (!cancelled && sub) {
            setPushSubscribed(true);
          }
        } catch {
          // Service worker inspection unavailable
        }
      }
    };

    void inspectPushState();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => clearDismissTimer();
  }, [clearDismissTimer]);

  const toggleSound = useCallback(() => {
    unlockWicketAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(WICKET_SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write failures
      }
      return next;
    });
  }, []);

  const enableNotifications = useCallback(async () => {
    unlockWicketAudio();
    setStatusNote(null);

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      setStatusNote('Browser notifications are not supported in this browser.');
      return;
    }

    setPushBusy(true);
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);

      if (result !== 'granted') {
        setStatusNote(
          result === 'denied'
            ? 'Notification permission denied in browser settings.'
            : 'Notification permission dismissed.'
        );
        return;
      }

      // Attempt Service Worker + Web Push subscription when backend VAPID is configured
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setStatusNote('Foreground alerts enabled (background push unsupported here).');
        return;
      }

      let cfg = { configured: false, publicKey: null as string | null };
      try {
        cfg = await fetchPushConfig();
        setPushConfigured(cfg.configured);
      } catch {
        setStatusNote('Foreground alerts enabled (unable to reach push server).');
        return;
      }

      if (!cfg.configured || !cfg.publicKey) {
        setStatusNote('Foreground alerts enabled (background push not configured on server).');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(cfg.publicKey)
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        setStatusNote('Foreground alerts enabled (invalid push subscription keys).');
        return;
      }

      await savePushSubscription({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }
      });

      setPushSubscribed(true);
      setStatusNote('Foreground & background wicket notifications enabled.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to enable push notifications.';
      setStatusNote(msg);
    } finally {
      setPushBusy(false);
    }
  }, []);

  const disableNotifications = useCallback(async () => {
    setPushBusy(true);
    setStatusNote(null);
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          await deletePushSubscription(endpoint).catch(() => undefined);
        }
      }
      setPushSubscribed(false);
      setStatusNote('Background push subscription removed.');
    } catch {
      setStatusNote('Unable to unsubscribe from push notifications.');
    } finally {
      setPushBusy(false);
    }
  }, []);

  const triggerWicketAlert = useCallback(
    (alert: WicketAlertEvent): boolean => {
      const seen = seenEventIdsRef.current;
      if (seen.has(alert.eventId)) {
        return false;
      }

      seen.add(alert.eventId);
      if (seen.size > MAX_SEEN_EVENT_IDS) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }

      setActiveAlert(alert);
      clearDismissTimer();
      dismissTimerRef.current = window.setTimeout(() => {
        setActiveAlert(null);
        dismissTimerRef.current = null;
      }, WICKET_AUTO_DISMISS_MS);

      if (soundEnabledRef.current) {
        void playWicketSound();
      }

      // Foreground browser notification when permission is granted
      if (
        permissionRef.current === 'granted' &&
        typeof window !== 'undefined' &&
        'Notification' in window
      ) {
        try {
          new window.Notification(`WICKET! ${alert.dismissedPlayer} OUT`, {
            body: `${alert.matchTitle} · ${alert.teamCode} ${alert.score.runs}/${alert.score.wickets} (${alert.score.overs} ov) — ${formatDismissalText(alert)}`,
            icon: '/favicon.svg',
            tag: alert.eventId
          });
        } catch {
          // Some browsers restrict direct Notification construction on mobile
        }
      }

      return true;
    },
    [clearDismissTimer]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      activeAlert,
      dismissAlert,
      soundEnabled,
      toggleSound,
      permission,
      pushConfigured,
      pushSubscribed,
      pushBusy,
      statusNote,
      enableNotifications,
      disableNotifications,
      triggerWicketAlert
    }),
    [
      activeAlert,
      dismissAlert,
      soundEnabled,
      toggleSound,
      permission,
      pushConfigured,
      pushSubscribed,
      pushBusy,
      statusNote,
      enableNotifications,
      disableNotifications,
      triggerWicketAlert
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
}
