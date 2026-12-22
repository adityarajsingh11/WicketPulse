import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  type LucideIcon,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { BRAND, ROADMAP_PHASES } from '../constants/appConfig';
import { useApiHealth } from '../hooks/useApiHealth';
import { API_BASE_URL } from '../services/apiClient';

interface PillarItem {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
}

const pillars: readonly PillarItem[] = [
  {
    icon: Radio,
    title: 'Real-Time Stream Ready',
    description:
      'Native WebSocket architecture planned at /ws?matchId=<id>&since=<seq> with ordered replay.'
  },
  {
    icon: Sparkles,
    title: 'Dual-Provider AI Design',
    description:
      'Asynchronous commentary and grounded Ask the Match with Gemini primary and Groq fallback.'
  },
  {
    icon: ShieldCheck,
    title: 'Strict Contract Foundation',
    description:
      'Validated Express foundation, security headers, CORS allowlist and Vitest contract tests.'
  }
];

export function HomePage() {
  const { loading, data, error, checkedAt, refresh } = useApiHealth();
  const isHealthy = data?.status === 'ok';

  return (
    <div className="space-y-12">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="surface-card p-8 sm:p-12"
      >
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-pulse-500/30 bg-pulse-500/10 px-3 py-1 text-xs font-medium text-pulse-lime">
            <span className="h-1.5 w-1.5 rounded-full bg-pulse-lime" />
            {BRAND.phaseLabel}
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
            {BRAND.name}
          </h1>

          <p className="text-lg font-medium text-pulse-400">{BRAND.tagline}</p>

          <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
            An AI-powered real-time cricket match centre engineered for reliable ball-by-ball
            streaming, fan predictions, moderated live chat and grounded match insights.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/status"
              className="inline-flex items-center gap-2 rounded-xl bg-pulse-500 px-4 py-2.5 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400"
            >
              View System Status
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-850 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-pulse-400/50 hover:text-zinc-50"
            >
              <RefreshCw className="h-4 w-4" />
              Ping Backend API
            </button>
          </div>
        </div>
      </motion.section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="surface-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-100">
                Backend API Connectivity
              </h2>
              <p className="text-xs text-zinc-500">GET {API_BASE_URL}/health</p>
            </div>
            {checkedAt && <span className="text-xs text-zinc-500">Checked {checkedAt}</span>}
          </div>

          {loading ? (
            <LoadingState label="Contacting WicketPulse backend..." />
          ) : error ? (
            <ErrorState
              title="Backend unreachable"
              message={error.message}
              onRetry={() => void refresh()}
            />
          ) : isHealthy ? (
            <div className="flex flex-col gap-3 rounded-xl border border-pulse-500/30 bg-pulse-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-pulse-lime" />
                <div>
                  <p className="text-sm font-semibold text-zinc-50">HTTP Service Healthy</p>
                  <p className="text-xs text-zinc-300">
                    Exact health contract verified:{' '}
                    <code className="text-pulse-lime">{JSON.stringify(data)}</code>
                  </p>
                </div>
              </div>
              <span className="w-fit rounded-md bg-pitch-950/70 px-2.5 py-1 text-xs font-medium text-pulse-400">
                200 OK
              </span>
            </div>
          ) : (
            <ErrorState
              title="Unexpected health payload"
              message={`Received: ${JSON.stringify(data)}`}
              onRetry={() => void refresh()}
            />
          )}
        </div>

        <div className="surface-card flex flex-col justify-between p-6">
          <div>
            <h2 className="mb-3 font-display text-lg font-semibold text-zinc-100">Matches Hub</h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Browse stored fixtures, sign in as a fan, or manage matches as an administrator. The
              continuous 5-over demo simulator arrives in Phase 3.
            </p>
          </div>
          <Link
            to="/matches"
            className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl border border-pulse-500/40 bg-pulse-500/10 px-3.5 py-2 text-xs font-semibold text-pulse-lime transition hover:bg-pulse-500/20"
          >
            Browse Matches
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {pillars.map(({ icon: Icon, title, description }) => (
          <div key={title} className="surface-card p-6">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-pitch-700 bg-pitch-850 text-pulse-400">
              <Icon className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{description}</p>
          </div>
        ))}
      </section>

      <section className="surface-card p-6">
        <h2 className="mb-4 font-display text-lg font-semibold text-zinc-100">
          Development Roadmap
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ROADMAP_PHASES.map((phase) => (
            <div
              key={phase.id}
              className={`rounded-xl border px-3.5 py-3 text-xs ${
                phase.status === 'done'
                  ? 'border-pulse-500/25 bg-pitch-900 text-zinc-200'
                  : phase.status === 'active'
                    ? 'border-pulse-500/40 bg-pulse-500/10 text-zinc-100'
                    : 'border-pitch-700/70 bg-pitch-950/60 text-zinc-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Phase {phase.id}</span>
                <span
                  className={
                    phase.status === 'done'
                      ? 'text-pulse-400'
                      : phase.status === 'active'
                        ? 'text-pulse-lime'
                        : 'text-zinc-500'
                  }
                >
                  {phase.status === 'done'
                    ? 'Done'
                    : phase.status === 'active'
                      ? 'Active'
                      : 'Planned'}
                </span>
              </div>
              <p className="mt-1 text-zinc-300">{phase.title}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
