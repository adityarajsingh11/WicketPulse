import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import {
  Activity,
  Award,
  CheckCircle2,
  Crown,
  Medal,
  RefreshCw,
  Target,
  Trophy,
  TrendingUp,
  Users,
} from 'lucide-react';

import type {
  LeaderboardResponse,
  LeaderboardScope,
} from '@shared/types';

import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';

import { isNormalizedApiError } from '../services/apiClient';
import { fetchLeaderboard } from '../services/communityService';

function getRankStyle(rank: number) {
  if (rank === 1) {
    return {
      icon: Crown,
      badge:
        'border-amber-400/30 bg-amber-400/10 text-amber-600 dark:text-amber-400',
      card:
        'border-amber-400/30 bg-amber-50/70 dark:bg-amber-500/[0.06]',
    };
  }

  if (rank === 2) {
    return {
      icon: Medal,
      badge:
        'border-slate-400/30 bg-slate-400/10 text-slate-600 dark:text-slate-300',
      card:
        'border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/40',
    };
  }

  return {
    icon: Award,
    badge:
      'border-orange-500/20 bg-orange-500/10 text-orange-600 dark:text-orange-400',
    card:
      'border-orange-500/20 bg-orange-50/50 dark:bg-orange-500/[0.04]',
  };
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: typeof Trophy;
  color: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {title}
          </p>

          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500 dark:text-zinc-500">
        {description}
      </p>
    </motion.div>
  );
}

export function LeaderboardPage() {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    async (selectedScope: LeaderboardScope, isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setErrorMessage(null);

      try {
        const response = await fetchLeaderboard(selectedScope, 50);
        setData(response);
      } catch (err: unknown) {
        setErrorMessage(
          isNormalizedApiError(err)
            ? err.message
            : 'Unable to load leaderboard right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void load(scope);
  }, [scope, load]);

  const entries = data?.entries ?? [];

  const topPlayers = [...entries]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3);

  const totalPlayers = entries.length;

  const totalPoints = entries.reduce(
    (sum, entry) => sum + entry.points,
    0
  );

  const averageAccuracy =
    totalPlayers > 0
      ? entries.reduce((sum, entry) => sum + entry.accuracy, 0) /
      totalPlayers
      : 0;

  const totalPredictions = entries.reduce(
    (sum, entry) => sum + entry.totalPredictions,
    0
  );

  const totalWon = entries.reduce(
    (sum, entry) => sum + entry.wonCount,
    0
  );

  return (
    <div className="space-y-8 pb-10">

      {/* HEADER */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
              <Trophy className="h-5 w-5" />
            </span>

            <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              Fan Rankings
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            Leaderboard
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Top WicketPulse predictors ranked by verified points and accuracy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data?.cached && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Redis Cached
            </span>
          )}

          <button
            type="button"
            onClick={() => void load(scope, true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-300 dark:hover:text-emerald-400"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''
                }`}
            />
            Refresh
          </button>
        </div>
      </motion.div>

      {/* SCOPE TABS */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(['global', 'weekly'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setScope(tab)}
            className={`relative rounded-lg px-5 py-2.5 text-sm font-semibold capitalize transition-colors ${scope === tab
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
          >
            {scope === tab && (
              <motion.span
                layoutId="leaderboard-active-tab"
                className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-slate-800"
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              />
            )}

            <span className="relative z-10">
              {tab === 'global' ? 'Global Rankings' : 'Weekly Rankings'}
            </span>
          </button>
        ))}
      </div>

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <LoadingState label={`Loading ${scope} leaderboard...`} />
        </div>
      ) : errorMessage ? (
        <ErrorState
          title="Could not load leaderboard"
          message={errorMessage}
          onRetry={() => void load(scope)}
        />
      ) : !data || entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            title="No settled predictions yet"
            description="Points appear here once match predictions are settled using verified results."
          />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={scope}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >

            {/* STATISTICS */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Ranked Players"
                value={totalPlayers}
                description="Players in this leaderboard"
                icon={Users}
                color="bg-violet-500/10 text-violet-600 dark:text-violet-400"
              />

              <StatCard
                title="Total Points"
                value={totalPoints.toLocaleString()}
                description="Combined points earned"
                icon={Trophy}
                color="bg-amber-500/10 text-amber-600 dark:text-amber-400"
              />

              <StatCard
                title="Avg. Accuracy"
                value={`${averageAccuracy.toFixed(1)}%`}
                description="Average prediction accuracy"
                icon={Target}
                color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              />

              <StatCard
                title="Predictions Won"
                value={`${totalWon.toLocaleString()} / ${totalPredictions.toLocaleString()}`}
                description="Won versus total predictions"
                icon={CheckCircle2}
                color="bg-blue-500/10 text-blue-600 dark:text-blue-400"
              />
            </section>

            {/* TOP THREE */}
            {topPlayers.length > 0 && (
              <section>
                <div className="mb-5">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-zinc-50">
                    Top Performers
                  </h2>

                  <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                    The leading predictors in the {scope} rankings.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  {topPlayers.map((player, index) => {
                    const style = getRankStyle(player.rank);
                    const RankIcon = style.icon;

                    return (
                      <motion.div
                        key={player.userId}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.08 }}
                        whileHover={{ y: -4 }}
                        className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm ${style.card}`}
                      >
                        <div className="absolute -right-5 -top-5 opacity-[0.06]">
                          <RankIcon className="h-28 w-28" />
                        </div>

                        <div className="relative">
                          <div className="flex items-center justify-between">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style.badge}`}>
                              <RankIcon className="h-3.5 w-3.5" />
                              Rank #{player.rank}
                            </span>

                            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                              {player.accuracy.toFixed(1)}% accuracy
                            </span>
                          </div>

                          <div className="mt-5">
                            <h3 className="truncate text-lg font-bold text-slate-900 dark:text-zinc-50">
                              {player.userName}
                            </h3>

                            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                              {player.wonCount} predictions won
                            </p>
                          </div>

                          <div className="mt-5 flex items-end justify-between">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                                Total Points
                              </p>

                              <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-zinc-50">
                                {player.points.toLocaleString()}
                              </p>
                            </div>

                            <TrendingUp className="h-6 w-6 text-emerald-500" />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* RANKING TABLE */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">

              <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-zinc-50">
                    Player Rankings
                  </h2>

                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    Detailed performance and prediction statistics.
                  </p>
                </div>

                <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-zinc-300">
                  Top {entries.length} Players
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
                    <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      <th className="px-5 py-4">Rank</th>
                      <th className="px-5 py-4">Player</th>
                      <th className="px-5 py-4 text-right">Points</th>
                      <th className="px-5 py-4 text-right">Won / Total</th>
                      <th className="px-5 py-4 text-right">Accuracy</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {entries.map((entry, index) => {
                      const style = getRankStyle(entry.rank);
                      const RankIcon = style.icon;

                      return (
                        <motion.tr
                          key={entry.userId}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: Math.min(index * 0.02, 0.4) }}
                          className="text-slate-700 transition-colors hover:bg-emerald-500/[0.03] dark:text-zinc-300 dark:hover:bg-emerald-500/[0.04]"
                        >
                          <td className="px-5 py-4">
                            {entry.rank <= 3 ? (
                              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${style.badge}`}>
                                <RankIcon className="h-4 w-4" />
                              </span>
                            ) : (
                              <span className="pl-2 font-mono text-sm font-bold text-slate-500 dark:text-zinc-400">
                                #{entry.rank}
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <div className="font-semibold text-slate-900 dark:text-zinc-100">
                              {entry.userName}
                            </div>

                            <div className="mt-1 text-[10px] text-slate-400">
                              WicketPulse Player
                            </div>
                          </td>

                          <td className="px-5 py-4 text-right">
                            <span className="font-bold text-slate-900 dark:text-zinc-100">
                              {entry.points.toLocaleString()}
                            </span>
                            <span className="ml-1 text-[10px] text-slate-400">
                              pts
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right">
                            <span className="font-semibold text-slate-700 dark:text-zinc-300">
                              {entry.wonCount}
                            </span>
                            <span className="text-slate-400 dark:text-zinc-500">
                              {' / '}{entry.totalPredictions}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {entry.accuracy.toFixed(1)}%
                              </span>
                            </div>

                            <div className="ml-auto mt-2 h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                style={{
                                  width: `${Math.max(
                                    0,
                                    Math.min(100, entry.accuracy)
                                  )}%`,
                                }}
                              />
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 border-t border-slate-200 px-5 py-3 text-xs text-slate-400 dark:border-slate-800 dark:text-zinc-500">
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                Rankings are based on verified prediction results.
              </div>
            </section>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
