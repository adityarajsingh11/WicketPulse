import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, Shield, Trophy } from 'lucide-react';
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
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`rounded-full border px-2.5 py-0.5 font-semibold ${
              data.isDemo
                ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                : 'border-pulse-500/40 bg-pulse-500/10 text-pulse-lime'
            }`}
          >
            {data.isDemo ? 'Demo Match' : 'Real Match'}
          </span>
          {data.locked ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 font-medium text-red-300">
              <Lock className="h-3 w-3" />
              Locked
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-pulse-500/30 bg-pulse-500/10 px-2.5 py-0.5 font-medium text-pulse-400">
              <Clock className="h-3 w-3" />
              Open
            </span>
          )}
          {data.predictionDeadline && (
            <span className="text-zinc-400">
              Deadline: {new Date(data.predictionDeadline).toLocaleString()}
            </span>
          )}
        </div>
        <div className="text-[11px] text-zinc-400">
          Win: {data.scoringRules.matchWinnerPoints} pts · Toss: {data.scoringRules.tossWinnerPoints}{' '}
          pts · Score: {data.scoringRules.scoreExactPoints}/{data.scoringRules.scoreWithin5Points}/
          {data.scoringRules.scoreWithin15Points} pts
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-xl border border-pitch-700 bg-pitch-900/70 px-4 py-3 text-xs text-zinc-300">
          <Link to="/login" className="font-semibold text-pulse-400 hover:underline">
            Sign in
          </Link>{' '}
          as a fan to submit or edit predictions for this match.
        </div>
      ) : isAdmin ? (
        <div className="flex items-center gap-2 rounded-xl border border-pulse-500/30 bg-pulse-500/10 px-4 py-3 text-xs text-pulse-lime">
          <Shield className="h-4 w-4 shrink-0" />
          <span>
            Admin view: you can inspect community prediction statistics and settle verified results.
            Prediction submission is restricted to fans.
          </span>
        </div>
      ) : null}

      {errorMessage && <ErrorState title="Prediction error" message={errorMessage} />}
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-pulse-500/30 bg-pulse-500/10 px-4 py-3 text-xs text-pulse-lime">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {/* Match Winner */}
        <article className="surface-card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-100">Match Winner</h3>
            <Trophy className="h-4 w-4 text-pulse-400" />
          </div>
          <p className="text-xs text-zinc-400">+{data.scoringRules.matchWinnerPoints} points</p>
          <div className="grid grid-cols-2 gap-2">
            {[teamA, teamB].map((team) => {
              const pick = getUserPick('MATCH_WINNER');
              const selected = pick?.value === team.code;
              return (
                <button
                  key={team.code}
                  type="button"
                  disabled={!canPredict || submittingType !== null}
                  onClick={() => void handleSubmit('MATCH_WINNER', team.code)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? 'border-pulse-400 bg-pulse-500/20 text-pulse-lime'
                      : 'border-pitch-700 bg-pitch-950 text-zinc-200 hover:border-pulse-400/50'
                  }`}
                >
                  {team.code} ({getSummary('MATCH_WINNER').countsByValue[team.code] ?? 0})
                </button>
              );
            })}
          </div>
          {getUserPick('MATCH_WINNER') && (
            <div className="mt-auto flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Your pick:{' '}
                <strong className="text-zinc-100">{getUserPick('MATCH_WINNER')?.value}</strong>
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 font-medium ${STATUS_BADGE[getUserPick('MATCH_WINNER')!.status]}`}
              >
                {getUserPick('MATCH_WINNER')?.status}
                {getUserPick('MATCH_WINNER')!.pointsAwarded > 0
                  ? ` +${getUserPick('MATCH_WINNER')!.pointsAwarded}`
                  : ''}
              </span>
            </div>
          )}
        </article>

        {/* Toss Winner */}
        <article className="surface-card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-100">Toss Winner</h3>
            <span className="text-xs font-semibold text-pulse-400">
              +{data.scoringRules.tossWinnerPoints}
            </span>
          </div>
          <p className="text-xs text-zinc-400">Predict who wins the coin toss</p>
          <div className="grid grid-cols-2 gap-2">
            {[teamA, teamB].map((team) => {
              const pick = getUserPick('TOSS_WINNER');
              const selected = pick?.value === team.code;
              return (
                <button
                  key={team.code}
                  type="button"
                  disabled={!canPredict || submittingType !== null}
                  onClick={() => void handleSubmit('TOSS_WINNER', team.code)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? 'border-pulse-400 bg-pulse-500/20 text-pulse-lime'
                      : 'border-pitch-700 bg-pitch-950 text-zinc-200 hover:border-pulse-400/50'
                  }`}
                >
                  {team.code} ({getSummary('TOSS_WINNER').countsByValue[team.code] ?? 0})
                </button>
              );
            })}
          </div>
          {getUserPick('TOSS_WINNER') && (
            <div className="mt-auto flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Your pick:{' '}
                <strong className="text-zinc-100">{getUserPick('TOSS_WINNER')?.value}</strong>
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 font-medium ${STATUS_BADGE[getUserPick('TOSS_WINNER')!.status]}`}
              >
                {getUserPick('TOSS_WINNER')?.status}
                {getUserPick('TOSS_WINNER')!.pointsAwarded > 0
                  ? ` +${getUserPick('TOSS_WINNER')!.pointsAwarded}`
                  : ''}
              </span>
            </div>
          )}
        </article>

        {/* First Innings Score */}
        <article className="surface-card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-100">1st Innings Score</h3>
            <span className="text-xs font-semibold text-pulse-400">
              up to +{data.scoringRules.scoreExactPoints}
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            Exact / ±5 / ±15 runs earn points · {getSummary('FIRST_INNINGS_SCORE').totalCount} total
            pick(s)
          </p>
          <form onSubmit={handleScoreForm} className="flex gap-2">
            <input
              type="number"
              min={0}
              max={600}
              value={scoreInput}
              onChange={(e) => setScoreInput(e.target.value)}
              placeholder={data.isDemo ? 'e.g. 52' : 'e.g. 175'}
              disabled={!canPredict || submittingType !== null}
              className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canPredict || submittingType !== null}
              className="shrink-0 rounded-xl bg-pulse-500 px-3 py-2 text-xs font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
            >
              Save
            </button>
          </form>
          {getUserPick('FIRST_INNINGS_SCORE') && (
            <div className="mt-auto flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Your pick:{' '}
                <strong className="text-zinc-100">
                  {getUserPick('FIRST_INNINGS_SCORE')?.value}
                </strong>
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 font-medium ${STATUS_BADGE[getUserPick('FIRST_INNINGS_SCORE')!.status]}`}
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

      {/* Admin-only Verified Settlement Panel */}
      {isAdmin && (
        <form onSubmit={(e) => void handleSettle(e)} className="surface-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-pulse-lime">
            <Shield className="h-4 w-4" />
            Admin: Settle Match Predictions
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={settleOutcome}
              onChange={(e) => setSettleOutcome(e.target.value as MatchOutcomeType)}
              className="rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 focus:border-pulse-400 focus:outline-none"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="TIE">TIE</option>
              <option value="ABANDONED">ABANDONED</option>
              <option value="NO_RESULT">NO_RESULT</option>
            </select>
            <select
              value={settleWinner}
              disabled={settleOutcome !== 'NORMAL'}
              onChange={(e) => setSettleWinner(e.target.value)}
              className="rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 focus:border-pulse-400 focus:outline-none disabled:opacity-50"
            >
              <option value={teamA.code}>Winner: {teamA.code}</option>
              <option value={teamB.code}>Winner: {teamB.code}</option>
            </select>
            <select
              value={settleTossWinner}
              disabled={settleOutcome === 'ABANDONED' || settleOutcome === 'NO_RESULT'}
              onChange={(e) => setSettleTossWinner(e.target.value)}
              className="rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 focus:border-pulse-400 focus:outline-none disabled:opacity-50"
            >
              <option value={teamA.code}>Toss: {teamA.code}</option>
              <option value={teamB.code}>Toss: {teamB.code}</option>
            </select>
            <input
              type="number"
              min={0}
              max={600}
              value={settleScore}
              onChange={(e) => setSettleScore(e.target.value)}
              placeholder="1st inn score (opt)"
              className="rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
            />
            <select
              value={settleSource}
              onChange={(e) => setSettleSource(e.target.value as 'official' | 'simulator')}
              className="rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-xs text-zinc-100 focus:border-pulse-400 focus:outline-none"
            >
              <option value="official">Source: official</option>
              <option value="simulator">Source: simulator</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={settling}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pulse-500 px-4 py-2 text-xs font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
          >
            {settling ? 'Settling...' : 'Settle Verified Result'}
          </button>
        </form>
      )}
    </div>
  );
}
