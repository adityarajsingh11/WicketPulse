import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import type { LeaderboardResponse, LeaderboardScope } from '@shared/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchLeaderboard } from '../services/communityService';

export function LeaderboardPage() {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async (selectedScope: LeaderboardScope) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchLeaderboard(selectedScope, 50);
      setData(response);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to load leaderboard right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(scope);
  }, [scope, load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-50">Leaderboard</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Top WicketPulse predictors ranked by verified points and accuracy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data?.cached && (
            <span className="rounded-md border border-pitch-700 bg-pitch-900 px-2 py-1 font-mono text-[11px] text-pulse-400">
              Redis Cached
            </span>
          )}
          <button
            type="button"
            onClick={() => void load(scope)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-pitch-700 bg-pitch-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-pulse-400/50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-pitch-700/70">
        {(['global', 'weekly'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setScope(tab)}
            className={`border-b-2 px-4 py-2 text-sm font-medium capitalize transition ${
              scope === tab
                ? 'border-pulse-400 text-pulse-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="surface-card p-6">
        {loading ? (
          <LoadingState label={`Loading ${scope} leaderboard...`} />
        ) : errorMessage ? (
          <ErrorState
            title="Could not load leaderboard"
            message={errorMessage}
            onRetry={() => void load(scope)}
          />
        ) : !data || data.entries.length === 0 ? (
          <EmptyState
            title="No settled predictions yet"
            description="Points appear here once match predictions are settled using verified results."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-pitch-700/70 text-xs text-zinc-400">
                <tr>
                  <th className="py-2 pr-3 font-medium">Rank</th>
                  <th className="py-2 pr-3 font-medium">Player</th>
                  <th className="py-2 px-2 text-right font-medium">Points</th>
                  <th className="py-2 px-2 text-right font-medium">Won / Total</th>
                  <th className="py-2 pl-2 text-right font-medium">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pitch-800/80">
                {data.entries.map((entry) => (
                  <tr key={entry.userId} className="text-zinc-200">
                    <td className="py-3 pr-3 font-mono font-semibold text-pulse-lime">
                      {entry.rank === 1 ? (
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5" />1
                        </span>
                      ) : (
                        entry.rank
                      )}
                    </td>
                    <td className="py-3 pr-3 font-medium">{entry.userName}</td>
                    <td className="py-3 px-2 text-right font-semibold text-zinc-50">
                      {entry.points}
                    </td>
                    <td className="py-3 px-2 text-right text-xs text-zinc-400">
                      {entry.wonCount} / {entry.totalPredictions}
                    </td>
                    <td className="py-3 pl-2 text-right text-xs text-pulse-400">
                      {entry.accuracy.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
