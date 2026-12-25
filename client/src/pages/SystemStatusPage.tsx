// import { Activity, Cpu, Database, Radio, RefreshCw } from 'lucide-react';
// import { useCallback, useEffect, useState } from 'react';
// import { ErrorState } from '../components/ErrorState';
// import { LoadingState } from '../components/LoadingState';
// import { useApiHealth } from '../hooks/useApiHealth';
// import { API_BASE_URL } from '../services/apiClient';
// import { fetchReadiness, type ReadinessResult } from '../services/healthService';

// export function SystemStatusPage() {
//   const { loading, data, error, checkedAt, refresh } = useApiHealth();
//   const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
//   const [readinessLoading, setReadinessLoading] = useState(true);
//   const [readinessError, setReadinessError] = useState<string | null>(null);
//   const wsUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:5000/ws';

//   const loadReadiness = useCallback(async () => {
//     setReadinessLoading(true);
//     setReadinessError(null);
//     try {
//       const res = await fetchReadiness();
//       setReadiness(res);
//     } catch (err) {
//       setReadinessError(err instanceof Error ? err.message : 'Unable to fetch readiness status');
//     } finally {
//       setReadinessLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     void loadReadiness();
//   }, [loadReadiness]);

//   const handleRefreshAll = () => {
//     void refresh();
//     void loadReadiness();
//   };

//   const readyData = readiness?.data;

//   return (
//     <div className="space-y-6">
//       <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
//         <div>
//           <h1 className="font-display text-2xl font-bold text-zinc-50">System Status</h1>
//           <p className="mt-1 text-sm text-zinc-400">
//             Live API health, database, Redis Pub/Sub and AI provider diagnostics.
//           </p>
//         </div>
//         <button
//           type="button"
//           onClick={handleRefreshAll}
//           className="inline-flex w-fit items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-900 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-pulse-400/50"
//         >
//           <RefreshCw className="h-4 w-4" />
//           Refresh Checks
//         </button>
//       </div>

//       <div className="grid gap-4 lg:grid-cols-2">
//         <div className="surface-card p-6">
//           <div className="mb-3 flex items-center gap-2">
//             <Activity className="h-4 w-4 text-pulse-400" />
//             <h2 className="text-sm font-semibold text-zinc-100">API Health Check</h2>
//           </div>
//           {loading ? (
//             <LoadingState label="Checking /api/health..." />
//           ) : error ? (
//             <ErrorState
//               title="Health endpoint error"
//               message={error.message}
//               onRetry={() => void refresh()}
//             />
//           ) : (
//             <div className="space-y-2 text-sm text-zinc-300">
//               <p>
//                 Endpoint: <code className="text-zinc-100">{API_BASE_URL}/health</code>
//               </p>
//               <p>
//                 Status:{' '}
//                 <span className="font-semibold text-pulse-lime">
//                   {data?.status === 'ok' ? 'OK' : 'Unexpected response'}
//                 </span>
//               </p>
//               <p>
//                 Payload:{' '}
//                 <code className="rounded bg-pitch-950 px-2 py-0.5 text-pulse-400">
//                   {JSON.stringify(data)}
//                 </code>
//               </p>
//               {checkedAt && <p className="text-xs text-zinc-500">Last checked: {checkedAt}</p>}
//             </div>
//           )}
//         </div>

//         <div className="surface-card p-6">
//           <div className="mb-3 flex items-center gap-2">
//             <Database className="h-4 w-4 text-pulse-400" />
//             <h2 className="text-sm font-semibold text-zinc-100">Infrastructure Readiness</h2>
//           </div>
//           {readinessLoading ? (
//             <LoadingState label="Checking /api/health/ready..." />
//           ) : readinessError ? (
//             <ErrorState
//               title="Readiness check failed"
//               message={readinessError}
//               onRetry={() => void loadReadiness()}
//             />
//           ) : readyData ? (
//             <dl className="space-y-2 text-xs text-zinc-300">
//               <div className="flex items-center justify-between gap-4">
//                 <dt className="text-zinc-400">MongoDB Atlas</dt>
//                 <dd className="font-mono font-semibold text-pulse-lime">
//                   {readyData.database.state}
//                 </dd>
//               </div>
//               <div className="flex items-center justify-between gap-4">
//                 <dt className="text-zinc-400">Redis Pub/Sub</dt>
//                 <dd className="font-mono text-zinc-100">
//                   {readyData.integrations.redis}
//                 </dd>
//               </div>
//               <div className="flex items-center justify-between gap-4">
//                 <dt className="text-zinc-400">Gemini (Primary AI)</dt>
//                 <dd className="font-mono text-zinc-100">{readyData.integrations.gemini}</dd>
//               </div>
//               <div className="flex items-center justify-between gap-4">
//                 <dt className="text-zinc-400">Groq (Backup AI)</dt>
//                 <dd className="font-mono text-zinc-100">{readyData.integrations.groq}</dd>
//               </div>
//             </dl>
//           ) : (
//             <p className="text-xs text-amber-300">
//               Readiness returned HTTP {readiness?.httpStatus ?? 503} (database unavailable).
//             </p>
//           )}
//         </div>
//       </div>

//       {readyData?.ai && (
//         <div className="surface-card p-6">
//           <div className="mb-4 flex items-center justify-between gap-2">
//             <div className="flex items-center gap-2">
//               <Cpu className="h-4 w-4 text-pulse-400" />
//               <h2 className="text-sm font-semibold text-zinc-100">AI Provider Telemetry</h2>
//             </div>
//             <span className="font-mono text-xs text-zinc-400">
//               Fallbacks: {readyData.ai.totalFallbacks} · Queue: {readyData.ai.commentaryQueueDepth}
//             </span>
//           </div>
//           <div className="grid gap-4 sm:grid-cols-2">
//             {(['gemini', 'groq'] as const).map((providerKey) => {
//               const p = readyData.ai!.providers[providerKey];
//               return (
//                 <div
//                   key={providerKey}
//                   className="rounded-xl border border-pitch-700/80 bg-pitch-850 p-4 text-xs"
//                 >
//                   <div className="mb-2 flex items-center justify-between">
//                     <span className="font-semibold uppercase tracking-wider text-zinc-100">
//                       {p.provider}
//                     </span>
//                     <span
//                       className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
//                         p.circuitState === 'CLOSED'
//                           ? 'bg-pulse-500/15 text-pulse-lime'
//                           : 'bg-amber-500/15 text-amber-300'
//                       }`}
//                     >
//                       {p.circuitState}
//                     </span>
//                   </div>
//                   <div className="grid grid-cols-3 gap-2 text-zinc-400">
//                     <div>
//                       <p>RPM / RPD</p>
//                       <p className="font-mono text-zinc-100">
//                         {p.rpm} / {p.rpd}
//                       </p>
//                     </div>
//                     <div>
//                       <p>Success / Fail</p>
//                       <p className="font-mono text-zinc-100">
//                         {p.totalSuccesses} / {p.totalFailures}
//                       </p>
//                     </div>
//                     <div>
//                       <p>Tokens</p>
//                       <p className="font-mono text-zinc-100">{p.totalTokens}</p>
//                     </div>
//                   </div>
//                 </div>
//               );
//             })}
//           </div>
//         </div>
//       )}

//       <div className="surface-card p-6">
//         <div className="mb-3 flex items-center gap-2">
//           <Radio className="h-4 w-4 text-pulse-400" />
//           <h2 className="text-sm font-semibold text-zinc-100">Frontend Endpoints</h2>
//         </div>
//         <dl className="space-y-2 text-xs text-zinc-400">
//           <div className="flex flex-wrap justify-between gap-2">
//             <dt>VITE_API_URL</dt>
//             <dd className="break-all font-mono text-zinc-200">{API_BASE_URL}</dd>
//           </div>
//           <div className="flex flex-wrap justify-between gap-2">
//             <dt>VITE_WS_URL</dt>
//             <dd className="break-all font-mono text-zinc-200">{wsUrl}</dd>
//           </div>
//         </dl>
//       </div>
//     </div>
//   );
// }



import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';

import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useApiHealth } from '../hooks/useApiHealth';
import { API_BASE_URL } from '../services/apiClient';
import { fetchReadiness, type ReadinessResult } from '../services/healthService';

const cardClass =
  'rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-pitch-700/80 dark:bg-pitch-900/80';

const sectionTitleClass =
  'text-sm font-bold text-zinc-900 dark:text-zinc-100';

function getStatusStyle(status: string) {
  const value = status.toUpperCase();

  if (
    value === 'OK' ||
    value === 'CONNECTED' ||
    value === 'READY' ||
    value === 'CLOSED' ||
    value === 'AVAILABLE'
  ) {
    return {
      color:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
      icon: CheckCircle2,
    };
  }

  if (
    value === 'DISCONNECTED' ||
    value === 'ERROR' ||
    value === 'FAILED' ||
    value === 'UNAVAILABLE' ||
    value === 'OPEN'
  ) {
    return {
      color:
        'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400',
      icon: XCircle,
    };
  }

  return {
    color:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400',
    icon: AlertCircle,
  };
}

function StatusPill({ status }: { status: string }) {
  const config = getStatusStyle(status);
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${config.color}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {status}
    </span>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Activity;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
        <Icon className="h-5 w-5" />
      </div>

      <div>
        <h2 className={sectionTitleClass}>{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  description,
}: {
  label: string;
  value: string | number;
  icon: typeof Activity;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-pitch-700 dark:bg-pitch-950/60">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {label}
        </p>
        <Icon className="h-4 w-4 text-emerald-600 dark:text-pulse-400" />
      </div>

      <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
        {value}
      </p>

      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-500">
        {description}
      </p>
    </div>
  );
}

function InfrastructureRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 py-3 last:border-0 dark:border-pitch-800">
      <span className="text-sm text-zinc-600 dark:text-zinc-400">
        {label}
      </span>
      <StatusPill status={value} />
    </div>
  );
}

export function SystemStatusPage() {
  const { loading, data, error, checkedAt, refresh } = useApiHealth();

  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(true);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const wsUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:5000/ws';

  const loadReadiness = useCallback(async () => {
    setReadinessLoading(true);
    setReadinessError(null);

    try {
      const res = await fetchReadiness();
      setReadiness(res);
    } catch (err) {
      setReadinessError(
        err instanceof Error
          ? err.message
          : 'Unable to fetch readiness status',
      );
    } finally {
      setReadinessLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReadiness();
  }, [loadReadiness]);

  const handleRefreshAll = async () => {
    setRefreshing(true);

    try {
      await Promise.all([refresh(), loadReadiness()]);
    } finally {
      setRefreshing(false);
    }
  };

  const readyData = readiness?.data;

  const apiStatus = error
    ? 'ERROR'
    : loading
      ? 'CHECKING'
      : data?.status === 'ok'
        ? 'OPERATIONAL'
        : 'UNKNOWN';

  const infrastructureItems = readyData
    ? [
      {
        label: 'MongoDB Atlas',
        value: readyData.database.state,
      },
      {
        label: 'Redis Pub/Sub',
        value: readyData.integrations.redis,
      },
      {
        label: 'Gemini · Primary AI',
        value: readyData.integrations.gemini,
      },
      {
        label: 'Groq · Backup AI',
        value: readyData.integrations.groq,
      },
    ]
    : [];

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-pitch-700 dark:bg-pitch-900 sm:p-7"
      >
        <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-pulse-400">
              <Activity className="h-3.5 w-3.5" />
              Platform Monitoring
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
              System Status
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              Monitor API health, infrastructure readiness and AI provider
              telemetry from one place.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/15 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-pulse-500 dark:text-pitch-950 dark:hover:bg-pulse-400"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
            {refreshing ? 'Refreshing...' : 'Refresh Checks'}
          </button>
        </div>
      </motion.div>

      {/* Overview */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="API Status"
          value={apiStatus}
          icon={Activity}
          description="Backend health endpoint"
        />

        <MetricCard
          label="Database"
          value={
            readinessLoading
              ? 'Checking'
              : readyData?.database.state ?? 'Unknown'
          }
          icon={Database}
          description="MongoDB infrastructure"
        />

        <MetricCard
          label="AI Providers"
          value={readyData?.ai ? '2 Providers' : 'Monitoring'}
          icon={Cpu}
          description="Gemini and Groq telemetry"
        />

        <MetricCard
          label="WebSocket"
          value="Configured"
          icon={Radio}
          description="Frontend connection endpoint"
        />
      </div>

      {/* API Health + Infrastructure */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* API Health */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className={cardClass}
        >
          <SectionHeading
            icon={Activity}
            title="API Health Check"
            description="Live response from the backend health endpoint."
          />

          {loading ? (
            <LoadingState label="Checking /api/health..." />
          ) : error ? (
            <ErrorState
              title="Health endpoint error"
              message={error.message}
              onRetry={() => void refresh()}
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-pitch-700 dark:bg-pitch-950/60">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Service availability
                  </span>
                  <StatusPill
                    status={data?.status === 'ok' ? 'OPERATIONAL' : 'UNKNOWN'}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
                    <Server className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-900 dark:text-white">
                      WicketPulse API
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Backend service health
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Endpoint
                </p>
                <code className="block break-all rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-700 dark:border-pitch-700 dark:bg-pitch-950 dark:text-emerald-400">
                  {API_BASE_URL}/health
                </code>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Response payload
                </p>
                <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-700 dark:border-pitch-700 dark:bg-pitch-950 dark:text-zinc-300">
                  {JSON.stringify(data, null, 2)}
                </pre>
              </div>

              {checkedAt && (
                <p className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-500">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Last checked: {checkedAt}
                </p>
              )}
            </div>
          )}
        </motion.section>

        {/* Infrastructure */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={cardClass}
        >
          <SectionHeading
            icon={Database}
            title="Infrastructure Readiness"
            description="Database and external service integration status."
          />

          {readinessLoading ? (
            <LoadingState label="Checking /api/health/ready..." />
          ) : readinessError ? (
            <ErrorState
              title="Readiness check failed"
              message={readinessError}
              onRetry={() => void loadReadiness()}
            />
          ) : readyData ? (
            <>
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">
                    Readiness Report
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Infrastructure check completed
                  </p>
                </div>
              </div>

              <div>
                {infrastructureItems.map((item) => (
                  <InfrastructureRow
                    key={item.label}
                    label={item.label}
                    value={item.value}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/10">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <AlertCircle className="h-4 w-4" />
                <p className="text-sm font-semibold">
                  Infrastructure unavailable
                </p>
              </div>
              <p className="mt-2 text-xs text-amber-700/80 dark:text-amber-400/80">
                Readiness returned HTTP {readiness?.httpStatus ?? 503}.
                Database or readiness information is unavailable.
              </p>
            </div>
          )}
        </motion.section>
      </div>

      {/* AI Provider Telemetry */}
      {readyData?.ai && (
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className={cardClass}
        >
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <SectionHeading
              icon={Cpu}
              title="AI Provider Telemetry"
              description="Usage, reliability and circuit breaker diagnostics."
            />

            <div className="flex flex-wrap gap-2">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-pitch-700 dark:bg-pitch-950">
                <p className="text-[10px] text-zinc-500">Total Fallbacks</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-zinc-900 dark:text-white">
                  {readyData.ai.totalFallbacks}
                </p>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-pitch-700 dark:bg-pitch-950">
                <p className="text-[10px] text-zinc-500">Queue Depth</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-zinc-900 dark:text-white">
                  {readyData.ai.commentaryQueueDepth}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(['gemini', 'groq'] as const).map((providerKey) => {
              const provider = readyData.ai!.providers[providerKey];

              return (
                <div
                  key={providerKey}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-pitch-700 dark:bg-pitch-950/60"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-pulse-400">
                        {providerKey === 'gemini' ? (
                          <Sparkles className="h-5 w-5" />
                        ) : (
                          <Zap className="h-5 w-5" />
                        )}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                          {provider.provider}
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {providerKey === 'gemini'
                            ? 'Primary AI Provider'
                            : 'Backup AI Provider'}
                        </p>
                      </div>
                    </div>

                    <StatusPill status={provider.circuitState} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-pitch-700 dark:bg-pitch-900">
                      <p className="text-[10px] font-medium text-zinc-500">
                        RPM / RPD
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-zinc-900 dark:text-white">
                        {provider.rpm} / {provider.rpd}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-pitch-700 dark:bg-pitch-900">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Success / Fail
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-zinc-900 dark:text-white">
                        {provider.totalSuccesses} / {provider.totalFailures}
                      </p>
                    </div>

                    <div className="col-span-2 rounded-lg border border-zinc-200 bg-white p-3 dark:border-pitch-700 dark:bg-pitch-900 sm:col-span-1">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Total Tokens
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-zinc-900 dark:text-white">
                        {provider.totalTokens}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Frontend Endpoints */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className={cardClass}
      >
        <SectionHeading
          icon={Radio}
          title="Frontend Endpoints"
          description="Environment-based service URLs configured for this frontend."
        />

        <div className="space-y-3">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-pitch-700 dark:bg-pitch-950/60">
            <div className="mb-2 flex items-center gap-2">
              <Server className="h-4 w-4 text-emerald-600 dark:text-pulse-400" />
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                VITE_API_URL
              </span>
            </div>
            <code className="block break-all text-xs text-zinc-700 dark:text-emerald-400">
              {API_BASE_URL}
            </code>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-pitch-700 dark:bg-pitch-950/60">
            <div className="mb-2 flex items-center gap-2">
              <Radio className="h-4 w-4 text-emerald-600 dark:text-pulse-400" />
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                VITE_WS_URL
              </span>
            </div>
            <code className="block break-all text-xs text-zinc-700 dark:text-emerald-400">
              {wsUrl}
            </code>
          </div>
        </div>
      </motion.section>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-center gap-2 pb-2 text-center text-[11px] text-zinc-400">
        <Gauge className="h-3.5 w-3.5" />
        WicketPulse System Monitoring
        <span>·</span>
        Every Ball. Every Moment. Every Pulse.
      </div>
    </div>
  );
}
