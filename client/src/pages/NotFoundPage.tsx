import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Home,
  Radio,
  ShieldAlert
} from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 25, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xl shadow-zinc-200/40 dark:border-zinc-800 dark:bg-[#0b110f] dark:shadow-black/20 sm:p-12"
      >
        {/* Background Decoration */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-emerald-500/[0.07] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-emerald-500/[0.05] blur-3xl" />

        <div className="relative">
          {/* Error Icon */}
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10"
          >
            <ShieldAlert className="h-10 w-10 text-emerald-500" />
          </motion.div>

          {/* 404 */}
          <p className="mt-7 font-display text-7xl font-black tracking-tight text-emerald-500 sm:text-8xl">
            404
          </p>

          <h1 className="mt-3 font-display text-2xl font-bold text-zinc-900 dark:text-white sm:text-3xl">
            Page Not Found
          </h1>

          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            Looks like this page has gone out of play.
            The page you're looking for doesn't exist or may have been moved.
          </p>

          {/* Status */}
          <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/5 px-3 py-2">
            <CircleAlert className="h-3.5 w-3.5 text-amber-500" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Route unavailable
            </span>
          </div>

          {/* Actions */}
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/10 transition hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              <Home className="h-4 w-4" />
              Back to Home
              <ArrowRight className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-5 py-3 text-sm font-semibold text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-400"
            >
              <ArrowLeft className="h-4 w-4" />
              Go Back
            </button>
          </div>

          {/* Branding */}
          <div className="mt-10 flex items-center justify-center gap-2 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <Radio className="h-4 w-4 text-emerald-500" />
            <span className="text-xs font-bold tracking-wide text-zinc-500 dark:text-zinc-400">
              WICKET<span className="text-emerald-500">PULSE</span>
            </span>
          </div>

          <p className="mt-2 text-[10px] text-zinc-400">
            Every Ball. Every Moment. Every Pulse.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
