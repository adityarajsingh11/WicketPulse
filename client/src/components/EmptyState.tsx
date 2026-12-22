import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title?: string;
  description?: string;
}

export function EmptyState({
  title = 'No data yet',
  description = 'This module will populate once its milestone is implemented.'
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-pitch-700 bg-pitch-900/50 px-6 py-10 text-center">
      <Inbox className="h-6 w-6 text-zinc-500" />
      <h3 className="text-sm font-medium text-zinc-200">{title}</h3>
      <p className="max-w-sm text-xs text-zinc-400">{description}</p>
    </div>
  );
}
