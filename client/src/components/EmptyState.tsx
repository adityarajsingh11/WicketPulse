
import { motion } from 'framer-motion';
import {
  Inbox,
  Sparkles,
} from 'lucide-react';

export interface EmptyStateProps {
  title?: string;
  description?: string;
}

export function EmptyState({
  title = 'No data yet',
  description = 'This module will populate once its milestone is implemented.',
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center shadow-sm dark:border-pitch-700 dark:bg-pitch-900/60 sm:py-14"
    >
      {/* Decorative background */}
      <div className="pointer-events-none absolute -left-12 -top-12 h-32 w-32 rounded-full bg-emerald-500/5 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-12 -right-12 h-32 w-32 rounded-full bg-emerald-500/5 blur-3xl" />

      {/* Icon */}
      <motion.div
        animate={{
          y: [0, -4, 0],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10"
      >
        <Inbox className="h-7 w-7 text-emerald-600 dark:text-pulse-400" />

        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-100 dark:border-pitch-900 dark:bg-emerald-500/20">
          <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
        </span>
      </motion.div>

      {/* Content */}
      <div className="relative max-w-md">
        <h3 className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
          {title}
        </h3>

        <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-zinc-500 dark:text-zinc-400 sm:text-sm">
          {description}
        </p>
      </div>

      {/* Decorative bottom indicator */}
      <div className="relative mt-6 flex items-center gap-2">
        <span className="h-1 w-1 rounded-full bg-emerald-500/40" />
        <span className="h-1.5 w-5 rounded-full bg-emerald-500/60" />
        <span className="h-1 w-1 rounded-full bg-emerald-500/40" />
      </div>
    </motion.div>
  );
}
