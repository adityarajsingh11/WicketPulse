import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Pause,
  Play,
  RefreshCw,
  Shield,
  StepForward,
  Trophy,
  Wifi,
  WifiOff
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type {
  BallEvent,
  ChatMessage,
  InningsAiSummary,
  InningsSummary,
  Match,
  WsCommentaryMessage,
  WsConnectionStatus
} from '@shared/types';
import { AskMatchPanel } from '../components/AskMatchPanel';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InningsSummaryPanel } from '../components/InningsSummaryPanel';
import { LoadingState } from '../components/LoadingState';
import { MatchChatPanel } from '../components/MatchChatPanel';
import { MatchPredictionsPanel } from '../components/MatchPredictionsPanel';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useMatchWebSocket } from '../hooks/useMatchWebSocket';
import { fetchInningsSummaries } from '../services/aiService';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchMatchBalls, fetchMatchById, simulateMatch } from '../services/matchService';

const WS_STATUS_STYLES: Record<WsConnectionStatus, { label: string; className: string }> = {
  connected: {
    label: 'Connected',
    className: 'border-pulse-500/40 bg-pulse-500/15 text-pulse-lime'
  },
  connecting: {
    label: 'Connecting',
    className: 'border-sky-500/40 bg-sky-500/15 text-sky-300'
  },
  reconnecting: {
    label: 'Reconnecting',
    className: 'border-amber-500/40 bg-amber-500/15 text-amber-300'
  },
  disconnected: {
    label: 'Disconnected',
    className: 'border-red-500/40 bg-red-500/15 text-red-300'
  }
};

function formatBallBadge(ball: BallEvent): { label: string; className: string } {
  if (ball.wicket) {
    return { label: 'W', className: 'border-red-500/50 bg-red-500/20 text-red-200' };
  }
  if (ball.extraType === 'WIDE') {
    return { label: `${ball.runsExtra}Wd`, className: 'border-amber-500/40 bg-amber-500/15 text-amber-200' };
  }
  if (ball.extraType === 'NO_BALL') {
    return {
      label: ball.runsBat > 0 ? `${ball.runsBat}+NB` : 'NB',
      className: 'border-amber-500/40 bg-amber-500/15 text-amber-200'
    };
  }
  if (ball.extraType === 'BYE') {
    return { label: `${ball.runsExtra}B`, className: 'border-zinc-600 bg-zinc-800 text-zinc-200' };
  }
  if (ball.extraType === 'LEG_BYE') {
    return { label: `${ball.runsExtra}LB`, className: 'border-zinc-600 bg-zinc-800 text-zinc-200' };
  }
  if (ball.runsBat === 6) {
    return { label: '6', className: 'border-pulse-lime/60 bg-pulse-lime/20 text-pulse-lime' };
  }
  if (ball.runsBat === 4) {
    return { label: '4', className: 'border-pulse-400/50 bg-pulse-500/20 text-pulse-400' };
  }
  if (ball.runsBat === 0) {
    return { label: '•', className: 'border-pitch-700 bg-pitch-950 text-zinc-500' };
  }
  return { label: String(ball.runsBat), className: 'border-pitch-700 bg-pitch-850 text-zinc-100' };
}

function describeBall(ball: BallEvent): string {
  if (ball.wicket) {
    const fielder = ball.wicket.fielder ? ` (${ball.wicket.fielder})` : '';
    return `WICKET! ${ball.wicket.dismissedPlayer} — ${ball.wicket.kind.replace('_', ' ')}${fielder}`;
  }
  if (ball.extraType === 'WIDE') {
    return `Wide ball (+${ball.runsExtra})`;
  }
  if (ball.extraType === 'NO_BALL') {
    return ball.runsBat > 0 ? `No-ball + ${ball.runsBat} run(s) off the bat` : 'No-ball (+1)';
  }
  if (ball.extraType === 'LEG_BYE') {
    return `${ball.runsExtra} leg bye(s)`;
  }
  if (ball.extraType === 'BYE') {
    return `${ball.runsExtra} bye(s)`;
  }
  if (ball.runsBat === 6) return 'SIX! Maximum over the boundary';
  if (ball.runsBat === 4) return 'FOUR! Races away to the fence';
  if (ball.runsBat === 0) return 'Dot ball, no run';
  return `${ball.runsBat} run${ball.runsBat === 1 ? '' : 's'}`;
}

function ScorecardTable({ innings }: { innings: InningsSummary }) {
  const batting = innings.battingCard ?? [];
  const bowling = innings.bowlingCard ?? [];
  const fow = innings.fallOfWickets ?? [];
  const extras = innings.extras;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-pitch-700/70 pb-3">
        <h3 className="font-display text-base font-semibold text-zinc-100">
          Innings {innings.number}: {innings.battingCode}
        </h3>
        <p className="text-sm font-semibold text-pulse-lime">
          {innings.runs}/{innings.wickets}{' '}
          <span className="text-xs font-normal text-zinc-400">({innings.overs} ov)</span>
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="border-b border-pitch-700/70 text-zinc-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Batter</th>
              <th className="py-2 pr-3 font-medium">Dismissal</th>
              <th className="py-2 px-2 text-right font-medium">R</th>
              <th className="py-2 px-2 text-right font-medium">B</th>
              <th className="py-2 px-2 text-right font-medium">4s</th>
              <th className="py-2 px-2 text-right font-medium">6s</th>
              <th className="py-2 pl-2 text-right font-medium">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pitch-800/80">
            {batting.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-center text-zinc-500">
                  No batting figures recorded yet.
                </td>
              </tr>
            ) : (
              batting.map((b) => (
                <tr key={b.playerId} className="text-zinc-200">
                  <td className="py-2 pr-3 font-medium">
                    {b.name}
                    {b.isOnStrike ? <span className="ml-1 text-pulse-lime">*</span> : null}
                  </td>
                  <td className="py-2 pr-3 text-zinc-400">{b.dismissal}</td>
                  <td className="py-2 px-2 text-right font-semibold">{b.runs}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{b.balls}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{b.fours}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{b.sixes}</td>
                  <td className="py-2 pl-2 text-right text-zinc-400">{b.strikeRate.toFixed(1)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {extras && (
        <p className="text-xs text-zinc-400">
          Extras: <span className="font-semibold text-zinc-200">{extras.total}</span> (wd{' '}
          {extras.wides}, nb {extras.noBalls}, b {extras.byes}, lb {extras.legByes})
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-xs">
          <thead className="border-b border-pitch-700/70 text-zinc-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Bowler</th>
              <th className="py-2 px-2 text-right font-medium">O</th>
              <th className="py-2 px-2 text-right font-medium">R</th>
              <th className="py-2 px-2 text-right font-medium">W</th>
              <th className="py-2 px-2 text-right font-medium">Wd</th>
              <th className="py-2 px-2 text-right font-medium">NB</th>
              <th className="py-2 pl-2 text-right font-medium">Econ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pitch-800/80">
            {bowling.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-center text-zinc-500">
                  No bowling figures recorded yet.
                </td>
              </tr>
            ) : (
              bowling.map((bw) => (
                <tr key={bw.playerId} className="text-zinc-200">
                  <td className="py-2 pr-3 font-medium">{bw.name}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{bw.overs}</td>
                  <td className="py-2 px-2 text-right">{bw.runsConceded}</td>
                  <td className="py-2 px-2 text-right font-semibold text-pulse-400">{bw.wickets}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{bw.wides}</td>
                  <td className="py-2 px-2 text-right text-zinc-400">{bw.noBalls}</td>
                  <td className="py-2 pl-2 text-right text-zinc-400">{bw.economy.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {fow.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-400">Fall of Wickets</p>
          <div className="flex flex-wrap gap-2">
            {fow.map((entry) => (
              <span
                key={entry.seq}
                className="rounded-md border border-pitch-700 bg-pitch-950 px-2 py-1 text-[11px] text-zinc-300"
              >
                {entry.wicketNumber}-{entry.score} ({entry.batterName}, {entry.overs})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function MatchCentrePage() {
  const { id } = useParams<{ id: string }>();
  const matchId = id ?? 'demo';
  const { isAdmin } = useAuth();
  const { triggerWicketAlert } = useNotifications();

  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    'feed' | 'scorecard' | 'predictions' | 'chat' | 'ask' | 'summary'
  >('feed');
  const [liveChatMessages, setLiveChatMessages] = useState<ChatMessage[]>([]);
  const [summaries, setSummaries] = useState<InningsAiSummary[]>([]);
  const [summariesLoading, setSummariesLoading] = useState(false);
  const [predictionRefreshSignal, setPredictionRefreshSignal] = useState(0);
  const [simBusy, setSimBusy] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const lastSeqRef = useRef<number>(0);

  const mergeBalls = useCallback((incoming: BallEvent[], reset = false) => {
    if (!reset && incoming.length === 0) return;

    setBalls((prev) => {
      const bySeq = new Map<number, BallEvent>();
      if (!reset) {
        for (const item of prev) {
          bySeq.set(item.seq, item);
        }
      }
      for (const item of incoming) {
        bySeq.set(item.seq, item);
        if (item.seq > lastSeqRef.current) {
          lastSeqRef.current = item.seq;
        }
      }
      return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
    });
  }, []);

  const refreshMatchSnapshot = useCallback(async () => {
    try {
      const matchData = await fetchMatchById(matchId);
      setMatch(matchData);
    } catch {
      // Keep existing rendered snapshot during transient network hiccups
    }
  }, [matchId]);

  const syncMatch = useCallback(
    async (initial = false) => {
      try {
        const [matchData, newBalls] = await Promise.all([
          fetchMatchById(matchId),
          fetchMatchBalls(matchId, initial ? 0 : lastSeqRef.current)
        ]);

        setMatch(matchData);
        setErrorMessage(null);
        mergeBalls(newBalls, initial);
      } catch (err: unknown) {
        if (initial) {
          setErrorMessage(
            isNormalizedApiError(err) ? err.message : 'Unable to load match data.'
          );
        }
      } finally {
        if (initial) {
          setLoading(false);
        }
      }
    },
    [matchId, mergeBalls]
  );

  // Initial load via REST (no periodic polling timer)
  useEffect(() => {
    lastSeqRef.current = 0;
    setBalls([]);
    setLoading(true);
    void syncMatch(true);

    setSummariesLoading(true);
    fetchInningsSummaries(matchId)
      .then((list) => setSummaries(list))
      .catch(() => setSummaries([]))
      .finally(() => setSummariesLoading(false));
  }, [matchId, syncMatch]);

  const handleWsBall = useCallback(
    (ball: BallEvent) => {
      if (ball.seq <= lastSeqRef.current) {
        return; // Ignore duplicates or stale deliveries
      }

      mergeBalls([ball]);

      // Immediately reflect live score, overs, run rate, cycle and seq from WebSocket event
      setMatch((prev) => {
        if (!prev) return prev;
        if (ball.seq <= prev.seq) return prev;

        const runRate =
          ball.score.legalBalls > 0
            ? Math.round(((ball.score.runs * 6) / ball.score.legalBalls) * 100) / 100
            : 0;

        const nextInnings = prev.innings.map((inn) =>
          inn.number === ball.innings
            ? {
                ...inn,
                runs: ball.score.runs,
                wickets: ball.score.wickets,
                overs: ball.score.overs,
                legalBalls: ball.score.legalBalls,
                runRate
              }
            : inn
        );

        return {
          ...prev,
          cycle: ball.cycle,
          currentInnings: ball.innings,
          seq: ball.seq,
          innings: nextInnings
        };
      });

      // Refresh full scorecard snapshot on boundary transitions (no periodic polling)
      if (ball.wicket || ball.ballInOver === 6 || ball.score.legalBalls === 1) {
        void refreshMatchSnapshot();
      }
    },
    [mergeBalls, refreshMatchSnapshot]
  );

  const handleWsCommentary = useCallback((update: WsCommentaryMessage) => {
    setBalls((prev) =>
      prev.map((ball) =>
        ball.seq === update.seq
          ? {
              ...ball,
              commentary: update.commentary,
              commentaryStatus: 'ready',
              commentarySource: update.commentarySource,
              isAiGenerated: update.isAiGenerated
            }
          : ball
      )
    );
  }, []);

  const handleWsSummary = useCallback((incoming: InningsAiSummary) => {
    setSummaries((prev) => {
      const filtered = prev.filter((item) => item.id !== incoming.id);
      return [incoming, ...filtered].sort(
        (a, b) => b.cycle - a.cycle || a.innings - b.innings
      );
    });
  }, []);

  const { status: wsStatus, broadcastMode } = useMatchWebSocket({
    matchId,
    enabled: !loading && !errorMessage && Boolean(match),
    getLastSeq: () => lastSeqRef.current,
    onConnected: (snapshot) => {
      setMatch(snapshot);
    },
    onBall: handleWsBall,
    onWicket: triggerWicketAlert,
    onCommentary: handleWsCommentary,
    onInningsSummary: handleWsSummary,
    onChatMessage: (chatMsg) => {
      setLiveChatMessages((prev) => [...prev.slice(-99), chatMsg]);
    },
    onPredictionSettled: () => {
      setPredictionRefreshSignal((n) => n + 1);
    },
    onReplayComplete: (replayedCount) => {
      if (replayedCount > 0) {
        void refreshMatchSnapshot();
      }
    }
  });

  const wsBadge = WS_STATUS_STYLES[wsStatus];

  async function handleSimulate(action: 'step' | 'start' | 'pause'): Promise<void> {
    setSimBusy(true);
    setSimError(null);
    try {
      const result = await simulateMatch(matchId, { action });
      setMatch(result.match);
      if (result.simulatedBalls.length > 0) {
        setBalls((prev) => {
          const bySeq = new Map<number, BallEvent>();
          for (const item of prev) bySeq.set(item.seq, item);
          for (const item of result.simulatedBalls) {
            bySeq.set(item.seq, item);
            if (item.seq > lastSeqRef.current) lastSeqRef.current = item.seq;
          }
          return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
        });
      }
    } catch (err: unknown) {
      setSimError(isNormalizedApiError(err) ? err.message : 'Simulator action failed.');
    } finally {
      setSimBusy(false);
    }
  }

  const activeInnings = useMemo(() => {
    if (!match) return null;
    return match.innings.find((i) => i.number === match.currentInnings) ?? match.innings[0] ?? null;
  }, [match]);

  const currentCycleBalls = useMemo(() => {
    if (!match) return [];
    return balls.filter((b) => b.cycle === match.cycle);
  }, [balls, match]);

  const currentOverBalls = useMemo(() => {
    if (!activeInnings || !match) return [];
    const currentOverNumber = Math.floor(activeInnings.legalBalls / 6) + 1;
    return currentCycleBalls.filter(
      (b) => b.innings === activeInnings.number && b.over === currentOverNumber
    );
  }, [activeInnings, currentCycleBalls, match]);

  const recentBalls = useMemo(() => [...balls].reverse().slice(0, 30), [balls]);

  const activeBatters = useMemo(() => {
    if (!activeInnings?.battingCard) return [];
    const ids = new Set([activeInnings.strikerId, activeInnings.nonStrikerId].filter(Boolean));
    return activeInnings.battingCard.filter((b) => ids.has(b.playerId));
  }, [activeInnings]);

  const activeBowler = useMemo(() => {
    if (!activeInnings?.bowlingCard || !activeInnings.bowlerId) return null;
    return activeInnings.bowlingCard.find((bw) => bw.playerId === activeInnings.bowlerId) ?? null;
  }, [activeInnings]);

  if (loading) {
    return <LoadingState label={`Loading match "${matchId}"...`} />;
  }

  if (errorMessage || !match) {
    return (
      <div className="space-y-4">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Matches
        </Link>
        <ErrorState
          title="Unable to load match centre"
          message={errorMessage ?? 'Match not found.'}
          onRetry={() => void syncMatch(true)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Matches
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${wsBadge.className}`}
          >
            {wsStatus === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {wsBadge.label}
          </span>
          {broadcastMode && (
            <span className="hidden rounded-md border border-pitch-700 bg-pitch-950 px-2 py-1 font-mono text-[11px] text-zinc-400 sm:inline-block">
              {broadcastMode === 'redis_pubsub' ? 'Redis Pub/Sub' : 'Local Stream'}
            </span>
          )}
          <button
            type="button"
            onClick={() => void syncMatch(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-2.5 py-1 text-zinc-200 hover:border-pulse-400/50"
          >
            <RefreshCw className="h-3 w-3" />
            Sync
          </button>
        </div>
      </div>

      {/* Live Score Header */}
      <section className="surface-card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-pulse-500/40 bg-pulse-500/15 px-2.5 py-0.5 text-xs font-medium text-pulse-lime">
                {match.status === 'LIVE' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-pulse-lime" />
                )}
                {match.status}
              </span>
              <span className="rounded-md bg-pitch-950 px-2 py-0.5 font-mono text-xs text-zinc-400">
                Cycle #{match.cycle} · Seq #{match.seq}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-50 sm:text-3xl">
              {match.title}
            </h1>
            <p className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-pulse-400" />
                {match.format} · {match.oversLimit} overs/innings
              </span>
              {match.venue && <span>{match.venue}</span>}
            </p>
          </div>

          {activeInnings && (
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                {activeInnings.battingCode} — Innings {activeInnings.number}
              </p>
              <p className="font-display text-4xl font-bold text-zinc-50">
                {activeInnings.runs}/{activeInnings.wickets}
              </p>
              <p className="mt-1 text-xs text-zinc-300">
                Overs <span className="font-semibold text-zinc-100">{activeInnings.overs}</span> ·
                CRR{' '}
                <span className="font-semibold text-pulse-400">
                  {(activeInnings.runRate ?? 0).toFixed(2)}
                </span>
                {activeInnings.target !== undefined && (
                  <>
                    {' '}
                    · Target{' '}
                    <span className="font-semibold text-pulse-lime">{activeInnings.target}</span>
                  </>
                )}
                {activeInnings.requiredRunRate !== null &&
                  activeInnings.requiredRunRate !== undefined && (
                    <> · RRR {activeInnings.requiredRunRate.toFixed(2)}</>
                  )}
              </p>
            </div>
          )}
        </div>

        {match.resultText && (
          <div className="rounded-xl border border-pulse-500/30 bg-pulse-500/10 px-4 py-2.5 text-sm font-semibold text-pulse-lime">
            {match.resultText}
          </div>
        )}

        {/* Active Batters & Bowler */}
        {(activeBatters.length > 0 || activeBowler) && (
          <div className="grid gap-3 border-t border-pitch-700/70 pt-4 sm:grid-cols-2">
            <div className="space-y-1.5 text-xs">
              <p className="font-medium uppercase tracking-wider text-zinc-500">At the crease</p>
              {activeBatters.map((b) => (
                <div key={b.playerId} className="flex items-center justify-between text-zinc-200">
                  <span className="font-medium">
                    {b.name}
                    {b.isOnStrike ? <span className="ml-1 text-pulse-lime">*</span> : null}
                  </span>
                  <span className="font-mono text-zinc-300">
                    {b.runs} ({b.balls}) · SR {b.strikeRate.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
            {activeBowler && (
              <div className="space-y-1.5 text-xs">
                <p className="font-medium uppercase tracking-wider text-zinc-500">Current bowler</p>
                <div className="flex items-center justify-between text-zinc-200">
                  <span className="font-medium">{activeBowler.name}</span>
                  <span className="font-mono text-zinc-300">
                    {activeBowler.overs}-{activeBowler.runsConceded}-{activeBowler.wickets} · Econ{' '}
                    {activeBowler.economy.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Current Over Strip */}
        {currentOverBalls.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-pitch-700/70 pt-4">
            <span className="mr-1 text-xs font-medium text-zinc-400">This over:</span>
            {currentOverBalls.map((ball) => {
              const badge = formatBallBadge(ball);
              return (
                <span
                  key={ball.seq}
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-semibold ${badge.className}`}
                  title={describeBall(ball)}
                >
                  {badge.label}
                </span>
              );
            })}
          </div>
        )}
      </section>

      {/* Admin-only Simulator Controls */}
      {isAdmin && (
        <section className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-pulse-lime">
            <Shield className="h-4 w-4" />
            Admin Simulator Controls
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={simBusy}
              onClick={() => void handleSimulate('step')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pulse-500 px-3 py-1.5 text-xs font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
            >
              <StepForward className="h-3.5 w-3.5" />
              Step 1 Ball
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => void handleSimulate('start')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-pulse-500/40 bg-pulse-500/10 px-3 py-1.5 text-xs font-medium text-pulse-lime transition hover:bg-pulse-500/20 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              Start Auto
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => void handleSimulate('pause')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-pitch-700 bg-pitch-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 disabled:opacity-60"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          </div>
          {simError && <p className="w-full text-xs text-red-300">{simError}</p>}
        </section>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-pitch-700/70">
        {(
          [
            { key: 'feed', label: `Live Ball Feed (${balls.length})` },
            { key: 'scorecard', label: 'Scorecard' },
            { key: 'predictions', label: 'Predictions' },
            { key: 'chat', label: 'Live Chat' },
            { key: 'ask', label: 'Ask the Match' },
            { key: 'summary', label: `Summary (${summaries.length})` }
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
              activeTab === tab.key
                ? 'border-pulse-400 text-pulse-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'feed' ? (
        <section className="space-y-3">
          {recentBalls.length === 0 ? (
            <EmptyState
              title="No deliveries bowled yet"
              description="Once the simulator ticks or an admin steps a delivery, live ball-by-ball updates appear here."
            />
          ) : (
            recentBalls.map((ball) => {
              const badge = formatBallBadge(ball);
              return (
                <article
                  key={ball.seq}
                  className="surface-card flex items-start gap-4 p-4"
                >
                  <span
                    className={`mt-0.5 inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl border px-2 text-xs font-bold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-zinc-400">
                        C{ball.cycle} · Inn {ball.innings} · Over {ball.over}.{ball.ballInOver} · #
                        {ball.seq}
                      </span>
                      <span className="font-mono font-semibold text-zinc-200">
                        {ball.score.runs}/{ball.score.wickets} ({ball.score.overs})
                      </span>
                    </div>
                    <p className="text-sm font-medium text-zinc-100">
                      {ball.bowler} to {ball.batter} — {describeBall(ball)}
                    </p>
                    {ball.commentary ? (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                        <span className="text-zinc-300">{ball.commentary}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            ball.isAiGenerated
                              ? 'border-pulse-500/40 bg-pulse-500/10 text-pulse-lime'
                              : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
                          }`}
                        >
                          {ball.isAiGenerated
                            ? `AI · ${ball.commentarySource ?? 'ai'}`
                            : 'Fallback'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-500">Generating commentary...</p>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : activeTab === 'scorecard' ? (
        <section className="surface-card space-y-8 p-6">
          {match.innings.length === 0 ? (
            <EmptyState
              title="Scorecard unavailable"
              description="No innings have been initialized for this match yet."
            />
          ) : (
            match.innings.map((inn) => <ScorecardTable key={inn.number} innings={inn} />)
          )}
        </section>
      ) : activeTab === 'predictions' ? (
        <MatchPredictionsPanel match={match} refreshSignal={predictionRefreshSignal} />
      ) : activeTab === 'chat' ? (
        <MatchChatPanel matchId={match.id} incomingMessages={liveChatMessages} />
      ) : activeTab === 'ask' ? (
        <AskMatchPanel matchId={match.id} />
      ) : (
        <InningsSummaryPanel summaries={summaries} loading={summariesLoading} />
      )}
    </div>
  );
}
