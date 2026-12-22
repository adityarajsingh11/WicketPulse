import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, MapPin, RefreshCw, Shield, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Match } from '@shared/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchMatches } from '../services/matchService';

const statusBadgeStyles: Record<Match['status'], string> = {
  LIVE: 'border-pulse-500/40 bg-pulse-500/15 text-pulse-lime',
  UPCOMING: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  INNINGS_BREAK: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  COMPLETED: 'border-zinc-700 bg-zinc-800/70 text-zinc-300'
};

export function MatchesPage() {
  const { isAdmin } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await fetchMatches();
      setMatches(list);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to load matches right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-50">Matches</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Stored fixtures managed by WicketPulse administrators. Live simulation begins in Phase 3.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMatches()}
            className="inline-flex items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-900 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-pulse-400/50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {isAdmin && (
            <Link
              to="/admin/matches"
              className="inline-flex items-center gap-2 rounded-xl bg-pulse-500 px-3.5 py-2 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400"
            >
              <Shield className="h-4 w-4" />
              Manage Matches
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading matches..." />
      ) : errorMessage ? (
        <ErrorState title="Could not load matches" message={errorMessage} onRetry={() => void loadMatches()} />
      ) : matches.length === 0 ? (
        <EmptyState
          title="No matches created yet"
          description={
            isAdmin
              ? 'Use Manage Matches to create the first fixture (for example, match ID "demo").'
              : 'Administrators have not published any matches yet. Check back soon.'
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {matches.map((match) => (
            <article key={match.id} className="surface-card flex flex-col gap-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-zinc-100">{match.title}</h2>
                  <p className="mt-0.5 font-mono text-xs text-zinc-500">ID: {match.id}</p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeStyles[match.status]}`}
                >
                  {match.status}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-pitch-700/70 bg-pitch-950/70 px-4 py-3 text-sm">
                <span className="font-semibold text-zinc-100">
                  {match.teams[0].name} <span className="text-zinc-500">({match.teams[0].code})</span>
                </span>
                <span className="text-xs font-semibold text-pulse-400">VS</span>
                <span className="text-right font-semibold text-zinc-100">
                  {match.teams[1].name} <span className="text-zinc-500">({match.teams[1].code})</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-pulse-400" />
                  {match.format} · {match.oversLimit} overs/innings
                </span>
                {match.venue && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    {match.venue}
                  </span>
                )}
              </div>

              {match.resultText && (
                <p className="text-xs font-medium text-pulse-lime">{match.resultText}</p>
              )}

              <Link
                to={`/matches/${encodeURIComponent(match.id)}`}
                className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-lg border border-pulse-500/40 bg-pulse-500/10 px-3 py-1.5 text-xs font-semibold text-pulse-lime transition hover:bg-pulse-500/20"
              >
                Open Match Centre
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
