import { Activity, Cpu, Database, Radio, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useApiHealth } from '../hooks/useApiHealth';
import { API_BASE_URL } from '../services/apiClient';
import { fetchReadiness, type ReadinessResult } from '../services/healthService';

export function SystemStatusPage() {
  const { loading, data, error, checkedAt, refresh } = useApiHealth();
  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(true);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const wsUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:5000/ws';

  const loadReadiness = useCallback(async () => {
    setReadinessLoading(true);
    setReadinessError(null);
    try {
      const res = await fetchReadiness();
      setReadiness(res);
    } catch (err) {
      setReadinessError(err instanceof Error ? err.message : 'Unable to fetch readiness status');
    } finally {
      setReadinessLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReadiness();
  }, [loadReadiness]);

  const handleRefreshAll = () => {
    void refresh();
    void loadReadiness();
  };

  const readyData = readiness?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-50">System Status</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Live API health, database, Redis Pub/Sub and AI provider diagnostics.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefreshAll}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-900 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-pulse-400/50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh Checks
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-6">
          <div className="mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4 text-pulse-400" />
            <h2 className="text-sm font-semibold text-zinc-100">API Health Check</h2>
          </div>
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

        <div className="surface-card p-6">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-4 w-4 text-pulse-400" />
            <h2 className="text-sm font-semibold text-zinc-100">Infrastructure Readiness</h2>
          </div>
          {readinessLoading ? (
            <LoadingState label="Checking /api/health/ready..." />
          ) : readinessError ? (
            <ErrorState
              title="Readiness check failed"
              message={readinessError}
              onRetry={() => void loadReadiness()}
            />
          ) : readyData ? (
            <dl className="space-y-2 text-xs text-zinc-300">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-400">MongoDB Atlas</dt>
                <dd className="font-mono font-semibold text-pulse-lime">
                  {readyData.database.state}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-400">Redis Pub/Sub</dt>
                <dd className="font-mono text-zinc-100">
                  {readyData.integrations.redis}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-400">Gemini (Primary AI)</dt>
                <dd className="font-mono text-zinc-100">{readyData.integrations.gemini}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-400">Groq (Backup AI)</dt>
                <dd className="font-mono text-zinc-100">{readyData.integrations.groq}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-amber-300">
              Readiness returned HTTP {readiness?.httpStatus ?? 503} (database unavailable).
            </p>
          )}
        </div>
      </div>

      {readyData?.ai && (
        <div className="surface-card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-pulse-400" />
              <h2 className="text-sm font-semibold text-zinc-100">AI Provider Telemetry</h2>
            </div>
            <span className="font-mono text-xs text-zinc-400">
              Fallbacks: {readyData.ai.totalFallbacks} · Queue: {readyData.ai.commentaryQueueDepth}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {(['gemini', 'groq'] as const).map((providerKey) => {
              const p = readyData.ai!.providers[providerKey];
              return (
                <div
                  key={providerKey}
                  className="rounded-xl border border-pitch-700/80 bg-pitch-850 p-4 text-xs"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold uppercase tracking-wider text-zinc-100">
                      {p.provider}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                        p.circuitState === 'CLOSED'
                          ? 'bg-pulse-500/15 text-pulse-lime'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {p.circuitState}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-zinc-400">
                    <div>
                      <p>RPM / RPD</p>
                      <p className="font-mono text-zinc-100">
                        {p.rpm} / {p.rpd}
                      </p>
                    </div>
                    <div>
                      <p>Success / Fail</p>
                      <p className="font-mono text-zinc-100">
                        {p.totalSuccesses} / {p.totalFailures}
                      </p>
                    </div>
                    <div>
                      <p>Tokens</p>
                      <p className="font-mono text-zinc-100">{p.totalTokens}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="surface-card p-6">
        <div className="mb-3 flex items-center gap-2">
          <Radio className="h-4 w-4 text-pulse-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Frontend Endpoints</h2>
        </div>
        <dl className="space-y-2 text-xs text-zinc-400">
          <div className="flex flex-wrap justify-between gap-2">
            <dt>VITE_API_URL</dt>
            <dd className="break-all font-mono text-zinc-200">{API_BASE_URL}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt>VITE_WS_URL</dt>
            <dd className="break-all font-mono text-zinc-200">{wsUrl}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
