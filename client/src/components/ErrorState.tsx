import { motion } from 'framer-motion';
import {
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to connect',
  message = 'Something went wrong while contacting the backend.',
  onRetry,
}: ErrorStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      role="alert"
      className="relative overflow-hidden rounded-2xl border border-red-200 bg-white p-5 shadow-sm dark:border-red-500/20 dark:bg-slate-900 sm:p-6"
    >
      {/* Background decoration */}
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-red-500/5 blur-2xl" />

      <div className="relative flex flex-col gap-4">
        {/* Error icon and heading */}
        <div className="flex items-start gap-3">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3 }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
          >
            <ShieldAlert className="h-5 w-5" />
          </motion.div>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                {title}
              </h3>

              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                Error
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
              {message}
            </p>
          </div>
        </div>

        {/* Error information */}
        <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50/70 p-3 dark:border-red-500/10 dark:bg-red-500/5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />

          <p className="text-xs leading-relaxed text-red-700 dark:text-red-300">
            Please check your connection and try again. If the problem
            continues, the service may be temporarily unavailable.
          </p>
        </div>

        {/* Retry action */}
        {onRetry && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-zinc-500">
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              WicketPulse System
            </div>

            <motion.button
              type="button"
              onClick={onRetry}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-600/15 transition-colors hover:bg-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
