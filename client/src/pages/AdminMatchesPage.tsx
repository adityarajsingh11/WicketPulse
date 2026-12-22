import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { Match, MatchFormat, MatchStatus } from '@shared/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { isNormalizedApiError } from '../services/apiClient';
import { createMatch, deleteMatch, fetchMatches } from '../services/matchService';

export function AdminMatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [id, setId] = useState('');
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [format, setFormat] = useState<MatchFormat>('T5');
  const [oversLimit, setOversLimit] = useState(5);
  const [status, setStatus] = useState<MatchStatus>('UPCOMING');
  const [teamACode, setTeamACode] = useState('IND');
  const [teamAName, setTeamAName] = useState('India');
  const [teamBCode, setTeamBCode] = useState('AUS');
  const [teamBName, setTeamBName] = useState('Australia');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      setMatches(await fetchMatches());
    } catch (err: unknown) {
      setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to fetch matches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  async function handleCreate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const created = await createMatch({
        ...(id.trim() ? { id: id.trim() } : {}),
        title: title.trim(),
        venue: venue.trim(),
        format,
        oversLimit: Number(oversLimit),
        status,
        teams: [
          { code: teamACode.trim().toUpperCase(), name: teamAName.trim(), players: [] },
          { code: teamBCode.trim().toUpperCase(), name: teamBName.trim(), players: [] }
        ]
      });
      setMatches((prev) => [created, ...prev]);
      setSuccessMessage(`Match "${created.title}" (${created.id}) created.`);
      setId('');
      setTitle('');
      setVenue('');
    } catch (err: unknown) {
      setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to create match.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(matchId: string): Promise<void> {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteMatch(matchId);
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      setSuccessMessage(`Match "${matchId}" deleted.`);
    } catch (err: unknown) {
      setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to delete match.');
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-50">Admin — Match Management</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Create and manage fixtures. Protected by backend JWT + <code className="text-pulse-400">admin</code> role authorization.
        </p>
      </div>

      <form onSubmit={(e) => void handleCreate(e)} className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-semibold text-zinc-100">Create New Match</h2>

        {errorMessage && <ErrorState title="Action failed" message={errorMessage} />}
        {successMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-pulse-500/30 bg-pulse-500/10 px-4 py-3 text-sm text-pulse-lime">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Custom ID (optional, e.g. demo)"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Match title"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Venue"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as MatchFormat)}
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 focus:border-pulse-400 focus:outline-none"
          >
            <option value="T5">T5 (5 overs)</option>
            <option value="T20">T20</option>
            <option value="ODI">ODI</option>
            <option value="CUSTOM">CUSTOM</option>
          </select>
          <input
            type="number"
            min={1}
            max={50}
            required
            value={oversLimit}
            onChange={(e) => setOversLimit(Number(e.target.value))}
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 focus:border-pulse-400 focus:outline-none"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as MatchStatus)}
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 focus:border-pulse-400 focus:outline-none"
          >
            <option value="UPCOMING">UPCOMING</option>
            <option value="LIVE">LIVE</option>
            <option value="INNINGS_BREAK">INNINGS_BREAK</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <input
            type="text"
            required
            maxLength={6}
            value={teamACode}
            onChange={(e) => setTeamACode(e.target.value)}
            placeholder="Team A code"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm uppercase text-zinc-100 focus:border-pulse-400 focus:outline-none"
          />
          <input
            type="text"
            required
            value={teamAName}
            onChange={(e) => setTeamAName(e.target.value)}
            placeholder="Team A name"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 focus:border-pulse-400 focus:outline-none"
          />
          <div className="hidden lg:block" />
          <input
            type="text"
            required
            maxLength={6}
            value={teamBCode}
            onChange={(e) => setTeamBCode(e.target.value)}
            placeholder="Team B code"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm uppercase text-zinc-100 focus:border-pulse-400 focus:outline-none"
          />
          <input
            type="text"
            required
            value={teamBName}
            onChange={(e) => setTeamBName(e.target.value)}
            placeholder="Team B name"
            className="rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 focus:border-pulse-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-pulse-500 px-4 py-2.5 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {submitting ? 'Creating...' : 'Create Match'}
        </button>
      </form>

      <section className="surface-card p-6">
        <h2 className="mb-4 font-display text-lg font-semibold text-zinc-100">Existing Matches</h2>
        {loading ? (
          <LoadingState label="Loading fixtures..." />
        ) : matches.length === 0 ? (
          <EmptyState title="No matches yet" description="Create a match using the form above." />
        ) : (
          <div className="divide-y divide-pitch-700/70">
            {matches.map((match) => (
              <div
                key={match.id}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-100">
                    {match.title}{' '}
                    <span className="font-mono text-xs font-normal text-zinc-500">({match.id})</span>
                  </p>
                  <p className="text-xs text-zinc-400">
                    {match.teams[0].code} vs {match.teams[1].code} · {match.status} · {match.oversLimit} overs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(match.id)}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/20 px-3 py-1.5 text-xs font-medium text-red-200 transition hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
