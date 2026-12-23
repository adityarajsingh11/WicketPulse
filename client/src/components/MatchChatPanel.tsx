import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageSquare, Send, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ChatMessage } from '@shared/types';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { useAuth } from '../context/AuthContext';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchMatchChatHistory, postMatchChat } from '../services/communityService';

export interface MatchChatPanelProps {
  matchId: string;
  incomingMessages: ChatMessage[];
}

export function MatchChatPanel({ matchId, incomingMessages }: MatchChatPanelProps) {
  const { isAuthenticated } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mergeMessages = useCallback((incoming: ChatMessage[], prepend = false) => {
    setMessages((prev) => {
      const map = new Map<string, ChatMessage>();
      const source = prepend ? [...incoming, ...prev] : [...prev, ...incoming];
      for (const m of source) {
        map.set(m.id, m);
      }
      return [...map.values()].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const history = await fetchMatchChatHistory(matchId, 30);
      setMessages(history.messages);
      setHasMore(history.hasMore);
      setNextCursor(history.nextCursor);
    } catch (err: unknown) {
      setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to load chat history.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (incomingMessages.length > 0) {
      mergeMessages(incomingMessages, false);
    }
  }, [incomingMessages, mergeMessages]);

  async function handleLoadOlder(): Promise<void> {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const history = await fetchMatchChatHistory(matchId, 30, nextCursor);
      mergeMessages(history.messages, true);
      setHasMore(history.hasMore);
      setNextCursor(history.nextCursor);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to load earlier messages.'
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setErrorMessage(null);
    const clientMessageId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const saved = await postMatchChat(matchId, trimmed, clientMessageId);
      mergeMessages([saved], false);
      setText('');
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to send message right now.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="surface-card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between border-b border-pitch-700/70 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-pulse-400" />
          <h3 className="font-display text-sm font-semibold text-zinc-100">Live Fan Chat</h3>
        </div>
        <span className="text-[11px] text-zinc-500">5 msgs / 10s · Live WebSocket</span>
      </div>

      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void handleLoadOlder()}
          className="mx-auto rounded-lg border border-pitch-700 bg-pitch-950 px-3 py-1 text-xs text-zinc-300 hover:border-pulse-400/50 disabled:opacity-60"
        >
          {loadingMore ? 'Loading...' : 'Load older messages'}
        </button>
      )}

      <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
        {loading ? (
          <LoadingState label="Loading chat history..." />
        ) : messages.length === 0 ? (
          <EmptyState
            title="Quiet stands so far"
            description="Start the conversation for this match!"
          />
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-xl border border-pitch-800 bg-pitch-950/70 px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                  {msg.userName}
                  {msg.role === 'admin' && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-pulse-500/15 px-1.5 py-0.5 text-[10px] text-pulse-lime">
                      <Shield className="h-2.5 w-2.5" />
                      admin
                    </span>
                  )}
                </span>
                <span className="text-zinc-500">
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <p className="mt-1 break-words text-sm text-zinc-200">{msg.text}</p>
            </div>
          ))
        )}
      </div>

      {errorMessage && <ErrorState title="Chat notice" message={errorMessage} />}

      {isAuthenticated ? (
        <form onSubmit={(e) => void handleSend(e)} className="flex gap-2">
          <input
            type="text"
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your take on the match..."
            className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pulse-500 px-4 py-2 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      ) : (
        <p className="text-xs text-zinc-400">
          <Link to="/login" className="font-semibold text-pulse-400 hover:underline">
            Sign in
          </Link>{' '}
          to join the live match chat.
        </p>
      )}
    </div>
  );
}
