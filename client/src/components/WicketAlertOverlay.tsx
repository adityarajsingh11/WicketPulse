import { AnimatePresence, motion } from 'framer-motion';
import { Flame, X } from 'lucide-react';
import type { WicketAlertEvent } from '@shared/types';
import { useNotifications, WICKET_AUTO_DISMISS_MS } from '../context/NotificationContext';

function formatDismissal(alert: WicketAlertEvent): string {
  if (alert.dismissalKind === 'CAUGHT') {
    return alert.fielder
      ? `Caught by ${alert.fielder} · Bowled ${alert.bowler}`
      : `Caught & Bowled ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'STUMPED') {
    return alert.fielder
      ? `Stumped ${alert.fielder} · Bowled ${alert.bowler}`
      : `Stumped · Bowled ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'RUN_OUT') {
    return alert.fielder ? `Run Out (${alert.fielder})` : 'Run Out';
  }
  if (alert.dismissalKind === 'LBW') {
    return `LBW · Bowled ${alert.bowler}`;
  }
  if (alert.dismissalKind === 'HIT_WICKET') {
    return `Hit Wicket · Bowled ${alert.bowler}`;
  }
  return `Bowled ${alert.bowler}`;
}

export function WicketAlertOverlay() {
  const { activeAlert, dismissAlert } = useNotifications();

  return (
    <AnimatePresence>
      {activeAlert && (
        <motion.div
          key={activeAlert.eventId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          role="alertdialog"
          aria-modal="true"
          aria-label={`Wicket alert: ${activeAlert.dismissedPlayer} is out`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={dismissAlert}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-red-500/50 bg-pitch-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Broadcast Red/Amber Top Banner */}
            <div className="relative bg-gradient-to-r from-red-700 via-red-600 to-amber-600 px-6 py-5 text-white">
              <button
                type="button"
                onClick={dismissAlert}
                aria-label="Close wicket alert"
                className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/45"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest">
                <Flame className="h-3.5 w-3.5 text-amber-200" />
                {activeAlert.dismissalKind.replace('_', ' ')}
              </div>
              <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
                WICKET!
              </h2>
              <p className="mt-1 truncate text-xs font-medium text-red-100">
                {activeAlert.matchTitle}
              </p>
            </div>

            {/* Dismissed Player & Score Details */}
            <div className="space-y-4 p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {activeAlert.teamName} ({activeAlert.teamCode})
                  </p>
                  <p className="font-display text-2xl font-bold text-zinc-50 sm:text-3xl">
                    {activeAlert.dismissedPlayer}
                  </p>
                  <p className="mt-1 text-sm text-zinc-300">{formatDismissal(activeAlert)}</p>
                </div>

                <div className="rounded-2xl border border-pitch-700 bg-pitch-850 px-4 py-2.5 text-left sm:text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Score
                  </p>
                  <p className="font-display text-2xl font-bold text-zinc-50">
                    {activeAlert.score.runs}/{activeAlert.score.wickets}
                  </p>
                  <p className="font-mono text-xs text-pulse-400">
                    {activeAlert.score.overs} ov
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Innings {activeAlert.innings} · Ball #{activeAlert.seq}
                </span>
                <button
                  type="button"
                  onClick={dismissAlert}
                  className="font-medium text-zinc-200 underline-offset-2 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            </div>

            {/* Auto-dismiss Progress Bar */}
            <div className="h-1.5 w-full bg-pitch-800">
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: WICKET_AUTO_DISMISS_MS / 1000, ease: 'linear' }}
                className="h-full origin-left bg-gradient-to-r from-red-500 to-amber-400"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
