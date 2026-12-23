import { useCallback, useEffect, useState } from 'react';
import { Award, RefreshCw, Target, Trophy } from 'lucide-react';
import type { UserProfileStats } from '@shared/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchMyProfileStats } from '../services/communityService';

export function ProfilePage() {
  const [profile, setProfile] = useState<UserProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      setProfile(await fetchMyProfileStats());
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to load profile stats.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your profile..." />;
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-50">{profile.user.name}</h1>
          <p className="text-sm text-zinc-400">
            {profile.user.email} · <span className="text-pulse-400">{profile.user.role}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-pitch-700 bg-pitch-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-pulse-400/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-5">
          <p className="text-xs text-zinc-400">Total Points</p>
          <p className="mt-1 font-display text-3xl font-bold text-pulse-lime">
            {profile.totalPoints}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-zinc-400">Accuracy</p>
          <p className="mt-1 font-display text-3xl font-bold text-zinc-50">
            {profile.accuracy.toFixed(1)}%
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-zinc-400">Global Rank</p>
          <p className="mt-1 flex items-center gap-1.5 font-display text-3xl font-bold text-zinc-50">
            <Trophy className="h-5 w-5 text-pulse-400" />
            {profile.globalRank ?? '—'}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-zinc-400">Weekly Rank</p>
          <p className="mt-1 flex items-center gap-1.5 font-display text-3xl font-bold text-zinc-50">
            <Target className="h-5 w-5 text-pulse-400" />
            {profile.weeklyRank ?? '—'}
          </p>
        </div>
      </div>

      <section className="surface-card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-pulse-lime" />
          <h2 className="font-display text-lg font-semibold text-zinc-100">Achievements</h2>
        </div>
        {profile.achievements.length === 0 ? (
          <EmptyState
            title="No badges unlocked yet"
            description="Make a prediction, win a match call, or join live chat to unlock achievement badges."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profile.achievements.map((badge) => (
              <div
                key={badge.code}
                className="rounded-xl border border-pulse-500/30 bg-pulse-500/10 p-4"
              >
                <p className="text-sm font-semibold text-pulse-lime">{badge.title}</p>
                <p className="mt-1 text-xs text-zinc-300">{badge.description}</p>
                <p className="mt-2 text-[10px] text-zinc-400">
                  Unlocked {new Date(badge.awardedAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-semibold text-zinc-100">Prediction History</h2>
        {profile.recentPredictions.length === 0 ? (
          <EmptyState
            title="No predictions yet"
            description="Head to any match centre to submit your match winner, toss, or score predictions."
          />
        ) : (
          <div className="divide-y divide-pitch-800">
            {profile.recentPredictions.map((pred) => (
              <div
                key={pred.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-zinc-100">
                    {pred.matchId} · {pred.type.replaceAll('_', ' ')}
                  </span>
                  <span className="ml-2 text-zinc-400">
                    Pick: {pred.value}
                    {pred.actualValue ? ` · Actual: ${pred.actualValue}` : ''}
                  </span>
                </div>
                <span className="font-semibold text-pulse-400">
                  {pred.status} {pred.pointsAwarded > 0 ? `(+${pred.pointsAwarded})` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
