import { type FormEvent, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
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
  'Who is the top scorer so far?',
  'Who has taken the most wickets?',
  'What is the current run rate?',
  'What is the match status?'
] as const;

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

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await askMatch(matchId, trimmed);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question: trimmed,
          answer: response.answer,
          askedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        },
        ...prev
      ]);
      setQuestion('');
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to answer your question right now.'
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
    <div className="surface-card space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pitch-700/70 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-pulse-lime" />
          <h3 className="font-display text-sm font-semibold text-zinc-100">Ask the Match</h3>
        </div>
        <span className="text-[11px] text-zinc-500">Grounded strictly in stored match stats</span>
      </div>

      {!isAuthenticated ? (
        <p className="text-xs text-zinc-400">
          <Link to="/login" className="font-semibold text-pulse-400 hover:underline">
            Sign in
          </Link>{' '}
          to ask questions about verified live match statistics.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={submitting}
                onClick={() => void submitQuestion(sample)}
                className="rounded-full border border-pitch-700 bg-pitch-950 px-3 py-1 text-[11px] text-zinc-300 transition hover:border-pulse-400/50 hover:text-pulse-lime disabled:opacity-60"
              >
                {sample}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              maxLength={300}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about top scorer, wickets, run rate, or match status..."
              className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || question.trim().length < 3}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pulse-500 px-4 py-2 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Asking...' : 'Ask'}
            </button>
          </form>
        </div>
      )}

      {errorMessage && <ErrorState title="Ask the Match error" message={errorMessage} />}

      <div className="space-y-3">
        {history.length === 0 ? (
          <p className="py-4 text-center text-xs text-zinc-500">
            No questions asked yet. Pick a suggested prompt or ask your own above.
          </p>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="space-y-2 rounded-xl border border-pitch-800 bg-pitch-950/70 p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-200">Q: {item.question}</span>
                <span className="text-[11px] text-zinc-500">{item.askedAt}</span>
              </div>
              <p className="text-sm leading-relaxed text-pulse-lime">{item.answer}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
