import { RefreshCw } from 'lucide-react';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useApiHealth } from '../hooks/useApiHealth';
import { API_BASE_URL } from '../services/apiClient';

export function SystemStatusPage() {
  const { loading, data, error, checkedAt, refresh } = useApiHealth();
  const wsUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:5000/ws';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-50">System Status</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Phase 1 frontend-to-backend connectivity diagnostics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-900 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-pulse-400/50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh Check
        </button>
      </div>

      <div className="surface-card p-6">
        <h2 className="mb-3 text-sm font-semibold text-zinc-100">API Health Check</h2>
        {loading ? (
          <LoadingState label="Checking /api/health..." />
        ) : error ? (
          <ErrorState
            title="Health endpoint error"
            message={error.message}
            onRetry={() => void refresh()}
          />
        ) : (
          <div className="space-y-2 text-sm text-zinc-300">
            <p>
              Endpoint: <code className="text-zinc-100">{API_BASE_URL}/health</code>
            </p>
            <p>
              Status:{' '}
              <span className="font-semibold text-pulse-lime">
                {data?.status === 'ok' ? 'OK' : 'Unexpected response'}
              </span>
            </p>
            <p>
              Payload:{' '}
              <code className="rounded bg-pitch-950 px-2 py-0.5 text-pulse-400">
                {JSON.stringify(data)}
              </code>
            </p>
            {checkedAt && <p className="text-xs text-zinc-500">Last checked: {checkedAt}</p>}
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="surface-card p-6">
          <h2 className="text-sm font-semibold text-zinc-100">Frontend Configuration</h2>
          <dl className="mt-3 space-y-2 text-xs text-zinc-400">
            <div className="flex justify-between gap-4">
              <dt>VITE_API_URL</dt>
              <dd className="truncate font-mono text-zinc-200">{API_BASE_URL}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>VITE_WS_URL (Phase 4)</dt>
              <dd className="truncate font-mono text-zinc-200">{wsUrl}</dd>
            </div>
          </dl>
        </div>

        <div className="surface-card p-6">
          <h2 className="text-sm font-semibold text-zinc-100">Deferred Integrations</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-zinc-400">
            <li>Authentication (fan / admin JWT) — Phase 2</li>
            <li>Cricket Engine &amp; 5-Over Demo Simulator — Phase 3</li>
            <li>Native WebSocket &amp; Redis Pub/Sub — Phase 4</li>
            <li>Predictions, Leaderboard &amp; Chat Moderation — Phase 5</li>
            <li>Gemini / Groq Commentary &amp; Ask the Match — Phase 6</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
