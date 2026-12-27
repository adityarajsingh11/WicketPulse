import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  RefreshCw,
  Shield,
  Trophy,
  Zap,
} from 'lucide-react';

import { Link } from 'react-router-dom';

import type { Match } from '@shared/types';

import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';

import { useAuth } from '../context/AuthContext';

import { isNormalizedApiError } from '../services/apiClient';
import { fetchMatches } from '../services/matchService';
import { formatMatchDateIST, formatMatchTimeIST } from '../utils/dateTime';

const statusBadgeStyles: Record<Match['status'], string> = {
  LIVE:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',

  UPCOMING:
    'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400',

  INNINGS_BREAK:
    'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',

  COMPLETED:
    'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function MatchStatusBadge({ status }: { status: Match['status'] }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${statusBadgeStyles[status]}`}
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

type MatchFilter = 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  active,
  onClick,
}: {
  label: string;
  value: number;
  icon: typeof Trophy;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
        active
          ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-slate-900 dark:ring-emerald-400/20'
          : 'border-slate-200 bg-white hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/40'
      }`}
    >
      <div className={`rounded-xl p-2.5 ${color}`}>
        <Icon className="h-5 w-5" />
      </div>

      <div>
        <p className="text-xl font-bold text-slate-900 dark:text-zinc-50">
          {value}
        </p>

        <p className="text-xs text-slate-500 dark:text-zinc-400">
          {label}
        </p>
      </div>
    </button>
  );
}

function isDemoMatch(match: Match): boolean {
  return match.id === 'demo';
}

function prioritizeDemoMatch(list: Match[]): Match[] {
  const seen = new Set<string>();
  const demoMatches: Match[] = [];
  const otherMatches: Match[] = [];

  for (const match of list) {
    if (seen.has(match.id)) continue;
    seen.add(match.id);
    if (isDemoMatch(match)) {
      demoMatches.push(match);
    } else {
      otherMatches.push(match);
    }
  }

  return [...demoMatches, ...otherMatches];
}

export function MatchesPage() {
  const { isAdmin } = useAuth();

  const [matches, setMatches] = useState<Match[]>([]);
  const [activeFilter, setActiveFilter] = useState<MatchFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadMatches = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage(null);

    try {
      const list = await fetchMatches();
      setMatches(prioritizeDemoMatch(list));
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to load matches right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  const liveCount = matches.filter(
    (match) => match.status === 'LIVE' || match.status === 'INNINGS_BREAK'
  ).length;

  const upcomingCount = matches.filter(
    (match) => match.status === 'UPCOMING'
  ).length;

  const completedCount = matches.filter(
    (match) => match.status === 'COMPLETED'
  ).length;

  const filteredMatches = matches.filter((match) => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'LIVE') {
      return match.status === 'LIVE' || match.status === 'INNINGS_BREAK';
    }
    return match.status === activeFilter;
  });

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
              Cricket Match Centre
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            Matches
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Explore fixtures, follow live action and experience every cricket moment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMatches(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-300 dark:hover:text-emerald-400"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>

          {isAdmin && (
            <Link
              to="/admin/matches"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400"
            >
              <Shield className="h-4 w-4" />
              Manage Matches
            </Link>
          )}
        </div>
      </motion.div>

      {/* MATCH STATISTICS */}
      {!loading && !errorMessage && matches.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard
            label="Total Matches"
            value={matches.length}
            icon={Trophy}
            color="bg-violet-500/10 text-violet-600 dark:text-violet-400"
            active={activeFilter === 'ALL'}
            onClick={() => setActiveFilter('ALL')}
          />

          <StatCard
            label="Live Now"
            value={liveCount}
            icon={Activity}
            color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            active={activeFilter === 'LIVE'}
            onClick={() => setActiveFilter('LIVE')}
          />

          <StatCard
            label="Upcoming"
            value={upcomingCount}
            icon={CalendarDays}
            color="bg-blue-500/10 text-blue-600 dark:text-blue-400"
            active={activeFilter === 'UPCOMING'}
            onClick={() => setActiveFilter('UPCOMING')}
          />

          <StatCard
            label="Completed"
            value={completedCount}
            icon={CheckCircle2}
            color="bg-slate-500/10 text-slate-600 dark:text-slate-300"
            active={activeFilter === 'COMPLETED'}
            onClick={() => setActiveFilter('COMPLETED')}
          />
        </motion.section>
      )}

      {/* MATCH LIST */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <LoadingState label="Loading matches..." />
        </div>
      ) : errorMessage ? (
        <ErrorState
          title="Could not load matches"
          message={errorMessage}
          onRetry={() => void loadMatches()}
        />
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            title="No matches created yet"
            description={
              isAdmin
                ? 'Use Manage Matches to create the first fixture (for example, match ID "demo").'
                : 'Administrators have not published any matches yet. Check back soon.'
            }
          />
        </div>
      ) : (
        <section>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-zinc-50">
                All Fixtures
              </h2>

              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Browse available cricket matches.
              </p>
            </div>

            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-zinc-300">
              {filteredMatches.length} Matches
            </span>
          </div>

          {filteredMatches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
              <EmptyState
                title={`No ${activeFilter.toLowerCase()} matches`}
                description="Select another summary card to view other fixtures."
              />
            </div>
          ) : (
          <div className="grid gap-5 md:grid-cols-2">
            <AnimatePresence>
              {filteredMatches.map((match, index) => {
                const isDemo = isDemoMatch(match);
                return (
                <motion.article
                  key={match.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(index * 0.05, 0.35),
                  }}
                  whileHover={{ y: -4 }}
                  className={
                    isDemo
                      ? 'group flex flex-col overflow-hidden rounded-2xl border border-emerald-300 bg-emerald-50/70 shadow-sm shadow-emerald-500/10 transition-colors hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/15 dark:border-emerald-500/45 dark:bg-emerald-950/25 dark:shadow-md dark:shadow-emerald-500/10 dark:hover:border-emerald-400/60'
                      : 'group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-500/5 dark:border-slate-800 dark:bg-slate-900'
                  }
                >
                  {/* CARD HEADER */}
                  <div
                    className={`flex items-start justify-between gap-3 border-b p-5 ${
                      isDemo
                        ? 'border-emerald-200/80 dark:border-emerald-500/20'
                        : 'border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      {isDemo && (
                        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                          <Zap className="h-3 w-3 shrink-0" />
                          WICKETPULSE DEMO · LIVE SIMULATOR
                        </div>
                      )}
                      <h3 className="truncate font-display text-lg font-bold text-slate-900 dark:text-zinc-50">
                        {match.title}
                      </h3>

                      <p className="mt-1 font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                        MATCH ID: {match.id}
                        {' · '}
                        {match.sourceType === 'REAL_API'
                          ? 'LIVE API'
                          : match.sourceType === 'API_UNAVAILABLE'
                            ? 'API UNAVAILABLE'
                            : 'SIMULATOR'}
                      </p>
                    </div>

                    <MatchStatusBadge status={match.status} />
                  </div>

                  {/* TEAMS */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/50">
                      <div className="min-w-0 flex-1 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {match.teams[0].code.slice(0, 3)}
                        </div>

                        <p className="mt-2 truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                          {match.teams[0].name}
                        </p>

                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                          {match.teams[0].code}
                        </p>
                      </div>

                      <div className="shrink-0 text-center">
                        <span className="inline-flex rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-black text-emerald-600 dark:text-emerald-400">
                          VS
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-sm font-black text-blue-600 dark:text-blue-400">
                          {match.teams[1].code.slice(0, 3)}
                        </div>

                        <p className="mt-2 truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                          {match.teams[1].name}
                        </p>

                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                          {match.teams[1].code}
                        </p>
                      </div>
                    </div>

                    {/* MATCH DETAILS */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 text-xs text-slate-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 text-emerald-500" />
                        {match.format}
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5 text-emerald-500" />
                        {match.format === 'TEST' || match.oversLimit === null
                          ? 'Unlimited overs'
                          : `${match.oversLimit} overs / innings`}
                      </span>

                      {match.venue && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {match.venue}
                        </span>
                      )}

                      {formatMatchDateIST(match.startTime) && (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                          {formatMatchDateIST(match.startTime)}
                        </span>
                      )}

                      {formatMatchTimeIST(match.startTime) && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                          {formatMatchTimeIST(match.startTime)}
                        </span>
                      )}
                    </div>

                    {/* RESULT */}
                    {match.resultText && (
                      <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />

                          <p className="text-xs font-semibold leading-relaxed text-emerald-700 dark:text-emerald-400">
                            {match.resultText}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* CARD FOOTER */}
                  <div
                    className={`mt-auto flex items-center justify-between gap-3 border-t p-4 ${
                      isDemo
                        ? 'border-emerald-200/80 bg-emerald-100/40 dark:border-emerald-500/20 dark:bg-emerald-950/35'
                        : 'border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/30'
                    }`}
                  >
                    {match.status === 'LIVE' ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <Zap className="h-3.5 w-3.5" />
                        Live match
                      </span>
                    ) : match.status === 'UPCOMING' ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        <CalendarDays className="h-3.5 w-3.5" />
                        Upcoming fixture
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-500">
                        {match.status === 'COMPLETED'
                          ? 'Match completed'
                          : 'Innings break'}
                      </span>
                    )}

                    <Link
                      to={`/matches/${encodeURIComponent(match.id)}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-all hover:bg-emerald-400"
                    >
                      Match Centre
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
          )}
        </section>
      )}

      {/* FOOTNOTE */}
      {!loading && !errorMessage && matches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 dark:text-zinc-500">
          <Activity className="h-4 w-4 text-emerald-500" />
          <span>Match information is provided by the WicketPulse match service.</span>
          {matches.some((m) => m.attribution?.url) && (
            <a
              href="https://sportscore.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-emerald-500"
            >
              Powered by SportScore
            </a>
          )}
        </div>
      )}
    </div>
  );
}
