import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Shield,
  Trophy,
  Target,
  Coins,
  Activity,
  Sparkles,
  Save,
  Loader2,
  CalendarDays,
  Users,
  Award
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type {
  Match,
  MatchOutcomeType,
  MatchPredictionsResponse,
  PredictionType
} from '@shared/types';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { useAuth } from '../context/AuthContext';
import { isNormalizedApiError } from '../services/apiClient';
import {
  fetchMatchPredictions,
  settleMatchPredictions,
  submitMatchPrediction
} from '../services/communityService';

export interface MatchPredictionsPanelProps {
  match: Match;
  refreshSignal: number;
}

const STATUS_BADGE: Record<string, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  WON: 'border-pulse-500/40 bg-pulse-500/15 text-pulse-lime',
  LOST: 'border-red-500/30 bg-red-500/10 text-red-300',
  VOID: 'border-zinc-600 bg-zinc-800/70 text-zinc-300'
};

const CARD_CLASS =
  'group relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-pitch-700/80 bg-gradient-to-br from-pitch-900 via-pitch-950 to-pitch-950 p-5 shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-1 hover:border-pulse-500/40 hover:shadow-xl hover:shadow-pulse-500/5 sm:p-6';

const INPUT_CLASS =
  'w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-3 text-sm text-zinc-100 outline-none transition-all placeholder:text-zinc-600 focus:border-pulse-400 focus:ring-2 focus:ring-pulse-500/10 disabled:cursor-not-allowed disabled:opacity-50';

export function MatchPredictionsPanel({ match, refreshSignal }: MatchPredictionsPanelProps) {
  const { isAuthenticated, isAdmin } = useAuth();
  const [data, setData] = useState<MatchPredictionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submittingType, setSubmittingType] = useState<PredictionType | null>(null);
  const [scoreInput, setScoreInput] = useState('');

  // Admin-only settlement form state
  const [settleOutcome, setSettleOutcome] = useState<MatchOutcomeType>('NORMAL');
  const [settleWinner, setSettleWinner] = useState<string>(match.teams[0].code);
  const [settleTossWinner, setSettleTossWinner] = useState<string>(match.teams[0].code);
  const [settleScore, setSettleScore] = useState('');
  const [settleSource, setSettleSource] = useState<'official' | 'simulator'>(
    match.isDemo || match.id === 'demo' ? 'simulator' : 'official'
  );
  const [settling, setSettling] = useState(false);

  const load = useCallback(async () => {
    setErrorMessage(null);
    try {
      const response = await fetchMatchPredictions(match.id);
      setData(response);
      const existingScore = response.userPredictions.find((p) => p.type === 'FIRST_INNINGS_SCORE');
      if (existingScore) {
        setScoreInput(existingScore.value);
      }
    } catch (err: unknown) {
      setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to load predictions.');
    } finally {
      setLoading(false);
    }
  }, [match.id]);

  useEffect(() => {
    void load();
  }, [load, refreshSignal]);

  async function handleSubmit(type: PredictionType, value: string | number): Promise<void> {
    setErrorMessage(null);
    setFeedback(null);
    setSubmittingType(type);
    try {
      const res = await submitMatchPrediction(match.id, { type, value });
      setFeedback(
        res.updated
          ? `Updated ${type.replaceAll('_', ' ').toLowerCase()} prediction to "${res.prediction.value}".`
          : `Saved ${type.replaceAll('_', ' ').toLowerCase()} prediction: "${res.prediction.value}".`
      );
      await load();
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Failed to submit prediction.'
      );
    } finally {
      setSubmittingType(null);
    }
  }

  function handleScoreForm(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const numeric = Number(scoreInput);
    if (!Number.isInteger(numeric) || numeric < 0 || numeric > 600) {
      setErrorMessage('Enter an integer score between 0 and 600.');
      return;
    }
    void handleSubmit('FIRST_INNINGS_SCORE', numeric);
  }

  async function handleSettle(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);
    setFeedback(null);
    setSettling(true);
    try {
      const parsedScore = settleScore.trim() === '' ? undefined : Number(settleScore);
      if (parsedScore !== undefined && (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 600)) {
        setErrorMessage('First innings score must be an integer between 0 and 600.');
        setSettling(false);
        return;
      }

      const result = await settleMatchPredictions(match.id, {
        outcome: settleOutcome,
        verified: true,
        source: settleSource,
        ...(settleOutcome === 'NORMAL' ? { winnerCode: settleWinner } : {}),
        ...(settleOutcome === 'NORMAL' || settleOutcome === 'TIE'
          ? { tossWinnerCode: settleTossWinner }
          : {}),
        ...(parsedScore !== undefined ? { firstInningsScore: parsedScore } : {})
      });
      setFeedback(
        `Settled ${result.settledCount} prediction(s): ${result.wonCount} won, ${result.lostCount} lost, ${result.voidCount} void (${result.totalPointsAwarded} pts awarded).`
      );
      await load();
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to settle predictions.'
      );
    } finally {
      setSettling(false);
    }
  }

  if (loading) {
    return <LoadingState label="Loading match predictions..." />;
  }

  if (!data) {
    return (
      <ErrorState
        title="Predictions unavailable"
        message={errorMessage ?? 'Unable to load predictions.'}
        onRetry={() => void load()}
      />
    );
  }

  const getUserPick = (type: PredictionType) =>
    data.userPredictions.find((p) => p.type === type) ?? null;

  const getSummary = (type: PredictionType) =>
    data.summaries.find((s) => s.type === type) ?? { type, totalCount: 0, countsByValue: {} };

  const canPredict = isAuthenticated && !isAdmin && !data.locked;
  const teamA = match.teams[0];
  const teamB = match.teams[1];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <section className="relative overflow-hidden rounded-2xl border border-pitch-700/80 bg-gradient-to-br from-pitch-900 via-pitch-950 to-pitch-950 p-5 shadow-xl shadow-black/10 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-pulse-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-emerald-500/5 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-pulse-500/30 bg-pulse-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-pulse-lime">
                <Activity className="h-3 w-3" />
                Fan Predictions
              </span>

              <span
                className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${data.isDemo
                  ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                  : 'border-pulse-500/30 bg-pulse-500/10 text-pulse-lime'
                  }`}
              >
                {data.isDemo ? 'Demo Match' : 'Real Match'}
              </span>

              {data.locked ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-300">
                  <Lock className="h-3 w-3" />
                  Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <Clock className="h-3 w-3" />
                  Open
                </span>
              )}
            </div>

            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              Make Your Match Prediction
            </h2>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Predict the outcome, earn points and compete with fellow cricket fans.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-pitch-700 bg-pitch-950/70 px-4 py-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pulse-500/10 text-pulse-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Match prediction
              </p>
              <p className="text-sm font-bold text-zinc-100">
                {data.scoringRules.matchWinnerPoints} points to win
              </p>
            </div>
          </div>
        </div>

        <div className="relative mt-5 grid gap-3 border-t border-pitch-700/80 pt-4 sm:grid-cols-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <CalendarDays className="h-4 w-4 text-pulse-400" />
            <span>
              {data.predictionDeadline
                ? `Deadline: ${new Date(data.predictionDeadline).toLocaleString()}`
                : 'Prediction deadline not set'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Trophy className="h-4 w-4 text-pulse-400" />
            <span>Winner: {data.scoringRules.matchWinnerPoints} pts</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Target className="h-4 w-4 text-pulse-400" />
            <span>
              Toss: {data.scoringRules.tossWinnerPoints} pts · Score: {data.scoringRules.scoreExactPoints}/
              {data.scoringRules.scoreWithin5Points}/{data.scoringRules.scoreWithin15Points} pts
            </span>
          </div>
        </div>
      </section>

      {/* AUTH / ADMIN NOTICE */}
      {!isAuthenticated ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-pitch-700 bg-pitch-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pulse-500/10 text-pulse-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-100">Join the prediction challenge</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Sign in as a fan to submit or edit your predictions.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-xl bg-pulse-500 px-5 py-2.5 text-xs font-bold text-pitch-950 transition hover:bg-pulse-400"
          >
            Sign in
          </Link>
        </div>
      ) : isAdmin ? (
        <div className="flex items-start gap-3 rounded-2xl border border-pulse-500/25 bg-pulse-500/5 p-4">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-pulse-400" />
          <div>
            <p className="text-sm font-semibold text-pulse-lime">Administrator view</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              You can inspect community prediction statistics and settle verified results.
              Prediction submission is restricted to fans.
            </p>
          </div>
        </div>
      ) : null}

      {/* FEEDBACK */}
      {errorMessage && <ErrorState title="Prediction error" message={errorMessage} />}

      {feedback && (
        <div className="flex items-start gap-3 rounded-xl border border-pulse-500/30 bg-pulse-500/10 px-4 py-3 text-xs text-pulse-lime">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* PREDICTION CARDS */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* MATCH WINNER */}
        <article className={CARD_CLASS}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-pulse-500/5 blur-2xl transition group-hover:bg-pulse-500/10" />

          <div className="relative flex items-start justify-between">
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-pulse-500/20 bg-pulse-500/10 text-pulse-400">
                <Trophy className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-white">Match Winner</h3>
              <p className="mt-1 text-xs text-zinc-500">Who will win this match?</p>
            </div>
            <span className="rounded-lg border border-pulse-500/20 bg-pulse-500/10 px-2.5 py-1.5 text-xs font-bold text-pulse-lime">
              +{data.scoringRules.matchWinnerPoints} pts
            </span>
          </div>

          <div className="relative grid grid-cols-2 gap-2">
            {[teamA, teamB].map((team) => {
              const pick = getUserPick('MATCH_WINNER');
              const selected = pick?.value === team.code;
              return (
                <button
                  key={team.code}
                  type="button"
                  disabled={!canPredict || submittingType !== null}
                  onClick={() => void handleSubmit('MATCH_WINNER', team.code)}
                  className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${selected
                    ? 'border-pulse-400 bg-pulse-500/15 text-pulse-lime shadow-lg shadow-pulse-500/10'
                    : 'border-pitch-700 bg-pitch-950/80 text-zinc-300 hover:border-pulse-500/50 hover:bg-pitch-900'
                    }`}
                >
                  {selected && (
                    <CheckCircle2 className="absolute right-2 top-2 h-4 w-4 text-pulse-400" />
                  )}
                  <span className={`text-lg font-black ${selected ? 'text-pulse-lime' : 'text-white'}`}>
                    {team.code}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {getSummary('MATCH_WINNER').countsByValue[team.code] ?? 0} picks
                  </span>
                  {selected && (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-pulse-400">
                      Your pick
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {getUserPick('MATCH_WINNER') && (
            <div className="relative mt-auto flex items-center justify-between gap-2 border-t border-pitch-700/70 pt-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Your selection</p>
                <p className="mt-1 text-sm font-bold text-zinc-100">
                  {getUserPick('MATCH_WINNER')?.value}
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_BADGE[getUserPick('MATCH_WINNER')!.status]}`}
              >
                {getUserPick('MATCH_WINNER')?.status}
                {getUserPick('MATCH_WINNER')!.pointsAwarded > 0
                  ? ` +${getUserPick('MATCH_WINNER')!.pointsAwarded}`
                  : ''}
              </span>
            </div>
          )}
        </article>

        {/* TOSS WINNER */}
        <article className={CARD_CLASS}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-500/5 blur-2xl transition group-hover:bg-amber-500/10" />

          <div className="relative flex items-start justify-between">
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
                <Coins className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-white">Toss Winner</h3>
              <p className="mt-1 text-xs text-zinc-500">Predict the toss winner</p>
            </div>
            <span className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-300">
              +{data.scoringRules.tossWinnerPoints} pts
            </span>
          </div>

          <div className="relative grid grid-cols-2 gap-2">
            {[teamA, teamB].map((team) => {
              const pick = getUserPick('TOSS_WINNER');
              const selected = pick?.value === team.code;
              return (
                <button
                  key={team.code}
                  type="button"
                  disabled={!canPredict || submittingType !== null}
                  onClick={() => void handleSubmit('TOSS_WINNER', team.code)}
                  className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${selected
                    ? 'border-amber-400 bg-amber-500/10 text-amber-300 shadow-lg shadow-amber-500/5'
                    : 'border-pitch-700 bg-pitch-950/80 text-zinc-300 hover:border-amber-500/50 hover:bg-pitch-900'
                    }`}
                >
                  {selected && (
                    <CheckCircle2 className="absolute right-2 top-2 h-4 w-4 text-amber-400" />
                  )}
                  <span className={`text-lg font-black ${selected ? 'text-amber-300' : 'text-white'}`}>
                    {team.code}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {getSummary('TOSS_WINNER').countsByValue[team.code] ?? 0} picks
                  </span>
                  {selected && (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400">
                      Your pick
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {getUserPick('TOSS_WINNER') && (
            <div className="relative mt-auto flex items-center justify-between gap-2 border-t border-pitch-700/70 pt-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Your selection</p>
                <p className="mt-1 text-sm font-bold text-zinc-100">
                  {getUserPick('TOSS_WINNER')?.value}
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_BADGE[getUserPick('TOSS_WINNER')!.status]}`}
              >
                {getUserPick('TOSS_WINNER')?.status}
                {getUserPick('TOSS_WINNER')!.pointsAwarded > 0
                  ? ` +${getUserPick('TOSS_WINNER')!.pointsAwarded}`
                  : ''}
              </span>
            </div>
          )}
        </article>

        {/* FIRST INNINGS SCORE */}
        <article className={CARD_CLASS}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-500/5 blur-2xl transition group-hover:bg-sky-500/10" />

          <div className="relative flex items-start justify-between">
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                <Target className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-white">1st Innings Score</h3>
              <p className="mt-1 text-xs text-zinc-500">Predict the total runs</p>
            </div>
            <span className="rounded-lg border border-sky-500/20 bg-sky-500/10 px-2.5 py-1.5 text-xs font-bold text-sky-300">
              Up to +{data.scoringRules.scoreExactPoints} pts
            </span>
          </div>

          <div className="relative rounded-xl border border-pitch-700/70 bg-pitch-950/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="prediction-score" className="text-xs font-semibold text-zinc-300">
                Your score prediction
              </label>
              <span className="text-[10px] text-zinc-500">
                {getSummary('FIRST_INNINGS_SCORE').totalCount} total picks
              </span>
            </div>

            <form onSubmit={handleScoreForm} className="space-y-3">
              <div className="relative">
                <input
                  id="prediction-score"
                  type="number"
                  min={0}
                  max={600}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  placeholder={data.isDemo ? 'e.g. 52' : 'e.g. 175'}
                  disabled={!canPredict || submittingType !== null}
                  className={`${INPUT_CLASS} pr-16 text-lg font-bold tracking-wide`}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                  RUNS
                </span>
              </div>

              <button
                type="submit"
                disabled={!canPredict || submittingType !== null}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pulse-500 px-4 py-3 text-xs font-bold text-pitch-950 shadow-lg shadow-pulse-500/10 transition-all hover:bg-pulse-400 hover:shadow-pulse-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submittingType === 'FIRST_INNINGS_SCORE' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving prediction...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Score Prediction
                  </>
                )}
              </button>
            </form>
          </div>

          <p className="relative text-[10px] leading-relaxed text-zinc-500">
            Exact score, within ±5 and within ±15 runs earn different points.
          </p>

          {getUserPick('FIRST_INNINGS_SCORE') && (
            <div className="relative mt-auto flex items-center justify-between gap-2 border-t border-pitch-700/70 pt-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Your prediction</p>
                <p className="mt-1 text-sm font-bold text-zinc-100">
                  {getUserPick('FIRST_INNINGS_SCORE')?.value} runs
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_BADGE[getUserPick('FIRST_INNINGS_SCORE')!.status]}`}
              >
                {getUserPick('FIRST_INNINGS_SCORE')?.status}
                {getUserPick('FIRST_INNINGS_SCORE')!.pointsAwarded > 0
                  ? ` +${getUserPick('FIRST_INNINGS_SCORE')!.pointsAwarded}`
                  : ''}
              </span>
            </div>
          )}
        </article>
      </div>

      {/* ADMIN-ONLY VERIFIED SETTLEMENT PANEL */}
      {isAdmin && (
        <form
          onSubmit={(e) => void handleSettle(e)}
          className="relative overflow-hidden rounded-2xl border border-pulse-500/25 bg-gradient-to-br from-pitch-900 via-pitch-950 to-pitch-950 p-5 shadow-xl shadow-black/10 sm:p-6"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-pulse-500/5 blur-3xl" />

          <div className="relative mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-pulse-500/20 bg-pulse-500/10 text-pulse-400">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Admin Settlement</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Verify the match result and settle community predictions.
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-pulse-500/25 bg-pulse-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-pulse-lime">
              <Shield className="h-3 w-3" />
              Admin only
            </span>
          </div>

          <div className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Match outcome
              </label>
              <select
                value={settleOutcome}
                onChange={(e) => setSettleOutcome(e.target.value as MatchOutcomeType)}
                className={INPUT_CLASS}
              >
                <option value="NORMAL">Normal result</option>
                <option value="TIE">Tie</option>
                <option value="ABANDONED">Abandoned</option>
                <option value="NO_RESULT">No result</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Match winner
              </label>
              <select
                value={settleWinner}
                disabled={settleOutcome !== 'NORMAL'}
                onChange={(e) => setSettleWinner(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value={teamA.code}>Winner: {teamA.code}</option>
                <option value={teamB.code}>Winner: {teamB.code}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Toss winner
              </label>
              <select
                value={settleTossWinner}
                disabled={settleOutcome === 'ABANDONED' || settleOutcome === 'NO_RESULT'}
                onChange={(e) => setSettleTossWinner(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value={teamA.code}>Toss: {teamA.code}</option>
                <option value={teamB.code}>Toss: {teamB.code}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                First innings score (optional)
              </label>
              <input
                type="number"
                min={0}
                max={600}
                value={settleScore}
                onChange={(e) => setSettleScore(e.target.value)}
                placeholder="Enter total runs"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Result source
              </label>
              <select
                value={settleSource}
                onChange={(e) => setSettleSource(e.target.value as 'official' | 'simulator')}
                className={INPUT_CLASS}
              >
                <option value="official">Official</option>
                <option value="simulator">Simulator</option>
              </select>
            </div>
          </div>

          <div className="relative mt-5 flex flex-col justify-between gap-3 border-t border-pitch-700/70 pt-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Settlement is a verified administrative action.</span>
            </div>
            <button
              type="submit"
              disabled={settling}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-pulse-500 px-5 py-3 text-xs font-bold text-pitch-950 shadow-lg shadow-pulse-500/10 transition-all hover:bg-pulse-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {settling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Settling predictions...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Settle Verified Result
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
