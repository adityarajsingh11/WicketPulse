import { type FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock3,
  MessageCircle,
  Send,
  Sparkles,
  UserRound,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { ErrorState } from './ErrorState';
import { useAuth } from '../context/AuthContext';
import { askMatch } from '../services/aiService';
import { isNormalizedApiError } from '../services/apiClient';

interface QaEntry {
  id: string;
  question: string;
  answer: string;
  askedAt: string;
}

const SUGGESTED_QUESTIONS = [
  {
    label: 'Top Scorer',
    question: 'Who is the top scorer so far?',
    icon: UserRound,
  },
  {
    label: 'Most Wickets',
    question: 'Who has taken the most wickets?',
    icon: Zap,
  },
  {
    label: 'Run Rate',
    question: 'What is the current run rate?',
    icon: ArrowUpRight,
  },
  {
    label: 'Match Status',
    question: 'What is the match status?',
    icon: ActivityIcon,
  },
] as const;

const cardClass =
  'rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-pitch-700/80 dark:bg-pitch-900/80';

const inputClass =
  'min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 dark:border-pitch-700 dark:bg-pitch-950 dark:text-white dark:placeholder:text-zinc-600 dark:focus:border-pulse-400';

function ActivityIcon({ className }: { className?: string }) {
  return <MessageCircle className={className} />;
}

export interface AskMatchPanelProps {
  matchId: string;
}

export function AskMatchPanel({ matchId }: AskMatchPanelProps) {
  const { isAuthenticated } = useAuth();

  const [question, setQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<QaEntry[]>([]);

  async function submitQuestion(text: string): Promise<void> {
    const trimmed = text.trim();

    if (trimmed.length < 3) {
      setErrorMessage('Please enter a question with at least 3 characters.');
      return;
    }

    if (submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await askMatch(matchId, trimmed);

      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question: trimmed,
          answer: response.answer,
          askedAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
        ...prev,
      ]);

      setQuestion('');
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to answer your question right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void submitQuestion(question);
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${cardClass} overflow-hidden`}
    >
      {/* HEADER */}
      <div className="relative overflow-hidden border-b border-zinc-200 bg-gradient-to-r from-emerald-50 to-white p-5 dark:border-pitch-700 dark:from-emerald-500/10 dark:to-pitch-900 sm:p-6">
        <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
              <Sparkles className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                Ask the Match
              </h3>

              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Your AI-powered cricket assistant
              </p>
            </div>
          </div>

          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              AI ASSISTANT
            </span>
          </div>
        </div>

        <div className="relative mt-4 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          Answers grounded strictly in stored match statistics.
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {/* AUTHENTICATION */}
        {!isAuthenticated ? (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 text-center dark:border-pitch-700 dark:bg-pitch-950/60">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
              <MessageCircle className="h-5 w-5" />
            </div>

            <p className="text-sm font-semibold text-zinc-900 dark:text-white">
              Join the conversation
            </p>

            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Sign in to ask questions about verified live match statistics.
            </p>

            <Link
              to="/login"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 dark:bg-pulse-500 dark:text-pitch-950 dark:hover:bg-pulse-400"
            >
              Sign in to continue
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <>
            {/* SUGGESTIONS */}
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Suggested Questions
                  </h4>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Choose a question to get started
                  </p>
                </div>

                <Sparkles className="h-4 w-4 text-emerald-500" />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((sample, index) => {
                  const Icon = sample.icon;

                  return (
                    <motion.button
                      key={sample.question}
                      type="button"
                      disabled={submitting}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      onClick={() => void submitQuestion(sample.question)}
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 text-left transition hover:border-emerald-400/60 hover:bg-emerald-50/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-pitch-700 dark:bg-pitch-950/50 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/5"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 transition group-hover:bg-emerald-500/15 dark:text-pulse-400">
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          {sample.label}
                        </p>

                        <p className="mt-0.5 text-xs font-medium leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {sample.question}
                        </p>
                      </div>

                      <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 transition group-hover:text-emerald-500" />
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* QUESTION INPUT */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="ask-match-question"
                  className="text-xs font-bold text-zinc-700 dark:text-zinc-300"
                >
                  Ask your own question
                </label>

                <span className="text-[10px] text-zinc-400">
                  {question.length}/300
                </span>
              </div>

              <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                  id="ask-match-question"
                  type="text"
                  maxLength={300}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  disabled={submitting}
                  placeholder="Ask about scores, wickets, run rate..."
                  className={inputClass}
                />

                <button
                  type="submit"
                  disabled={submitting || question.trim().length < 3}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/10 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-pulse-500 dark:text-pitch-950 dark:hover:bg-pulse-400"
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      <span className="hidden sm:inline">Asking</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Ask</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </>
        )}

        {/* ERROR */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              <ErrorState
                title="Ask the Match error"
                message={errorMessage}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* LOADING */}
        {submitting && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
              <Sparkles className="h-4 w-4 animate-pulse" />
            </div>

            <div>
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Analyzing match statistics...
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Preparing your answer
              </p>
            </div>
          </div>
        )}

        {/* ANSWER HISTORY */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-pitch-700">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-pulse-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                Conversation
              </h4>
            </div>

            <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[10px] font-semibold text-zinc-500 dark:bg-pitch-950 dark:text-zinc-400">
              {history.length} {history.length === 1 ? 'Question' : 'Questions'}
            </span>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 px-4 py-8 text-center dark:border-pitch-700 dark:bg-pitch-950/40">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
                <Bot className="h-5 w-5" />
              </div>

              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                No questions yet
              </p>

              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-zinc-500">
                Your match conversation will appear here. Ask your first
                question to get started.
              </p>
            </div>
          ) : (
            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {history.map((item) => (
                  <motion.article
                    key={item.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/80 dark:border-pitch-700 dark:bg-pitch-950/60"
                  >
                    {/* QUESTION */}
                    <div className="flex items-start gap-3 border-b border-zinc-200 p-3.5 dark:border-pitch-700">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-200 text-zinc-600 dark:bg-pitch-800 dark:text-zinc-300">
                        <UserRound className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Your question
                          </span>

                          <span className="flex items-center gap-1 text-[10px] text-zinc-400">
                            <Clock3 className="h-3 w-3" />
                            {item.askedAt}
                          </span>
                        </div>

                        <p className="break-words text-sm font-medium leading-relaxed text-zinc-800 dark:text-zinc-200">
                          {item.question}
                        </p>
                      </div>
                    </div>

                    {/* AI ANSWER */}
                    <div className="flex items-start gap-3 p-3.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
                        <Sparkles className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-pulse-400">
                            WicketPulse AI
                          </span>
                        </div>

                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {item.answer}
                        </p>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
}
