import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  RefreshCw,
  Target,
  Trophy,
  UserRound,
  Medal,
  TrendingUp,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  Clock3,
  XCircle,
  ArrowUpRight
} from 'lucide-react';
import type { UserProfileStats } from '@shared/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchMyProfileStats } from '../services/communityService';

const cardClass =
  'rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#0b110f]';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function getPredictionStatusStyle(status: string): string {
  const normalized = status.toUpperCase();

  if (normalized === 'WON' || normalized === 'CORRECT') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
  }

  if (normalized === 'LOST' || normalized === 'INCORRECT') {
    return 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400';
  }

  if (normalized === 'PENDING') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }

  return 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
}

function getPredictionStatusIcon(status: string) {
  const normalized = status.toUpperCase();

  if (normalized === 'WON' || normalized === 'CORRECT') {
    return CheckCircle2;
  }

  if (normalized === 'LOST' || normalized === 'INCORRECT') {
    return XCircle;
  }

  return Clock3;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: typeof Trophy;
  accent: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className={`${cardClass} p-5`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {title}
          </p>

          <p className="mt-2 font-display text-3xl font-black text-zinc-900 dark:text-white">
            {value}
          </p>

          <p className="mt-1 text-[10px] text-zinc-500">
            {subtitle}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}

export function ProfilePage() {
  const [profile, setProfile] = useState<UserProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage(null);

    try {
      setProfile(await fetchMyProfileStats());
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to load profile stats.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <LoadingState label="Loading your profile..." />;
  }

  if (errorMessage || !profile) {
    return (
      <ErrorState
        title="Profile unavailable"
        message={errorMessage ?? 'Unable to load profile.'}
        onRetry={() => void load()}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <UserRound className="h-5 w-5 text-emerald-500" />
            <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
              My Profile
            </h1>
          </div>

          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Your cricket journey, performance and achievements.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-400"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Profile Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#0b110f]"
      >
        <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-emerald-500/[0.07] blur-3xl" />

        <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 font-display text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {getInitials(profile.user.name)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
                {profile.user.name}
              </h2>

              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                {profile.user.role}
              </span>
            </div>

            <p className="mt-2 break-all text-sm text-zinc-500 dark:text-zinc-400">
              {profile.user.email}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-zinc-500">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 dark:bg-zinc-900">
                <Trophy className="h-3.5 w-3.5 text-emerald-500" />
                WicketPulse Member
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 dark:bg-zinc-900">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                Prediction Player
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 text-right sm:block">
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Total Points
            </p>

            <p className="mt-1 font-display text-4xl font-black text-emerald-500">
              {profile.totalPoints}
            </p>

            <p className="mt-1 text-[10px] text-zinc-500">
              Your overall score
            </p>
          </div>
        </div>
      </motion.section>

      {/* Performance Stats */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
            Performance Overview
          </h2>

          <p className="mt-1 text-xs text-zinc-500">
            Your prediction performance and leaderboard positions.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Points"
            value={profile.totalPoints}
            subtitle="Overall prediction points"
            icon={Trophy}
            accent="bg-emerald-500/10 text-emerald-500"
          />

          <StatCard
            title="Accuracy"
            value={`${profile.accuracy.toFixed(1)}%`}
            subtitle="Prediction accuracy"
            icon={Target}
            accent="bg-sky-500/10 text-sky-500"
          />

          <StatCard
            title="Global Rank"
            value={profile.globalRank ?? '—'}
            subtitle="Overall leaderboard"
            icon={Medal}
            accent="bg-amber-500/10 text-amber-500"
          />

          <StatCard
            title="Weekly Rank"
            value={profile.weeklyRank ?? '—'}
            subtitle="Weekly leaderboard"
            icon={TrendingUp}
            accent="bg-violet-500/10 text-violet-500"
          />
        </div>
      </section>

      {/* Achievements */}
      <section className={`${cardClass} space-y-5 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <Award className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Achievements
              </h2>

              <p className="text-[10px] text-zinc-500">
                Your unlocked milestones and badges
              </p>
            </div>
          </div>

          <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
            {profile.achievements.length} UNLOCKED
          </span>
        </div>

        {profile.achievements.length === 0 ? (
          <EmptyState
            title="No badges unlocked yet"
            description="Make a prediction, win a match call, or join live chat to unlock achievement badges."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profile.achievements.map((badge, index) => (
              <motion.div
                key={badge.code}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -3 }}
                className="rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.08] to-transparent p-4 transition hover:border-amber-500/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10">
                    <Award className="h-5 w-5 text-amber-500" />
                  </div>

                  <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                    UNLOCKED
                  </span>
                </div>

                <p className="mt-4 text-sm font-bold text-zinc-900 dark:text-white">
                  {badge.title}
                </p>

                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {badge.description}
                </p>

                <div className="mt-4 flex items-center gap-1.5 border-t border-amber-500/10 pt-3 text-[10px] text-zinc-500">
                  <CalendarDays className="h-3 w-3" />
                  Unlocked {new Date(badge.awardedAt).toLocaleDateString()}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Prediction History */}
      <section className={`${cardClass} space-y-5 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500">
              <Target className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Prediction History
              </h2>

              <p className="text-[10px] text-zinc-500">
                Your recent match predictions
              </p>
            </div>
          </div>

          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[10px] font-semibold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
            {profile.recentPredictions.length} RECENT
          </span>
        </div>

        {profile.recentPredictions.length === 0 ? (
          <EmptyState
            title="No predictions yet"
            description="Head to any match centre to submit your match winner, toss, or score predictions."
          />
        ) : (
          <div className="space-y-2">
            {profile.recentPredictions.map((pred, index) => {
              const StatusIcon = getPredictionStatusIcon(pred.status);

              return (
                <motion.div
                  key={pred.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 transition hover:border-emerald-500/30 dark:border-zinc-800 dark:bg-zinc-900/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white">
                        {pred.matchId}
                      </span>

                      <span className="rounded-md bg-zinc-200 px-2 py-0.5 text-[9px] font-semibold uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {pred.type.replaceAll('_', ' ')}
                      </span>
                    </div>

                    <p className="mt-2 break-words text-xs text-zinc-600 dark:text-zinc-300">
                      <span className="font-semibold text-zinc-500">
                        Pick:
                      </span>{' '}
                      {pred.value}
                    </p>

                    {pred.actualValue && (
                      <p className="mt-1 break-words text-xs text-zinc-500">
                        <span className="font-semibold">
                          Actual:
                        </span>{' '}
                        {pred.actualValue}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getPredictionStatusStyle(pred.status)}`}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {pred.status}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      +{pred.pointsAwarded} pts
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <div className="flex items-center justify-center gap-2 py-3 text-[10px] font-medium tracking-wide text-zinc-400">
        <Trophy className="h-3.5 w-3.5 text-emerald-500" />
        EVERY BALL. EVERY MOMENT. EVERY PULSE.
      </div>
    </div>
  );
}
