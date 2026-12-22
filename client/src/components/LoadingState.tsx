import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Checking service status...' }: LoadingStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-10 text-zinc-400"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-6 w-6 animate-spin text-pulse-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
