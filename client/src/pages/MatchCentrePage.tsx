import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Activity,
  Pause,
  Play,
  RefreshCw,
  Shield,
  StepForward,
  Trophy,
  Wifi,
  WifiOff,
  MapPin,
  Radio,
  Sparkles,
  MessageCircle,
  BrainCircuit,
  ClipboardList,
  RadioTower,
  CalendarDays,
  Clock3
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
import { fetchCricketScorecard } from '../services/cricketDataService';
import { isNormalizedApiError } from '../services/apiClient';
import {
  fetchMatchBalls,
  fetchMatchById,
  simulateMatch
} from '../services/matchService';
import { formatMatchDateIST, formatMatchTimeIST } from '../utils/dateTime';

const WS_STATUS_STYLES: Record<
  WsConnectionStatus,
  { label: string; className: string }
> = {
  connected: {
    label: 'Connected',
    className:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
  },
  connecting: {
    label: 'Connecting',
    className:
      'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400'
  },
  reconnecting: {
    label: 'Reconnecting',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
  },
  disconnected: {
    label: 'Disconnected',
    className:
      'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
  }
};

const cardClass =
  'rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#0b110f]';

function formatBallBadge(
  ball: BallEvent
): { label: string; className: string } {
  if (ball.wicket) {
    return {
      label: 'W',
      className:
        'border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-300'
    };
  }

  if (ball.extraType === 'WIDE') {
    return {
      label: `${ball.runsExtra}Wd`,
      className:
        'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300'
    };
  }

  if (ball.extraType === 'NO_BALL') {
    return {
      label: ball.runsBat > 0 ? `${ball.runsBat}+NB` : 'NB',
      className:
        'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300'
    };
  }

  if (ball.extraType === 'BYE') {
    return {
      label: `${ball.runsExtra}B`,
      className:
        'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
    };
  }

  if (ball.extraType === 'LEG_BYE') {
    return {
      label: `${ball.runsExtra}LB`,
      className:
        'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
    };
  }

  if (ball.runsBat === 6) {
    return {
      label: '6',
      className:
        'border-lime-500/40 bg-lime-500/15 text-lime-600 dark:text-lime-300'
    };
  }

  if (ball.runsBat === 4) {
    return {
      label: '4',
      className:
        'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
    };
  }

  if (ball.runsBat === 0) {
    return {
      label: '•',
      className:
        'border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
    };
  }

  return {
    label: String(ball.runsBat),
    className:
      'border-zinc-300 bg-zinc-100 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'
  };
}

function describeBall(ball: BallEvent): string {
  if (ball.wicket) {
    const fielder = ball.wicket.fielder
      ? ` (${ball.wicket.fielder})`
      : '';

    return `WICKET! ${ball.wicket.dismissedPlayer} — ${ball.wicket.kind.replace('_', ' ')}${fielder}`;
  }

  if (ball.extraType === 'WIDE') {
    return `Wide ball (+${ball.runsExtra})`;
  }

  if (ball.extraType === 'NO_BALL') {
    return ball.runsBat > 0
      ? `No-ball + ${ball.runsBat} run(s) off the bat`
      : 'No-ball (+1)';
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

function ScorecardTable({
  innings,
  isExternalMatch = false
}: {
  innings: InningsSummary;
  isExternalMatch?: boolean;
}) {
  const batting = innings.battingCard ?? [];
  const bowling = innings.bowlingCard ?? [];
  const fow = innings.fallOfWickets ?? [];
  const extras = innings.extras;

  const tableHeader =
    'border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400';

  const tableRow =
    'border-b border-zinc-100 text-zinc-700 dark:border-zinc-800/70 dark:text-zinc-200';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
            Innings {innings.number}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-zinc-900 dark:text-white">
            {innings.battingCode}
          </h3>
        </div>

        <div className="text-right">
          <p className="text-2xl font-black text-zinc-900 dark:text-white">
            {innings.runs}/{innings.wickets}
          </p>
          <p className="text-xs text-zinc-500">
            ({innings.overs} overs)
          </p>
        </div>
      </div>

      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500">
          Batting
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className={tableHeader}>
              <tr>
                <th className="py-3 pr-3 font-semibold">Batter</th>
                <th className="py-3 pr-3 font-semibold">Dismissal</th>
                <th className="px-2 py-3 text-right font-semibold">R</th>
                <th className="px-2 py-3 text-right font-semibold">B</th>
                <th className="px-2 py-3 text-right font-semibold">4s</th>
                <th className="px-2 py-3 text-right font-semibold">6s</th>
                <th className="py-3 pl-2 text-right font-semibold">SR</th>
              </tr>
            </thead>

            <tbody>
              {batting.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-5 text-center text-zinc-500"
                  >
                    {isExternalMatch
                      ? 'Detailed batting figures unavailable from the provider for this match.'
                      : 'No batting figures recorded yet.'}
                  </td>
                </tr>
              ) : (
                batting.map((b) => (
                  <tr key={b.playerId} className={tableRow}>
                    <td className="py-3 pr-3 font-semibold">
                      {b.name}
                      {b.isOnStrike && (
                        <span className="ml-1 text-emerald-500">*</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-zinc-500">
                      {b.dismissal}
                    </td>
                    <td className="px-2 py-3 text-right font-bold">
                      {b.runs}
                    </td>
                    <td className="px-2 py-3 text-right">{b.balls}</td>
                    <td className="px-2 py-3 text-right">{b.fours}</td>
                    <td className="px-2 py-3 text-right">{b.sixes}</td>
                    <td className="py-3 pl-2 text-right">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {extras && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
          <span className="font-bold text-zinc-900 dark:text-white">
            Extras: {extras.total}
          </span>
          <span className="ml-2 text-zinc-500">
            WD {extras.wides} · NB {extras.noBalls} · B {extras.byes} · LB {extras.legByes}
          </span>
        </div>
      )}

      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500">
          Bowling
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className={tableHeader}>
              <tr>
                <th className="py-3 pr-3 font-semibold">Bowler</th>
                <th className="px-2 py-3 text-right font-semibold">O</th>
                <th className="px-2 py-3 text-right font-semibold">R</th>
                <th className="px-2 py-3 text-right font-semibold">W</th>
                <th className="px-2 py-3 text-right font-semibold">Wd</th>
                <th className="px-2 py-3 text-right font-semibold">NB</th>
                <th className="py-3 pl-2 text-right font-semibold">Econ</th>
              </tr>
            </thead>

            <tbody>
              {bowling.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-5 text-center text-zinc-500"
                  >
                    No bowling figures recorded yet.
                  </td>
                </tr>
              ) : (
                bowling.map((bw) => (
                  <tr key={bw.playerId} className={tableRow}>
                    <td className="py-3 pr-3 font-semibold">{bw.name}</td>
                    <td className="px-2 py-3 text-right">{bw.overs}</td>
                    <td className="px-2 py-3 text-right">
                      {bw.runsConceded}
                    </td>
                    <td className="px-2 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      {bw.wickets}
                    </td>
                    <td className="px-2 py-3 text-right">{bw.wides}</td>
                    <td className="px-2 py-3 text-right">{bw.noBalls}</td>
                    <td className="py-3 pl-2 text-right">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {fow.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Fall of Wickets
          </p>

          <div className="flex flex-wrap gap-2">
            {fow.map((entry) => (
              <span
                key={entry.seq}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <span className="font-bold text-zinc-900 dark:text-white">
                  {entry.wicketNumber}-{entry.score}
                </span>
                {' '}({entry.batterName}, {entry.overs})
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

  const [simulatorState, setSimulatorState] = useState<
    'running' | 'paused' | null
  >(null);

  const [lastSimulatorAction, setLastSimulatorAction] = useState<
    'step' | 'start' | 'pause' | null
  >(null);
  const [scorecardLoading, setScorecardLoading] = useState(false);
  const scorecardLoadedForRef = useRef<string | null>(null);

  const lastSeqRef = useRef<number>(0);

  const mergeBalls = useCallback(
    (incoming: BallEvent[], reset = false) => {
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
    },
    []
  );

  const refreshMatchSnapshot = useCallback(async () => {
    try {
      const matchData = await fetchMatchById(matchId);
      setMatch(matchData);
    } catch {
      // Preserve the current snapshot during transient network failures.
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
            isNormalizedApiError(err)
              ? err.message
              : 'Unable to load match data.'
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
      if (ball.seq <= lastSeqRef.current) return;

      mergeBalls([ball]);

      setMatch((prev) => {
        if (!prev || ball.seq <= prev.seq) return prev;

        const runRate =
          ball.score.legalBalls > 0
            ? Math.round(
              ((ball.score.runs * 6) / ball.score.legalBalls) * 100
            ) / 100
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

      if (
        ball.wicket ||
        ball.ballInOver === 6 ||
        ball.score.legalBalls === 1
      ) {
        void refreshMatchSnapshot();
      }
    },
    [mergeBalls, refreshMatchSnapshot]
  );

  const handleWsCommentary = useCallback(
    (update: WsCommentaryMessage) => {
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
    },
    []
  );

  const handleWsSummary = useCallback(
    (incoming: InningsAiSummary) => {
      setSummaries((prev) => {
        const filtered = prev.filter((item) => item.id !== incoming.id);

        return [incoming, ...filtered].sort(
          (a, b) => b.cycle - a.cycle || a.innings - b.innings
        );
      });
    },
    []
  );

  const { status: wsStatus, broadcastMode } = useMatchWebSocket({
    matchId,
    enabled: !loading && !errorMessage && Boolean(match),
    getLastSeq: () => lastSeqRef.current,
    onConnected: (snapshot) => setMatch(snapshot),
    onBall: handleWsBall,
    onWicket: triggerWicketAlert,
    onCommentary: handleWsCommentary,
    onInningsSummary: handleWsSummary,
    onMatchUpdate: (updated) => {
      setMatch((prev) => {
        if (prev && updated.seq < prev.seq && updated.cycle === prev.cycle) {
          return prev;
        }
        return updated;
      });
    },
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

  async function handleSimulate(
    action: 'step' | 'start' | 'pause'
  ): Promise<void> {
    setSimBusy(true);
    setSimError(null);

    try {
      const result = await simulateMatch(matchId, { action });

      setMatch(result.match);
      setLastSimulatorAction(action);

      if (action === 'start') {
        setSimulatorState('running');
      } else if (action === 'pause') {
        setSimulatorState('paused');
      }

      if (result.simulatedBalls.length > 0) {
        setBalls((prev) => {
          const bySeq = new Map<number, BallEvent>();

          for (const item of prev) {
            bySeq.set(item.seq, item);
          }

          for (const item of result.simulatedBalls) {
            bySeq.set(item.seq, item);

            if (item.seq > lastSeqRef.current) {
              lastSeqRef.current = item.seq;
            }
          }

          return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
        });
      }
    } catch (err: unknown) {
      setSimError(
        isNormalizedApiError(err)
          ? err.message
          : 'Simulator action failed.'
      );
    } finally {
      setSimBusy(false);
    }
  }

  const activeInnings = useMemo(() => {
    if (!match) return null;

    return (
      match.innings.find((i) => i.number === match.currentInnings) ??
      match.innings[0] ??
      null
    );
  }, [match]);

  const currentCycleBalls = useMemo(() => {
    if (!match) return [];

    return balls.filter((b) => b.cycle === match.cycle);
  }, [balls, match]);

  const currentOverBalls = useMemo(() => {
    if (!activeInnings || !match) return [];

    const currentOverNumber =
      Math.floor(activeInnings.legalBalls / 6) + 1;

    return currentCycleBalls.filter(
      (b) =>
        b.innings === activeInnings.number &&
        b.over === currentOverNumber
    );
  }, [activeInnings, currentCycleBalls, match]);

  const recentBalls = useMemo(
    () => [...balls].reverse().slice(0, 30),
    [balls]
  );

  const activeBatters = useMemo(() => {
    if (!activeInnings?.battingCard) return [];

    const ids = new Set(
      [activeInnings.strikerId, activeInnings.nonStrikerId].filter(Boolean)
    );

    return activeInnings.battingCard.filter((b) =>
      ids.has(b.playerId)
    );
  }, [activeInnings]);

  const activeBowler = useMemo(() => {
    if (!activeInnings?.bowlingCard || !activeInnings.bowlerId) {
      return null;
    }

    return (
      activeInnings.bowlingCard.find(
        (bw) => bw.playerId === activeInnings.bowlerId
      ) ?? null
    );
  }, [activeInnings]);

  // Lazily fetch detailed scorecard once when user opens the Scorecard tab on a real external match
  useEffect(() => {
    if (
      activeTab !== 'scorecard' ||
      !match ||
      !match.provider ||
      scorecardLoadedForRef.current === match.id
    ) {
      return;
    }

    scorecardLoadedForRef.current = match.id;
    let cancelled = false;
    setScorecardLoading(true);
    void fetchCricketScorecard(match.id)
      .then((sc) => {
        if (!cancelled && sc.innings.length > 0) {
          setMatch((prev) =>
            prev
              ? {
                  ...prev,
                  innings: sc.innings,
                  lastSyncedAt: sc.lastSyncedAt ?? prev.lastSyncedAt,
                  sourceStatus: sc.sourceStatus
                }
              : prev
          );
        }
      })
      .catch(() => {
        // Keep existing stored match summary safely on failure
      })
      .finally(() => {
        if (!cancelled) setScorecardLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, match]);

  const tabs = [
    { key: 'feed', label: 'Live Feed', count: balls.length, icon: Radio },
    { key: 'scorecard', label: 'Scorecard', icon: ClipboardList },
    { key: 'predictions', label: 'Predictions', icon: Activity },
    { key: 'chat', label: 'Fan Chat', icon: MessageCircle },
    { key: 'ask', label: 'Ask Match', icon: BrainCircuit },
    { key: 'summary', label: 'AI Summary', count: summaries.length, icon: Sparkles }
  ] as const;

  if (loading) {
    return <LoadingState label={`Loading match "${matchId}"...`} />;
  }

  if (errorMessage || !match) {
    return (
      <div className="space-y-4">
        <Link
          to="/matches"
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-500 transition hover:text-emerald-500"
        >
          <ArrowLeft className="h-4 w-4" />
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
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">

      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/matches"
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-500 transition hover:text-emerald-500 dark:text-zinc-400"
        >
          <ArrowLeft className="h-4 w-4" />
          All Matches
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${wsBadge.className}`}
          >
            {wsStatus === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {wsBadge.label}
          </span>

          {broadcastMode && (
            <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 sm:inline-flex">
              <RadioTower className="h-3.5 w-3.5" />
              {broadcastMode === 'redis_pubsub'
                ? 'Redis Pub/Sub'
                : 'Local Stream'}
            </span>
          )}

          <button
            type="button"
            onClick={() => void syncMatch(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync
          </button>
        </div>
      </div>

      {/* Scoreboard */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#0b110f]"
      >
        <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-emerald-500/[0.06] blur-3xl" />

        <div className="relative space-y-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold tracking-wide ${match.status === 'LIVE'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                >
                  {match.status === 'LIVE' && (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  )}
                  {match.status.replace('_', ' ')}
                </span>

                <span className="font-mono text-[10px] text-zinc-400">
                  CYCLE #{match.cycle} · SEQ #{match.seq}
                  {' · '}
                  {match.sourceType === 'REAL_API'
                    ? 'LIVE API'
                    : match.sourceType === 'API_UNAVAILABLE'
                      ? 'API UNAVAILABLE'
                      : 'SIMULATOR'}
                </span>
                {match.attribution && (
                  <a
                    href={match.attribution.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] text-zinc-400 underline hover:text-emerald-400"
                  >
                    {match.attribution.label}
                  </a>
                )}
              </div>

              <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-white sm:text-2xl">
                {match.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-emerald-500" />
                  {match.format === 'TEST' || match.oversLimit === null
                    ? `${match.format} · Unlimited overs`
                    : `${match.format} · ${match.oversLimit} overs`}
                </span>

                {match.venue && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {match.venue}
                  </span>
                )}

                {match.seriesName && (
                  <span className="inline-flex items-center gap-1.5">
                    {match.seriesName}
                  </span>
                )}

                {formatMatchDateIST(match.startTime) && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatMatchDateIST(match.startTime)}
                  </span>
                )}

                {formatMatchTimeIST(match.startTime) && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatMatchTimeIST(match.startTime)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
              <Activity className="h-4 w-4 text-emerald-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                WicketPulse Live
              </span>
            </div>
          </div>

          {/* Teams and Score */}
          <div className="grid items-start gap-4 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-[#080d0b] sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:p-6">
            {([0, 1] as const).map((teamIdx) => {
              const team = match.teams[teamIdx];
              const teamInnings = match.innings.filter(
                (inn) => inn.battingCode.toUpperCase() === team.code.toUpperCase()
              );
              const latestTeamInn = teamInnings[teamInnings.length - 1] ?? null;
              const isBattingNow =
                activeInnings !== null &&
                activeInnings.battingCode.toUpperCase() === team.code.toUpperCase();
              const isRight = teamIdx === 1;
              const badgeColors =
                teamIdx === 0
                  ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400';

              const teamBlock = (
                <div
                  key={team.code}
                  className={`flex items-start gap-3 ${isRight ? 'flex-row-reverse text-right' : 'text-left'}`}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-sm font-black ${badgeColors}`}
                  >
                    {team.code}
                  </div>
                  <div className={`min-w-0 flex-1 ${isRight ? 'text-right' : 'text-left'}`}>
                    <div
                      className={`flex flex-wrap items-center gap-1.5 ${isRight ? 'justify-end' : 'justify-start'}`}
                    >
                      <p className="truncate text-sm font-bold text-zinc-900 dark:text-white">
                        {team.name}
                      </p>
                      {isBattingNow && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Inn {activeInnings.number}
                        </span>
                      )}
                    </div>

                    {teamInnings.length > 0 ? (
                      <div className="mt-1">
                        <p className="font-display text-2xl font-black tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
                          {teamInnings.map((ti, i) => (
                            <span key={ti.number}>
                              {i > 0 && (
                                <span className="mx-1.5 text-base font-semibold text-zinc-400">
                                  &amp;
                                </span>
                              )}
                              {ti.runs}
                              <span className="mx-0.5 text-zinc-400">/</span>
                              {ti.wickets}
                            </span>
                          ))}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          {latestTeamInn ? `${latestTeamInn.overs} overs` : ''}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs font-medium text-zinc-400">
                        {match.status === 'UPCOMING' ? 'Upcoming' : 'Yet to bat'}
                      </p>
                    )}
                  </div>
                </div>
              );

              if (teamIdx === 0) {
                return (
                  <div key={`slot-${team.code}`} className="contents">
                    {teamBlock}
                    <div className="flex items-center justify-center py-1 sm:flex-col sm:gap-1 sm:py-0">
                      <span className="text-xs font-black tracking-widest text-emerald-500">
                        VS
                      </span>
                    </div>
                  </div>
                );
              }
              return teamBlock;
            })}
          </div>

          {/* Score Metrics */}
          {activeInnings && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Run Rate
                </p>
                <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                  {(activeInnings.runRate ?? 0).toFixed(2)}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Overs
                </p>
                <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                  {activeInnings.overs}
                  {match.oversLimit !== null && (
                    <span className="ml-1 text-xs font-normal text-zinc-500">
                      / {match.oversLimit}
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Target
                </p>
                <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                  {activeInnings.target ?? '—'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Required RR
                </p>
                <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                  {activeInnings.requiredRunRate != null
                    ? activeInnings.requiredRunRate.toFixed(2)
                    : '—'}
                </p>
              </div>
            </div>
          )}

          {match.resultText && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {match.resultText}
              </p>
            </div>
          )}

          {/* Current Players */}
          {(activeBatters.length > 0 || activeBowler) && (
            <div className="grid gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-800 sm:grid-cols-2">
              {/* Batters */}
              <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  At the crease
                </p>

                <div className="space-y-3">
                  {activeBatters.map((b) => (
                    <div
                      key={b.playerId}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {b.name}
                        {b.isOnStrike && (
                          <span className="ml-1 text-emerald-500">*</span>
                        )}
                      </span>

                      <span className="shrink-0 font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {b.runs} ({b.balls})
                        <span className="ml-1 text-zinc-400">
                          SR {b.strikeRate.toFixed(1)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Current Bowler */}
              {activeBowler && (
                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                  <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Current Bowler
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">
                      {activeBowler.name}
                    </span>

                    <div className="text-right">
                      <p className="flex items-center justify-end font-mono text-base font-bold tracking-wide text-zinc-900 dark:text-white">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {activeBowler.wickets}-{activeBowler.runsConceded}
                        </span>

                        <span className="ml-4">
                          {activeBowler.overs}
                        </span>
                      </p>

                      <p className="mt-1 text-[10px] font-medium text-zinc-500">
                        Wickets - Runs · Overs
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      Economy
                    </span>

                    <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {activeBowler.economy.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Current Over - Separate Section */}
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Current Over
              </p>

              <span className="text-[10px] text-zinc-400">
                {currentOverBalls.length} deliveries
              </span>
            </div>

            {currentOverBalls.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {currentOverBalls.map((ball) => {
                  const badge = formatBallBadge(ball);

                  return (
                    <motion.span
                      key={ball.seq}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      title={describeBall(ball)}
                      className={`inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-2 text-xs font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </motion.span>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">
                {match.provider && !match.ballByBallAvailable
                  ? 'Ball-by-ball data unavailable for this match.'
                  : 'Waiting for deliveries...'}
              </p>
            )}
          </div>
        </div>
      </motion.section>

      {/* Admin Simulator Controls (never shown for external real API matches) */}
      {isAdmin &&
        !match.provider &&
        match.sourceType !== 'REAL_API' &&
        match.sourceType !== 'API_UNAVAILABLE' && (
        <section className={`${cardClass} space-y-4 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Shield className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  Simulator Controls
                </p>
                <p className="text-[10px] text-zinc-500">
                  Administrator access
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-wide ${simulatorState === 'running'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : simulatorState === 'paused'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${simulatorState === 'running'
                  ? 'animate-pulse bg-emerald-500'
                  : simulatorState === 'paused'
                    ? 'bg-amber-500'
                    : 'bg-zinc-400'
                  }`}
              />

              {simulatorState === 'running'
                ? 'AUTO RUNNING'
                : simulatorState === 'paused'
                  ? 'PAUSED'
                  : 'STATE UNKNOWN'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              disabled={simBusy}
              onClick={() => void handleSimulate('step')}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${lastSimulatorAction === 'step'
                ? 'border-emerald-500 bg-emerald-500 text-zinc-950'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
                }`}
            >
              <StepForward className="h-4 w-4" />
              {simBusy && lastSimulatorAction === 'step'
                ? 'Stepping...'
                : 'Step 1 Ball'}
            </button>

            <button
              type="button"
              disabled={simBusy || simulatorState === 'running'}
              onClick={() => void handleSimulate('start')}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${simulatorState === 'running'
                ? 'border-emerald-500 bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-emerald-500/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
            >
              <Play className="h-4 w-4" />
              {simBusy && lastSimulatorAction === 'start'
                ? 'Starting...'
                : simulatorState === 'running'
                  ? 'Auto Running'
                  : 'Start Auto'}
            </button>

            <button
              type="button"
              disabled={simBusy || simulatorState === 'paused'}
              onClick={() => void handleSimulate('pause')}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${simulatorState === 'paused'
                ? 'border-amber-500 bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-amber-500/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
            >
              <Pause className="h-4 w-4" />
              {simBusy && lastSimulatorAction === 'pause'
                ? 'Pausing...'
                : simulatorState === 'paused'
                  ? 'Paused'
                  : 'Pause'}
            </button>
          </div>

          {simBusy && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400">
              Processing simulator action...
            </p>
          )}

          {simError && (
            <p className="rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-500">
              {simError}
            </p>
          )}

          {lastSimulatorAction === 'step' && !simBusy && (
            <p className="text-[11px] text-zinc-500">
              Last action: One ball stepped manually.
            </p>
          )}
        </section>
      )}

      {/* Navigation Tabs */}
      <div className="sticky top-0 z-20 -mx-1 border-b border-zinc-200 bg-white/95 px-1 backdrop-blur-md dark:border-zinc-800 dark:bg-[#080d0b]/95">
        <div className="flex gap-1 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => {
            const selected = activeTab === tab.key;
            const Icon = tab.icon;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-3 text-xs font-semibold transition ${selected
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
                  }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}

                {'count' in tab && (
                  <span className="rounded-full bg-zinc-200 px-1.5 py-0.5 text-[9px] dark:bg-zinc-800">
                    {tab.count}
                  </span>
                )}

                {selected && (
                  <motion.span
                    layoutId="match-active-tab"
                    className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-emerald-500"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === 'feed' ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                    Ball-by-Ball Commentary
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Latest match deliveries and updates
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  LIVE
                </span>
              </div>

              {recentBalls.length === 0 ? (
                <EmptyState
                  title={
                    match.provider && !match.ballByBallAvailable
                      ? 'Ball-by-ball data unavailable for this match.'
                      : 'No deliveries bowled yet'
                  }
                  description={
                    match.provider && !match.ballByBallAvailable
                      ? 'This external match feed currently provides score updates only. Simulated deliveries are never fabricated for real matches.'
                      : 'Once the simulator ticks or an admin steps a delivery, live ball-by-ball updates appear here.'
                  }
                />
              ) : (
                recentBalls.map((ball) => {
                  const badge = formatBallBadge(ball);

                  return (
                    <motion.article
                      key={ball.seq}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`${cardClass} flex items-start gap-3 p-4 transition hover:border-emerald-500/30 sm:gap-4`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border px-2 text-xs font-black ${badge.className}`}
                      >
                        {badge.label}
                      </span>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-zinc-400">
                            Cycle {ball.cycle} · Inn {ball.innings} · Over {ball.over}.{ball.ballInOver} · #{ball.seq}
                          </span>

                          <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-white">
                            {ball.score.runs}/{ball.score.wickets}
                            <span className="ml-1 text-zinc-400">
                              ({ball.score.overs})
                            </span>
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:text-sm">
                          {ball.bowler} to {ball.batter}
                          <span className="font-normal text-zinc-500">
                            {' '}— {describeBall(ball)}
                          </span>
                        </p>

                        {ball.commentary ? (
                          <div className="space-y-2">
                            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                              {ball.commentary}
                            </p>

                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold ${ball.isAiGenerated
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800'
                                }`}
                            >
                              {ball.isAiGenerated && (
                                <Sparkles className="h-3 w-3" />
                              )}

                              {ball.isAiGenerated
                                ? `AI Commentary · ${ball.commentarySource ?? 'AI'}`
                                : 'Fallback Commentary'}
                            </span>
                          </div>
                        ) : (
                          <p className="animate-pulse text-[11px] text-zinc-400">
                            Generating commentary...
                          </p>
                        )}
                      </div>
                    </motion.article>
                  );
                })
              )}
            </section>
          ) : activeTab === 'scorecard' ? (
            <section className={`${cardClass} space-y-8 p-5 sm:p-6`}>
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Match Scorecard
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Batting and bowling performance
                </p>
              </div>

              {scorecardLoading ? (
                <LoadingState label="Loading detailed scorecard..." />
              ) : match.innings.length === 0 ? (
                <EmptyState
                  title="Scorecard unavailable"
                  description="No innings have been initialized for this match yet."
                />
              ) : (
                match.innings.map((inn) => (
                  <ScorecardTable
                    key={inn.number}
                    innings={inn}
                    isExternalMatch={Boolean(match.provider)}
                  />
                ))
              )}
            </section>
          ) : activeTab === 'predictions' ? (
            <MatchPredictionsPanel
              match={match}
              refreshSignal={predictionRefreshSignal}
            />
          ) : activeTab === 'chat' ? (
            <MatchChatPanel
              matchId={match.id}
              incomingMessages={liveChatMessages}
            />
          ) : activeTab === 'ask' ? (
            <AskMatchPanel matchId={match.id} />
          ) : (
            <InningsSummaryPanel
              summaries={summaries}
              loading={summariesLoading}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

