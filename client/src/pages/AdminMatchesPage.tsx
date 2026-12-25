import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react';

import { motion, AnimatePresence } from 'framer-motion';

import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  Flag,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';

import type {
  Match,
  MatchFormat,
  MatchStatus,
} from '@shared/types';

import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';

import { isNormalizedApiError } from '../services/apiClient';

import {
  createMatch,
  deleteMatch,
  fetchMatches,
} from '../services/matchService';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-zinc-100 dark:placeholder:text-slate-500';

const labelClass =
  'mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400';

function StatusBadge({ status }: { status: MatchStatus }) {
  const styles: Record<MatchStatus, string> = {
    LIVE:
      'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',

    UPCOMING:
      'border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400',

    INNINGS_BREAK:
      'border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400',

    COMPLETED:
      'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wide ${styles[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${status === 'LIVE'
          ? 'animate-pulse bg-emerald-500'
          : 'bg-current'
          }`}
      />
      {status.replace('_', ' ')}
    </span>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  description,
  color,
}: {
  title: string;
  value: number;
  icon: typeof Activity;
  description: string;
  color: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {title}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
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

export function AdminMatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const [showCreateForm, setShowCreateForm] = useState(true);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      setMatches(await fetchMatches());
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to fetch matches.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  async function handleCreate(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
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
          {
            code: teamACode.trim().toUpperCase(),
            name: teamAName.trim(),
            players: [],
          },
          {
            code: teamBCode.trim().toUpperCase(),
            name: teamBName.trim(),
            players: [],
          },
        ],
      });

      setMatches((prev) => [created, ...prev]);

      setSuccessMessage(
        `Match "${created.title}" (${created.id}) created successfully.`
      );

      setId('');
      setTitle('');
      setVenue('');

      setShowCreateForm(false);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to create match.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(matchId: string): Promise<void> {
    const confirmed = window.confirm(
      `Are you sure you want to delete match "${matchId}"?`
    );

    if (!confirmed) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setDeletingId(matchId);

    try {
      await deleteMatch(matchId);

      setMatches((prev) =>
        prev.filter((match) => match.id !== matchId)
      );

      setSuccessMessage(`Match "${matchId}" deleted successfully.`);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to delete match.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  const liveCount = matches.filter(
    (match) => match.status === 'LIVE'
  ).length;

  const upcomingCount = matches.filter(
    (match) => match.status === 'UPCOMING'
  ).length;

  const completedCount = matches.filter(
    (match) => match.status === 'COMPLETED'
  ).length;

  const inningsBreakCount = matches.filter(
    (match) => match.status === 'INNINGS_BREAK'
  ).length;

  return (
    <div className="space-y-8 pb-10">

      {/* PAGE HEADER */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </span>

            <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              Administration
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Manage fixtures, configure teams and monitor match activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMatches()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-300 dark:hover:text-emerald-400"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </motion.div>

      {/* FEEDBACK */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <ErrorState
              title="Action failed"
              message={errorMessage}
            />
          </motion.div>
        )}

        {successMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />

            <span>{successMessage}</span>

            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="ml-auto rounded-md p-1 transition hover:bg-emerald-500/10"
              aria-label="Dismiss success message"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STATISTICS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Matches"
          value={matches.length}
          icon={Trophy}
          description="All registered fixtures"
          color="bg-violet-500/10 text-violet-600 dark:text-violet-400"
        />

        <StatCard
          title="Live Matches"
          value={liveCount}
          icon={Activity}
          description="Currently in progress"
          color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        />

        <StatCard
          title="Upcoming"
          value={upcomingCount}
          icon={CalendarDays}
          description="Scheduled fixtures"
          color="bg-blue-500/10 text-blue-600 dark:text-blue-400"
        />

        <StatCard
          title="Completed"
          value={completedCount}
          icon={CheckCircle2}
          description="Finished fixtures"
          color="bg-slate-500/10 text-slate-600 dark:text-slate-300"
        />
      </section>

      {/* CREATE MATCH */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="flex w-full items-center justify-between gap-4 p-5 text-left sm:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-600 dark:text-emerald-400">
              <Plus className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-zinc-50">
                Create New Match
              </h2>

              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Configure teams, match format and fixture details.
              </p>
            </div>
          </div>

          <ChevronDown
            className={`h-5 w-5 text-slate-400 transition-transform ${showCreateForm ? 'rotate-180' : ''
              }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {showCreateForm && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="border-t border-slate-200 p-5 sm:p-6 dark:border-slate-800">

                <form
                  onSubmit={(e) => void handleCreate(e)}
                  className="space-y-7"
                >

                  {/* MATCH DETAILS */}
                  <div>
                    <div className="mb-4 flex items-center gap-2">
                      <Flag className="h-4 w-4 text-emerald-500" />

                      <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                        Match Information
                      </h3>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                      <div>
                        <label className={labelClass} htmlFor="match-id">
                          Custom Match ID
                        </label>

                        <input
                          id="match-id"
                          type="text"
                          value={id}
                          onChange={(e) => setId(e.target.value)}
                          placeholder="e.g. demo"
                          className={inputClass}
                        />

                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Optional
                        </p>
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="match-title">
                          Match Title *
                        </label>

                        <input
                          id="match-title"
                          type="text"
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="India vs Australia"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="match-venue">
                          Venue
                        </label>

                        <input
                          id="match-venue"
                          type="text"
                          value={venue}
                          onChange={(e) => setVenue(e.target.value)}
                          placeholder="WicketPulse Arena"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="match-format">
                          Match Format
                        </label>

                        <select
                          id="match-format"
                          value={format}
                          onChange={(e) =>
                            setFormat(e.target.value as MatchFormat)
                          }
                          className={inputClass}
                        >
                          <option value="T5">T5 - 5 Overs</option>
                          <option value="T20">T20</option>
                          <option value="ODI">ODI</option>
                          <option value="CUSTOM">Custom</option>
                        </select>
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="overs-limit">
                          Overs Limit *
                        </label>

                        <input
                          id="overs-limit"
                          type="number"
                          min={1}
                          max={50}
                          required
                          value={oversLimit}
                          onChange={(e) =>
                            setOversLimit(Number(e.target.value))
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="match-status">
                          Initial Status
                        </label>

                        <select
                          id="match-status"
                          value={status}
                          onChange={(e) =>
                            setStatus(e.target.value as MatchStatus)
                          }
                          className={inputClass}
                        >
                          <option value="UPCOMING">Upcoming</option>
                          <option value="LIVE">Live</option>
                          <option value="INNINGS_BREAK">Innings Break</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* TEAM CONFIGURATION */}
                  <div>
                    <div className="mb-4 flex items-center gap-2">
                      <Users className="h-4 w-4 text-emerald-500" />

                      <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                        Team Configuration
                      </h3>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">

                      {/* TEAM A */}
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
                        <div className="mb-4 flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            A
                          </span>

                          <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                            Team A
                          </h4>
                        </div>

                        <div className="space-y-4">
                          <div>
                            <label className={labelClass} htmlFor="team-a-code">
                              Team Code *
                            </label>

                            <input
                              id="team-a-code"
                              type="text"
                              required
                              maxLength={6}
                              value={teamACode}
                              onChange={(e) => setTeamACode(e.target.value)}
                              placeholder="IND"
                              className={inputClass}
                            />
                          </div>

                          <div>
                            <label className={labelClass} htmlFor="team-a-name">
                              Team Name *
                            </label>

                            <input
                              id="team-a-name"
                              type="text"
                              required
                              value={teamAName}
                              onChange={(e) => setTeamAName(e.target.value)}
                              placeholder="India"
                              className={inputClass}
                            />
                          </div>
                        </div>
                      </div>

                      {/* TEAM B */}
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
                        <div className="mb-4 flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-bold text-blue-600 dark:text-blue-400">
                            B
                          </span>

                          <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                            Team B
                          </h4>
                        </div>

                        <div className="space-y-4">
                          <div>
                            <label className={labelClass} htmlFor="team-b-code">
                              Team Code *
                            </label>

                            <input
                              id="team-b-code"
                              type="text"
                              required
                              maxLength={6}
                              value={teamBCode}
                              onChange={(e) => setTeamBCode(e.target.value)}
                              placeholder="AUS"
                              className={inputClass}
                            />
                          </div>

                          <div>
                            <label className={labelClass} htmlFor="team-b-name">
                              Team Name *
                            </label>

                            <input
                              id="team-b-name"
                              type="text"
                              required
                              value={teamBName}
                              onChange={(e) => setTeamBName(e.target.value)}
                              placeholder="Australia"
                              className={inputClass}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SUBMIT */}
                  <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-zinc-500">
                      Make sure the match and team information is correct.
                    </p>

                    <motion.button
                      whileHover={{ scale: submitting ? 1 : 1.02 }}
                      whileTap={{ scale: submitting ? 1 : 0.97 }}
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}

                      {submitting ? 'Creating Match...' : 'Create Match'}
                    </motion.button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* EXISTING MATCHES */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">

        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:p-6 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-zinc-50">
              Existing Matches
            </h2>

            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Manage your registered cricket fixtures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {matches.length} Total
            </span>

            <span className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
              {inningsBreakCount} Break
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {loading ? (
            <LoadingState label="Loading fixtures..." />
          ) : matches.length === 0 ? (
            <EmptyState
              title="No matches yet"
              description="Create your first match using the form above."
            />
          ) : (
            <div className="space-y-3">
              {matches.map((match, index) => (
                <motion.div
                  key={match.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: Math.min(index * 0.04, 0.3),
                  }}
                  className="group flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all hover:border-emerald-500/30 hover:bg-emerald-500/[0.025] sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-emerald-500/[0.03]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                        {match.title}
                      </h3>

                      <StatusBadge status={match.status} />
                    </div>

                    <p className="mt-1 font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                      ID: {match.id}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                        <span className="rounded bg-slate-200 px-2 py-1 dark:bg-slate-800">
                          {match.teams[0].code}
                        </span>

                        <span className="text-slate-400">VS</span>

                        <span className="rounded bg-slate-200 px-2 py-1 dark:bg-slate-800">
                          {match.teams[1].code}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1">
                        <CircleDot className="h-3.5 w-3.5" />
                        {match.format}
                      </span>

                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="h-3.5 w-3.5" />
                        {match.oversLimit} overs
                      </span>
                    </div>

                    {match.venue && (
                      <p className="mt-2 text-xs text-slate-500 dark:text-zinc-500">
                        {match.venue}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(match.id)}
                    disabled={deletingId !== null}
                    className="inline-flex w-fit shrink-0 items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:border-red-500/40 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
                  >
                    {deletingId === match.id ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}

                    {deletingId === match.id ? 'Deleting...' : 'Delete'}
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FOOTNOTE */}
      <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-zinc-500">
        <ShieldCheck className="h-4 w-4 text-emerald-500" />

        Admin operations are protected by backend JWT authentication and admin role authorization.
      </div>
    </div>
  );
}
