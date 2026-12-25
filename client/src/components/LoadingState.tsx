import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  label?: string;
}

export function LoadingState({
  label = 'Checking service status...',
}: LoadingStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500 dark:text-zinc-400"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-7 w-7 animate-spin text-emerald-500 dark:text-emerald-400" />

      <p className="text-sm font-medium tracking-wide">
        {label}
      </p>
    </motion.div>
  );
}
