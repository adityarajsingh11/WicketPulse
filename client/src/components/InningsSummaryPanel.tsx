// import { Sparkles } from 'lucide-react';
// import type { InningsAiSummary } from '@shared/types';
// import { EmptyState } from './EmptyState';
// import { LoadingState } from './LoadingState';

// export interface InningsSummaryPanelProps {
//   summaries: InningsAiSummary[];
//   loading: boolean;
// }

// export function InningsSummaryPanel({ summaries, loading }: InningsSummaryPanelProps) {
//   if (loading) {
//     return <LoadingState label="Loading innings summaries..." />;
//   }

//   if (summaries.length === 0) {
//     return (
//       <EmptyState
//         title="No innings summaries yet"
//         description="Summaries with 3 verified highlights are generated automatically when an innings concludes."
//       />
//     );
//   }

//   return (
//     <div className="space-y-4">
//       {summaries.map((item) => (
//         <article key={item.id} className="surface-card space-y-4 p-6">
//           <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pitch-700/70 pb-3">
//             <div>
//               <h3 className="font-display text-base font-semibold text-zinc-100">
//                 Cycle #{item.cycle} · Innings {item.innings}: {item.battingCode} {item.runs}/
//                 {item.wickets} ({item.overs} ov)
//               </h3>
//               <p className="text-xs text-zinc-400">
//                 vs {item.bowlingCode} · Generated{' '}
//                 {new Date(item.generatedAt).toLocaleTimeString([], {
//                   hour: '2-digit',
//                   minute: '2-digit'
//                 })}
//               </p>
//             </div>
//             <span
//               className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
//                 item.isAiGenerated
//                   ? 'border-pulse-500/40 bg-pulse-500/15 text-pulse-lime'
//                   : 'border-zinc-600 bg-zinc-800/70 text-zinc-300'
//               }`}
//             >
//               <Sparkles className="h-3 w-3" />
//               {item.isAiGenerated ? `AI · ${item.source}` : 'Fallback Stats'}
//             </span>
//           </div>

//           <p className="text-sm leading-relaxed text-zinc-200">{item.summary}</p>

//           <ul className="space-y-2">
//             {item.highlights.map((highlight, idx) => (
//               <li
//                 key={idx}
//                 className="flex items-start gap-2.5 rounded-xl border border-pitch-800 bg-pitch-950/70 px-3.5 py-2.5 text-xs text-zinc-200"
//               >
//                 <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pulse-500/15 font-mono text-[10px] font-bold text-pulse-lime">
//                   {idx + 1}
//                 </span>
//                 <span>{highlight}</span>
//               </li>
//             ))}
//           </ul>
//         </article>
//       ))}
//     </div>
//   );
// }



import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Trophy,
  Clock3,
  ShieldCheck,
  Zap,
  Layers3,
} from 'lucide-react';

import type { InningsAiSummary } from '@shared/types';
import { EmptyState } from './EmptyState';
import { LoadingState } from './LoadingState';

export interface InningsSummaryPanelProps {
  summaries: InningsAiSummary[];
  loading: boolean;
}

export function InningsSummaryPanel({
  summaries,
  loading,
}: InningsSummaryPanelProps) {
  // Group innings summaries by cycle
  const groupedSummaries = useMemo(() => {
    const groups = new Map<number, InningsAiSummary[]>();

    summaries.forEach((item) => {
      const existing = groups.get(item.cycle) ?? [];
      existing.push(item);
      groups.set(item.cycle, existing);
    });

    return Array.from(groups.entries())
      .sort(([cycleA], [cycleB]) => cycleA - cycleB)
      .map(([cycle, innings]) => ({
        cycle,
        innings: [...innings].sort(
          (a, b) => a.innings - b.innings
        ),
      }));
  }, [summaries]);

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
    <div className="space-y-7">
      {groupedSummaries.map((group, groupIndex) => (
        <motion.section
          key={group.cycle}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.35,
            delay: Math.min(groupIndex * 0.07, 0.3),
          }}
          className="overflow-hidden rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.025] shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/[0.025]"
        >
          {/* CYCLE HEADER */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/15 bg-emerald-500/5 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Layers3 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                  Innings Analysis
                </p>

                <h3 className="font-display text-lg font-black text-slate-900 dark:text-white">
                  Cycle #{group.cycle}
                </h3>
              </div>
            </div>

            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              {group.innings.length}{' '}
              {group.innings.length === 1 ? 'Innings' : 'Innings'}
            </span>
          </div>

          {/* INNINGS CARDS */}
          <div className="space-y-4 p-4 sm:p-5">
            {group.innings.map((item, index) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.06 }}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:border-emerald-500/30 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                {/* INNINGS HEADER */}
                <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Trophy className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                          Innings {item.innings}
                        </p>

                        <h4 className="font-display text-base font-bold text-slate-900 dark:text-zinc-100">
                          {item.battingCode}
                          <span className="mx-2 text-slate-400">vs</span>
                          {item.bowlingCode}
                        </h4>
                      </div>
                    </div>

                    {/* AI BADGE */}
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${item.isAiGenerated
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-zinc-300'
                        }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {item.isAiGenerated
                        ? `AI · ${item.source}`
                        : 'Fallback Stats'}
                    </span>
                  </div>

                  {/* SCORE STATS */}
                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/50">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Score
                      </p>
                      <p className="mt-1 text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {item.runs}/{item.wickets}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/50">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Overs
                      </p>
                      <p className="mt-1 text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {item.overs}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/50">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Highlights
                      </p>
                      <p className="mt-1 text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {item.highlights.length}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500">
                    <Clock3 className="h-3.5 w-3.5" />
                    Generated{' '}
                    {new Date(item.generatedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                {/* SUMMARY */}
                <div className="p-5 sm:p-6">
                  <div className="mb-3 flex items-center gap-2">
                    <Zap className="h-4 w-4 text-emerald-500" />
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                      Match Insights
                    </h5>
                  </div>

                  <p className="rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-4 text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
                    {item.summary}
                  </p>

                  {/* HIGHLIGHTS */}
                  <div className="mb-3 mt-6 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                        Key Highlights
                      </h5>
                    </div>

                    <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                      {item.highlights.length} Highlights
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {item.highlights.map((highlight, idx) => (
                      <li
                        key={`${item.id}-${idx}`}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-zinc-300"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          {idx + 1}
                        </span>

                        <span className="pt-1">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.article>
            ))}
          </div>
        </motion.section>
      ))}
    </div>
  );
}
