import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to connect',
  message = 'Something went wrong while contacting the backend.',
  onRetry
}: ErrorStateProps) {
  return (
    <div
      className="flex flex-col items-start gap-3 rounded-xl border border-red-500/30 bg-red-950/20 p-5 text-red-100"
      role="alert"
    >
      <div className="flex items-center gap-2 text-red-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      <p className="text-sm text-red-200/80">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-200 transition hover:bg-red-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
