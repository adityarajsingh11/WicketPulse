// import { type FormEvent, useCallback, useEffect, useState } from 'react';
// import { MessageSquare, Send, Shield } from 'lucide-react';
// import { Link } from 'react-router-dom';
// import type { ChatMessage } from '@shared/types';
// import { EmptyState } from './EmptyState';
// import { ErrorState } from './ErrorState';
// import { LoadingState } from './LoadingState';
// import { useAuth } from '../context/AuthContext';
// import { isNormalizedApiError } from '../services/apiClient';
// import { fetchMatchChatHistory, postMatchChat } from '../services/communityService';

// export interface MatchChatPanelProps {
//   matchId: string;
//   incomingMessages: ChatMessage[];
// }

// export function MatchChatPanel({ matchId, incomingMessages }: MatchChatPanelProps) {
//   const { isAuthenticated } = useAuth();
//   const [messages, setMessages] = useState<ChatMessage[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [loadingMore, setLoadingMore] = useState(false);
//   const [hasMore, setHasMore] = useState(false);
//   const [nextCursor, setNextCursor] = useState<string | null>(null);
//   const [text, setText] = useState('');
//   const [sending, setSending] = useState(false);
//   const [errorMessage, setErrorMessage] = useState<string | null>(null);

//   const mergeMessages = useCallback((incoming: ChatMessage[], prepend = false) => {
//     setMessages((prev) => {
//       const map = new Map<string, ChatMessage>();
//       const source = prepend ? [...incoming, ...prev] : [...prev, ...incoming];
//       for (const m of source) {
//         map.set(m.id, m);
//       }
//       return [...map.values()].sort(
//         (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
//       );
//     });
//   }, []);

//   const loadInitial = useCallback(async () => {
//     setLoading(true);
//     setErrorMessage(null);
//     try {
//       const history = await fetchMatchChatHistory(matchId, 30);
//       setMessages(history.messages);
//       setHasMore(history.hasMore);
//       setNextCursor(history.nextCursor);
//     } catch (err: unknown) {
//       setErrorMessage(isNormalizedApiError(err) ? err.message : 'Unable to load chat history.');
//     } finally {
//       setLoading(false);
//     }
//   }, [matchId]);

//   useEffect(() => {
//     void loadInitial();
//   }, [loadInitial]);

//   useEffect(() => {
//     if (incomingMessages.length > 0) {
//       mergeMessages(incomingMessages, false);
//     }
//   }, [incomingMessages, mergeMessages]);

//   async function handleLoadOlder(): Promise<void> {
//     if (!nextCursor) return;
//     setLoadingMore(true);
//     try {
//       const history = await fetchMatchChatHistory(matchId, 30, nextCursor);
//       mergeMessages(history.messages, true);
//       setHasMore(history.hasMore);
//       setNextCursor(history.nextCursor);
//     } catch (err: unknown) {
//       setErrorMessage(
//         isNormalizedApiError(err) ? err.message : 'Unable to load earlier messages.'
//       );
//     } finally {
//       setLoadingMore(false);
//     }
//   }

//   async function handleSend(event: FormEvent<HTMLFormElement>): Promise<void> {
//     event.preventDefault();
//     const trimmed = text.trim();
//     if (!trimmed) return;

//     setSending(true);
//     setErrorMessage(null);
//     const clientMessageId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

//     try {
//       const saved = await postMatchChat(matchId, trimmed, clientMessageId);
//       mergeMessages([saved], false);
//       setText('');
//     } catch (err: unknown) {
//       setErrorMessage(
//         isNormalizedApiError(err) ? err.message : 'Unable to send message right now.'
//       );
//     } finally {
//       setSending(false);
//     }
//   }

//   return (
//     <div className="surface-card flex flex-col gap-4 p-5">
//       <div className="flex items-center justify-between border-b border-pitch-700/70 pb-3">
//         <div className="flex items-center gap-2">
//           <MessageSquare className="h-4 w-4 text-pulse-400" />
//           <h3 className="font-display text-sm font-semibold text-zinc-100">Live Fan Chat</h3>
//         </div>
//         <span className="text-[11px] text-zinc-500">5 msgs / 10s · Live WebSocket</span>
//       </div>

//       {hasMore && (
//         <button
//           type="button"
//           disabled={loadingMore}
//           onClick={() => void handleLoadOlder()}
//           className="mx-auto rounded-lg border border-pitch-700 bg-pitch-950 px-3 py-1 text-xs text-zinc-300 hover:border-pulse-400/50 disabled:opacity-60"
//         >
//           {loadingMore ? 'Loading...' : 'Load older messages'}
//         </button>
//       )}

//       <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
//         {loading ? (
//           <LoadingState label="Loading chat history..." />
//         ) : messages.length === 0 ? (
//           <EmptyState
//             title="Quiet stands so far"
//             description="Start the conversation for this match!"
//           />
//         ) : (
//           messages.map((msg) => (
//             <div
//               key={msg.id}
//               className="rounded-xl border border-pitch-800 bg-pitch-950/70 px-3.5 py-2.5"
//             >
//               <div className="flex items-center justify-between gap-2 text-[11px]">
//                 <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
//                   {msg.userName}
//                   {msg.role === 'admin' && (
//                     <span className="inline-flex items-center gap-0.5 rounded bg-pulse-500/15 px-1.5 py-0.5 text-[10px] text-pulse-lime">
//                       <Shield className="h-2.5 w-2.5" />
//                       admin
//                     </span>
//                   )}
//                 </span>
//                 <span className="text-zinc-500">
//                   {new Date(msg.createdAt).toLocaleTimeString([], {
//                     hour: '2-digit',
//                     minute: '2-digit'
//                   })}
//                 </span>
//               </div>
//               <p className="mt-1 break-words text-sm text-zinc-200">{msg.text}</p>
//             </div>
//           ))
//         )}
//       </div>

//       {errorMessage && <ErrorState title="Chat notice" message={errorMessage} />}

//       {isAuthenticated ? (
//         <form onSubmit={(e) => void handleSend(e)} className="flex gap-2">
//           <input
//             type="text"
//             maxLength={300}
//             value={text}
//             onChange={(e) => setText(e.target.value)}
//             placeholder="Share your take on the match..."
//             className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
//           />
//           <button
//             type="submit"
//             disabled={sending || !text.trim()}
//             className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pulse-500 px-4 py-2 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
//           >
//             <Send className="h-4 w-4" />
//             Send
//           </button>
//         </form>
//       ) : (
//         <p className="text-xs text-zinc-400">
//           <Link to="/login" className="font-semibold text-pulse-400 hover:underline">
//             Sign in
//           </Link>{' '}
//           to join the live match chat.
//         </p>
//       )}
//     </div>
//   );
// }



import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MessageSquare,
  Send,
  Shield,
  RefreshCw,
  Radio,
  CalendarDays,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import type { ChatMessage } from '@shared/types';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { useAuth } from '../context/AuthContext';
import { isNormalizedApiError } from '../services/apiClient';
import {
  fetchMatchChatHistory,
  postMatchChat,
} from '../services/communityService';

export interface MatchChatPanelProps {
  matchId: string;
  incomingMessages: ChatMessage[];
}

interface MessageGroup {
  dateKey: string;
  dateLabel: string;
  messages: ChatMessage[];
}

function getDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatMessageTime(dateString: string): string {
  return new Date(dateString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MatchChatPanel({
  matchId,
  incomingMessages,
}: MatchChatPanelProps) {
  const { isAuthenticated, user } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mergeMessages = useCallback(
    (incoming: ChatMessage[], prepend = false) => {
      setMessages((prev) => {
        const map = new Map<string, ChatMessage>();

        const source = prepend
          ? [...incoming, ...prev]
          : [...prev, ...incoming];

        for (const message of source) {
          map.set(message.id, message);
        }

        return [...map.values()].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
        );
      });
    },
    []
  );

  const groupedMessages = useMemo<MessageGroup[]>(() => {
    const groups = new Map<string, MessageGroup>();

    for (const message of messages) {
      const date = new Date(message.createdAt);
      const dateKey = getDateKey(date);

      if (!groups.has(dateKey)) {
        groups.set(dateKey, {
          dateKey,
          dateLabel: formatDateLabel(date),
          messages: [],
        });
      }

      groups.get(dateKey)!.messages.push(message);
    }

    return [...groups.values()];
  }, [messages]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const history = await fetchMatchChatHistory(matchId, 30);

      setMessages(history.messages);
      setHasMore(history.hasMore);
      setNextCursor(history.nextCursor);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to load chat history.'
      );
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (incomingMessages.length > 0) {
      mergeMessages(incomingMessages);
    }
  }, [incomingMessages, mergeMessages]);

  async function handleLoadOlder(): Promise<void> {
    if (!nextCursor || loadingMore) return;

    setLoadingMore(true);
    setErrorMessage(null);

    try {
      const history = await fetchMatchChatHistory(
        matchId,
        30,
        nextCursor
      );

      mergeMessages(history.messages, true);
      setHasMore(history.hasMore);
      setNextCursor(history.nextCursor);
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to load earlier messages.'
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSend(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();

    const trimmed = text.trim();

    if (!trimmed || sending) return;

    setSending(true);
    setErrorMessage(null);

    const clientMessageId = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    try {
      const saved = await postMatchChat(
        matchId,
        trimmed,
        clientMessageId
      );

      mergeMessages([saved]);
      setText('');
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to send message right now.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
    >
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MessageSquare className="h-5 w-5" />
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Live Fan Chat
            </h3>

            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
              Connect with fellow cricket fans
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5">
          <Radio className="h-3.5 w-3.5 text-emerald-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Live WebSocket
          </span>
        </div>
      </div>

      {/* LOAD OLDER */}
      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void handleLoadOlder()}
          className="mx-auto inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 transition-all duration-200 hover:border-emerald-500/40 hover:bg-emerald-500/5 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-zinc-300 dark:hover:text-emerald-400"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingMore ? 'animate-spin' : ''
              }`}
          />
          {loadingMore ? 'Loading...' : 'Load older messages'}
        </button>
      )}

      {/* CHAT MESSAGES */}
      <div className="chat-scrollbar-hidden max-h-96 min-h-40 space-y-5 overflow-y-auto overscroll-contain">
        {loading ? (
          <LoadingState label="Loading chat history..." />
        ) : messages.length === 0 ? (
          <EmptyState
            title="Quiet stands so far"
            description="Start the conversation for this match!"
          />
        ) : (
          <AnimatePresence initial={false}>
            {groupedMessages.map((group) => (
              <motion.section
                key={group.dateKey}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="space-y-4"
              >
                {/* DATE SEPARATOR */}
                <div className="flex items-center gap-3 py-1">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />

                  <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800/80">
                    <CalendarDays className="h-3 w-3 text-emerald-500" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-300">
                      {group.dateLabel}
                    </span>
                  </div>

                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                {/* DATE MESSAGES */}
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {group.messages.map((msg) => {
                      const isOwnMessage =
                        Boolean(user?.id) && msg.userId === user?.id;

                      return (
                        <motion.article
                          key={msg.id}
                          initial={{
                            opacity: 0,
                            y: 10,
                            scale: 0.99,
                          }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            scale: 1,
                          }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{
                            duration: 0.25,
                            ease: 'easeOut',
                          }}
                          className={`flex w-full ${isOwnMessage
                              ? 'justify-end'
                              : 'justify-start'
                            }`}
                        >
                          <div
                            className={`group w-fit max-w-[85%] border px-3.5 py-2.5 shadow-sm transition-all duration-200 ${isOwnMessage
                                ? 'rounded-[18px] rounded-tr-sm border-emerald-200 bg-emerald-100 hover:bg-emerald-50 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:hover:bg-emerald-950/80'
                                : 'rounded-[18px] rounded-tl-sm border-slate-200 bg-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-800/80'
                              }`}
                          >
                            {/* USER NAME */}
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs font-bold ${isOwnMessage
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : 'text-slate-800 dark:text-zinc-200'
                                  }`}
                              >
                                {isOwnMessage ? 'You' : msg.userName}
                              </span>

                              {msg.role === 'admin' && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                                  <Shield className="h-3 w-3" />
                                  ADMIN
                                </span>
                              )}
                            </div>

                            {/* MESSAGE TEXT */}
                            <p
                              className={`break-words text-sm leading-relaxed ${isOwnMessage
                                  ? 'text-emerald-950 dark:text-emerald-100'
                                  : 'text-slate-700 dark:text-zinc-300'
                                }`}
                            >
                              {msg.text}
                            </p>

                            {/* TIME */}
                            <div className="mt-1 flex justify-end">
                              <span
                                className={`text-[10px] font-medium tabular-nums ${isOwnMessage
                                    ? 'text-emerald-700/70 dark:text-emerald-400/70'
                                    : 'text-slate-400 dark:text-zinc-500'
                                  }`}
                              >
                                {formatMessageTime(msg.createdAt)}
                              </span>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </motion.section>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* ERROR */}
      {errorMessage && (
        <ErrorState
          title="Chat notice"
          message={errorMessage}
        />
      )}

      {/* MESSAGE INPUT */}
      {isAuthenticated ? (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 transition-colors duration-200 focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950">
            <input
              type="text"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Share your take on the match..."
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-zinc-100 dark:placeholder:text-zinc-600"
            />

            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-all duration-200 hover:bg-emerald-400 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending...' : 'Send'}
            </button>
          </div>

          <div className="mt-2 flex justify-end">
            <span className="text-[10px] text-slate-400 dark:text-zinc-500">
              {text.length}/300 characters
            </span>
          </div>
        </form>
      ) : (
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            <Link
              to="/login"
              className="font-bold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Sign in
            </Link>{' '}
            to join the live match chat.
          </p>
        </div>
      )}
    </motion.div>
  );
}
