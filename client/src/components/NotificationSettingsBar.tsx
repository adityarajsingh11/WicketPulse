
import {
  Bell,
  BellOff,
  CheckCircle2,
  Volume2,
  VolumeX,
} from 'lucide-react';

import { useNotifications } from '../context/NotificationContext';

export function NotificationSettingsBar() {
  const {
    soundEnabled,
    toggleSound,
    permission,
    pushConfigured,
    pushSubscribed,
    pushBusy,
    statusNote,
    enableNotifications,
    disableNotifications,
  } = useNotifications();

  const handleNotificationClick = () => {
    if (
      pushBusy ||
      permission === 'unsupported' ||
      permission === 'denied' ||
      (permission === 'granted' && !pushConfigured)
    ) {
      return;
    }

    if (pushSubscribed) {
      void disableNotifications();
    } else {
      void enableNotifications();
    }
  };

  const notificationLabel =
    permission === 'unsupported'
      ? 'Unavailable'
      : permission === 'denied'
        ? 'Blocked'
        : permission !== 'granted'
          ? 'Enable Alerts'
          : pushSubscribed
            ? 'Push On'
            : pushConfigured
              ? 'Push Off'
              : 'Alerts Allowed';

  const notificationDescription =
    permission === 'unsupported'
      ? 'This browser does not support notifications.'
      : permission === 'denied'
        ? 'Notifications are blocked in browser settings.'
        : permission !== 'granted'
          ? 'Enable browser notifications for WicketPulse alerts.'
          : pushSubscribed
            ? 'Background push is active. Click to turn it off.'
            : pushConfigured
              ? 'Background push is off. Click to enable it.'
              : 'Browser notification permission is enabled.';

  const notificationActive = pushSubscribed;

  const notificationBlocked =
    permission === 'denied' || permission === 'unsupported';

  return (
    <div className="flex flex-wrap items-center gap-2">

      {/* SOUND CONTROL */}
      <button
        type="button"
        onClick={toggleSound}
        aria-label={soundEnabled ? 'Mute wicket sound' : 'Enable wicket sound'}
        aria-pressed={soundEnabled}
        title={soundEnabled ? 'Wicket sound enabled' : 'Wicket sound muted'}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 ${soundEnabled
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400'
          : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4" />
        ) : (
          <VolumeX className="h-4 w-4" />
        )}

        <span className="hidden xl:inline">
          {soundEnabled ? 'Sound On' : 'Muted'}
        </span>

        <span
          className={`h-1.5 w-1.5 rounded-full ${soundEnabled ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
        />
      </button>

      {/* PUSH NOTIFICATION CONTROL */}
      <button
        type="button"
        onClick={handleNotificationClick}
        disabled={
          pushBusy ||
          notificationBlocked ||
          (permission === 'granted' && !pushConfigured)
        }
        aria-label={notificationLabel}
        aria-pressed={notificationActive}
        title={statusNote || notificationDescription}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${notificationActive
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400'
          : notificationBlocked
            ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/40 hover:bg-emerald-500/5 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-emerald-400'
          }`}
      >
        {pushBusy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : notificationBlocked ? (
          <BellOff className="h-4 w-4" />
        ) : notificationActive ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <Bell className="h-4 w-4" />
        )}

        <span className="hidden xl:inline">
          {pushBusy ? 'Please wait...' : notificationLabel}
        </span>

        <span
          className={`h-1.5 w-1.5 rounded-full ${notificationActive
            ? 'bg-emerald-500'
            : notificationBlocked
              ? 'bg-amber-500'
              : 'bg-slate-400'
            }`}
        />
      </button>
    </div>
  );
}
