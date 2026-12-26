import { useEffect, useRef, useState } from 'react';
import type {
  BallEvent,
  ChatMessage,
  InningsAiSummary,
  Match,
  WicketAlertEvent,
  WsCommentaryMessage,
  WsConnectionStatus,
  WsPredictionSettledMessage,
  WsProviderHealthMessage
} from '@shared/types';
import { buildMatchWsUrl, parseWsServerMessage } from '../services/wsClient';

const INITIAL_RETRY_MS = 500;
const MAX_RETRY_MS = 15_000;
const PING_INTERVAL_MS = 20_000;

export interface UseMatchWebSocketOptions {
  matchId: string;
  enabled?: boolean;
  getLastSeq: () => number;
  onConnected?: (match: Match, broadcastMode: 'redis_pubsub' | 'local_fallback') => void;
  onBall: (ball: BallEvent) => void;
  onWicket?: (wicket: WicketAlertEvent) => void;
  onCommentary?: (commentary: WsCommentaryMessage) => void;
  onInningsSummary?: (summary: InningsAiSummary) => void;
  onMatchUpdate?: (match: Match) => void;
  onProviderHealth?: (health: WsProviderHealthMessage) => void;
  onChatMessage?: (message: ChatMessage) => void;
  onPredictionSettled?: (event: WsPredictionSettledMessage) => void;
  onReplayComplete?: (replayedCount: number, latestSeq: number) => void;
  onError?: (code: string, message: string) => void;
}

export interface UseMatchWebSocketResult {
  status: WsConnectionStatus;
  broadcastMode: 'redis_pubsub' | 'local_fallback' | null;
  lastError: string | null;
}

/**
 * Manages a match-specific native WebSocket connection with:
 * - `?matchId=<id>&since=<lastSeq>` sequence resumption
 * - Exponential-backoff reconnection
 * - Heartbeat ping
 * - Automatic cleanup on unmount or match change
 */
export function useMatchWebSocket({
  matchId,
  enabled = true,
  getLastSeq,
  onConnected,
  onBall,
  onWicket,
  onCommentary,
  onInningsSummary,
  onMatchUpdate,
  onProviderHealth,
  onChatMessage,
  onPredictionSettled,
  onReplayComplete,
  onError
}: UseMatchWebSocketOptions): UseMatchWebSocketResult {
  const [status, setStatus] = useState<WsConnectionStatus>('disconnected');
  const [broadcastMode, setBroadcastMode] = useState<'redis_pubsub' | 'local_fallback' | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  // Keep latest callbacks in refs so socket isn't re-created on every render
  const callbacksRef = useRef({
    getLastSeq,
    onConnected,
    onBall,
    onWicket,
    onCommentary,
    onInningsSummary,
    onMatchUpdate,
    onProviderHealth,
    onChatMessage,
    onPredictionSettled,
    onReplayComplete,
    onError
  });
  callbacksRef.current = {
    getLastSeq,
    onConnected,
    onBall,
    onWicket,
    onCommentary,
    onInningsSummary,
    onMatchUpdate,
    onProviderHealth,
    onChatMessage,
    onPredictionSettled,
    onReplayComplete,
    onError
  };

  useEffect(() => {
    if (!enabled || !matchId) {
      setStatus('disconnected');
      return;
    }

    let unmounted = false;
    let attempt = 0;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let fatalError = false;

    const clearTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (unmounted || fatalError) {
        setStatus('disconnected');
        return;
      }

      setStatus('reconnecting');
      const backoff = Math.min(INITIAL_RETRY_MS * Math.pow(2, attempt), MAX_RETRY_MS);
      const jitter = Math.floor(Math.random() * 250);
      attempt += 1;

      reconnectTimer = window.setTimeout(() => {
        connect();
      }, backoff + jitter);
    };

    const connect = () => {
      if (unmounted) return;
      clearTimers();

      const sinceSeq = callbacksRef.current.getLastSeq();
      const wsUrl = buildMatchWsUrl(matchId, sinceSeq);
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        socket = new WebSocket(wsUrl);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to open WebSocket connection';
        setLastError(message);
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (unmounted) {
          socket?.close(1000, 'Component unmounted');
          return;
        }
        attempt = 0;
        setLastError(null);
        setStatus('connected');

        pingTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'ping' }));
          }
        }, PING_INTERVAL_MS);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (unmounted) return;
        const msg = parseWsServerMessage(event.data);
        if (!msg) return;

        if (msg.type === 'connected') {
          setBroadcastMode(msg.broadcastMode);
          callbacksRef.current.onConnected?.(msg.match, msg.broadcastMode);
          return;
        }

        if (msg.type === 'ball') {
          callbacksRef.current.onBall(msg);
          return;
        }

        if (msg.type === 'wicket') {
          callbacksRef.current.onWicket?.(msg);
          return;
        }

        if (msg.type === 'commentary') {
          callbacksRef.current.onCommentary?.(msg);
          return;
        }

        if (msg.type === 'innings_summary') {
          callbacksRef.current.onInningsSummary?.(msg.summary);
          return;
        }

        if (msg.type === 'match_update') {
          callbacksRef.current.onMatchUpdate?.(msg.match);
          return;
        }

        if (msg.type === 'provider_health') {
          callbacksRef.current.onProviderHealth?.(msg);
          return;
        }

        if (msg.type === 'chat') {
          callbacksRef.current.onChatMessage?.(msg.message);
          return;
        }

        if (msg.type === 'prediction_settled') {
          callbacksRef.current.onPredictionSettled?.(msg);
          return;
        }

        if (msg.type === 'replay_complete') {
          callbacksRef.current.onReplayComplete?.(msg.replayedCount, msg.latestSeq);
          return;
        }

        if (msg.type === 'error') {
          setLastError(msg.message);
          callbacksRef.current.onError?.(msg.code, msg.message);
          if (
            msg.code === 'MATCH_NOT_FOUND' ||
            msg.code === 'INVALID_PARAMS' ||
            msg.code === 'INVALID_TOKEN' ||
            msg.code === 'TOKEN_EXPIRED'
          ) {
            fatalError = true;
          }
        }
      };

      socket.onerror = () => {
        if (unmounted) return;
        setLastError('WebSocket connection interrupted.');
      };

      socket.onclose = () => {
        clearTimers();
        if (unmounted) return;
        if (fatalError) {
          setStatus('disconnected');
          return;
        }
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      unmounted = true;
      clearTimers();
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close(1000, 'Leaving match centre');
      }
      socket = null;
    };
  }, [matchId, enabled]);

  return { status, broadcastMode, lastError };
}
