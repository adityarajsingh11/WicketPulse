import { Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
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
    disableNotifications
  } = useNotifications();

  const handleNotificationClick = () => {
    if (pushSubscribed) {
      void disableNotifications();
      return;
    }
    void enableNotifications();
  };

  const notifLabel =
    permission === 'unsupported'
      ? 'Unsupported'
      : permission === 'denied'
        ? 'Blocked'
        : pushSubscribed
          ? 'Push On'
          : permission === 'granted'
            ? pushConfigured
              ? 'Enable Push'
              : 'Alerts On'
            : 'Enable Alerts';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={toggleSound}
        aria-label={soundEnabled ? 'Mute wicket sound' : 'Enable wicket sound'}
        aria-pressed={soundEnabled}
        title={soundEnabled ? 'Wicket sound enabled' : 'Wicket sound muted'}
        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
          soundEnabled
            ? 'border-pulse-500/40 bg-pulse-500/10 text-pulse-400 hover:bg-pulse-500/20'
            : 'border-pitch-700 bg-pitch-900 text-zinc-400 hover:text-zinc-100'
        }`}
      >
        {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        <span className="hidden xl:inline">{soundEnabled ? 'Sound' : 'Muted'}</span>
      </button>

      <button
        type="button"
        onClick={handleNotificationClick}
        disabled={pushBusy || permission === 'unsupported' || permission === 'denied'}
        title={
          statusNote ??
          (permission === 'denied'
            ? 'Notifications blocked in browser settings'
            : pushSubscribed
              ? 'Background push active (click to unsubscribe)'
              : 'Enable wicket notifications')
        }
        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
          permission === 'granted'
            ? 'border-pulse-500/40 bg-pulse-500/10 text-pulse-400 hover:bg-pulse-500/20'
            : 'border-pitch-700 bg-pitch-900 text-zinc-300 hover:border-pulse-400/50 hover:text-zinc-100'
        }`}
      >
        {permission === 'denied' || permission === 'unsupported' ? (
          <BellOff className="h-3.5 w-3.5" />
        ) : (
          <Bell className="h-3.5 w-3.5" />
        )}
        <span className="hidden xl:inline">{notifLabel}</span>
      </button>
    </div>
  );
}
