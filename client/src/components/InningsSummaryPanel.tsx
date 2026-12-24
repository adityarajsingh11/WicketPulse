import { Sparkles } from 'lucide-react';
import type { InningsAiSummary } from '@shared/types';
import { EmptyState } from './EmptyState';
import { LoadingState } from './LoadingState';

export interface InningsSummaryPanelProps {
  summaries: InningsAiSummary[];
  loading: boolean;
}

export function InningsSummaryPanel({ summaries, loading }: InningsSummaryPanelProps) {
  if (loading) {
    return <LoadingState label="Loading innings summaries..." />;
  }

  if (summaries.length === 0) {
    return (
      <EmptyState
        title="No innings summaries yet"
        description="Summaries with 3 verified highlights are generated automatically when an innings concludes."
      />
    );
  }

  return (
    <div className="space-y-4">
      {summaries.map((item) => (
        <article key={item.id} className="surface-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pitch-700/70 pb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-100">
                Cycle #{item.cycle} · Innings {item.innings}: {item.battingCode} {item.runs}/
                {item.wickets} ({item.overs} ov)
              </h3>
              <p className="text-xs text-zinc-400">
                vs {item.bowlingCode} · Generated{' '}
                {new Date(item.generatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                item.isAiGenerated
                  ? 'border-pulse-500/40 bg-pulse-500/15 text-pulse-lime'
                  : 'border-zinc-600 bg-zinc-800/70 text-zinc-300'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {item.isAiGenerated ? `AI · ${item.source}` : 'Fallback Stats'}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-zinc-200">{item.summary}</p>

          <ul className="space-y-2">
            {item.highlights.map((highlight, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-pitch-800 bg-pitch-950/70 px-3.5 py-2.5 text-xs text-zinc-200"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pulse-500/15 font-mono text-[10px] font-bold text-pulse-lime">
                  {idx + 1}
                </span>
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
