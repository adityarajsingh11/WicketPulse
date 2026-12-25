import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { BRAND } from '../constants/appConfig';
import { useApiHealth } from '../hooks/useApiHealth';
import { API_BASE_URL } from '../services/apiClient';

const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.09 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: 'easeOut' as const },
  },
};

const features = [
  {
    icon: Radio,
    title: 'Real-Time Match Centre',
    description:
      'Follow cricket matches with live score updates, ball-by-ball commentary, match statistics and real-time match information.',
    tag: 'LIVE EXPERIENCE',
  },
  {
    icon: BrainCircuit,
    title: 'AI-Powered Intelligence',
    description:
      'Get contextual cricket insights, match analysis and intelligent answers through the Ask the Match AI experience.',
    tag: 'SMART CRICKET',
  },
  {
    icon: BarChart3,
    title: 'Smart Predictions',
    description:
      'Explore match predictions, analyze match situations and participate in interactive prediction experiences.',
    tag: 'DATA INSIGHTS',
  },
  {
    icon: Users,
    title: 'Fan Community',
    description:
      'Connect with cricket enthusiasts, discuss matches and share your passion through interactive fan conversations.',
    tag: 'FAN EXPERIENCE',
  },
  {
    icon: Trophy,
    title: 'Leaderboard & Rankings',
    description:
      'Compete with fellow fans, track prediction performance and climb the community leaderboard.',
    tag: 'COMPETITION',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Platform',
    description:
      'Built with authentication, protected APIs, input validation and a security-focused backend architecture.',
    tag: 'SECURITY FIRST',
  },
];

const technologies = [
  'React',
  'Vite',
  'TypeScript',
  'Tailwind CSS',
  'Framer Motion',
  'Node.js',
  'Express.js',
  'MongoDB',
  'Mongoose',
  'WebSocket',
  'Google Gemini',
  'Groq',
];

const sectionClass =
  'rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none';

const headingClass =
  'font-display font-bold tracking-tight text-slate-900 dark:text-white';

const mutedClass = 'text-slate-600 dark:text-slate-400';

export function HomePage() {
  const { loading, data, error, checkedAt, refresh } = useApiHealth();
  const isHealthy = data?.status === 'ok';

  return (
    <div className="space-y-20 pb-12 sm:space-y-24">

      {/* HERO SECTION */}
      <motion.section
        initial="hidden"
        animate="visible"
        variants={containerVariants}
        className="relative isolate overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-emerald-50 px-6 py-16 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-emerald-950/30 sm:px-12 sm:py-24 lg:px-16"
      >
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-emerald-400/10 blur-[100px]" />
          <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-emerald-500/10 blur-[100px]" />
          <div
            className="absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(100,116,139,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(100,116,139,.5) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="max-w-2xl">
            <motion.div variants={itemVariants}>
              <span className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold tracking-wide text-emerald-700 dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                THE NEXT GENERATION OF CRICKET
              </span>
            </motion.div>

            <motion.h1
              variants={itemVariants}
              className="font-display text-5xl font-extrabold leading-[1.08] tracking-tight text-slate-950 dark:text-white sm:text-6xl lg:text-7xl"
            >
              Every Ball.
              <br />
              Every Moment.
              <br />
              <span className="text-emerald-600 dark:text-emerald-400">
                Every Pulse.
              </span>
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="mt-7 max-w-xl text-base leading-8 text-slate-600 dark:text-slate-400 sm:text-lg"
            >
              Welcome to{' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {BRAND.name}
              </span>{' '}
              — an AI-powered cricket platform bringing live match experiences,
              intelligent insights, predictions and cricket fans together in one place.
            </motion.p>

            <motion.div
              variants={itemVariants}
              className="mt-9 flex flex-wrap gap-3"
            >
              <Link
                to="/matches"
                className="group inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-500"
              >
                Explore Matches
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                to="/development"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:bg-slate-800"
              >
                Development Journey
                <ChevronRight className="h-4 w-4" />
              </Link>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-xs text-slate-500 dark:text-slate-400"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                AI Powered
              </span>
              <span className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Real-Time Architecture
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Secure by Design
              </span>
            </motion.div>
          </div>

          {/* ANIMATED BRAND VISUAL */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85, rotate: 5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
            className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 35, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-4 rounded-full border border-dashed border-emerald-500/30"
            />

            <motion.div
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="relative flex h-56 w-56 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/5 shadow-[0_0_100px_rgba(16,185,129,0.10)] sm:h-64 sm:w-64"
            >
              <div className="absolute inset-5 rounded-full border border-emerald-500/20" />

              <div className="text-center">
                <CircleDot
                  className="mx-auto h-16 w-16 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={1.2}
                />
                <p className="mt-4 font-display text-2xl font-bold tracking-wider text-slate-900 dark:text-white">
                  WICKET
                </p>
                <p className="text-xs font-semibold tracking-[0.3em] text-emerald-600 dark:text-emerald-400">
                  PULSE
                </p>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="absolute right-0 top-10 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            >
              <Activity className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                LIVE ENGINE
              </p>
            </motion.div>

            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 3.5, repeat: Infinity }}
              className="absolute bottom-10 left-0 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            >
              <BrainCircuit className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                AI INSIGHTS
              </p>
            </motion.div>
          </motion.div>
        </div>

        <motion.div
          variants={itemVariants}
          className="mt-16 border-t border-slate-200 pt-7 dark:border-slate-800"
        >
          <p className="text-center text-xs font-semibold tracking-[0.2em] text-slate-500 dark:text-slate-400">
            MORE THAN JUST A SCOREBOARD. A COMPLETE CRICKET EXPERIENCE.
          </p>
        </motion.div>
      </motion.section>

      {/* ABOUT SECTION */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={containerVariants}
        className="mx-auto max-w-3xl space-y-5 text-center"
      >
        <motion.p
          variants={itemVariants}
          className="text-xs font-bold tracking-[0.25em] text-emerald-600 dark:text-emerald-400"
        >
          ABOUT WICKETPULSE
        </motion.p>

        <motion.h2
          variants={itemVariants}
          className={`${headingClass} text-3xl sm:text-4xl`}
        >
          Cricket meets{' '}
          <span className="text-emerald-600 dark:text-emerald-400">
            technology.
          </span>
        </motion.h2>

        <motion.p
          variants={itemVariants}
          className={`${mutedClass} text-sm leading-8 sm:text-base`}
        >
          WicketPulse brings the cricket ecosystem together through live match
          experiences, intelligent AI insights, interactive predictions and
          community engagement. It is designed to make following cricket more
          informative, connected and engaging.
        </motion.p>
      </motion.section>

      {/* FEATURES SECTION */}
      <section>
        <div className="mb-9">
          <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
            PLATFORM CAPABILITIES
          </p>
          <h2 className={`${headingClass} text-3xl`}>
            Everything cricket. One platform.
          </h2>
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Discover the features that make WicketPulse more than a live scoreboard.
          </p>
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={containerVariants}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <motion.div
                key={feature.title}
                variants={itemVariants}
                whileHover={{ y: -5 }}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors hover:border-emerald-500/40 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
              >
                <div className="mb-6 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 transition group-hover:bg-emerald-500/20 dark:text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[9px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                    {feature.tag}
                  </span>
                </div>

                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {feature.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* TECHNOLOGY SECTION */}
      <section className="rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <div className="mb-9 text-center">
          <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
            ENGINEERED FOR PERFORMANCE
          </p>
          <h2 className={`${headingClass} text-3xl`}>
            Technology behind the pulse.
          </h2>
          <p className={`mx-auto mt-3 max-w-xl text-sm leading-7 ${mutedClass}`}>
            A modern full-stack architecture combining real-time communication,
            intelligent AI services and backend infrastructure.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Code2,
              title: 'Frontend',
              desc: 'React, Vite, TypeScript and Tailwind CSS',
            },
            {
              icon: Cloud,
              title: 'Backend',
              desc: 'Node.js, Express.js and REST APIs',
            },
            {
              icon: Database,
              title: 'Database',
              desc: 'MongoDB Atlas and Mongoose',
            },
            {
              icon: Cpu,
              title: 'AI Intelligence',
              desc: 'Gemini, Groq and asynchronous AI',
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.title}
                whileHover={{ y: -4 }}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
              >
                <Icon className="mb-4 h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-8 border-t border-slate-200 pt-7 dark:border-slate-700">
          <p className="mb-4 text-center text-xs font-semibold tracking-wider text-slate-500 dark:text-slate-400">
            TECHNOLOGY STACK
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {technologies.map((tech) => (
              <span
                key={tech}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* DEVELOPMENT JOURNEY */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-white to-emerald-50 px-6 py-12 dark:from-slate-900 dark:to-emerald-950/30 sm:px-12"
      >
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-[90px]" />

        <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              BEHIND THE BUILD
            </p>
            <h2 className={`${headingClass} text-3xl`}>
              Explore our development journey.
            </h2>
            <p className={`mt-3 max-w-xl text-sm leading-7 ${mutedClass}`}>
              Discover how WicketPulse evolved through seven development phases,
              from architecture and real-time systems to AI integration and deployment.
            </p>
            <p className="mt-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              7 of 7 development phases completed
            </p>
          </div>

          <Link
            to="/development"
            className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500"
          >
            Explore Development
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </motion.section>

      {/* BACKEND HEALTH */}
      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className={`${sectionClass} p-6 sm:p-8`}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wider text-emerald-600 dark:text-emerald-400">
                SYSTEM MONITORING
              </p>
              <h2 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
                Backend Connectivity
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                GET {API_BASE_URL}/health
              </p>
            </div>

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-500/50 hover:text-emerald-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <LoadingState label="Checking backend connectivity..." />
          ) : error ? (
            <ErrorState
              title="Backend unreachable"
              message={error.message}
              onRetry={() => void refresh()}
            />
          ) : isHealthy ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Backend Service Healthy
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Backend health check successful.
                  </p>
                </div>
                <span className="ml-auto rounded-md bg-emerald-500/15 px-2 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  200 OK
                </span>
              </div>
            </div>
          ) : (
            <ErrorState
              title="Unexpected health response"
              message={`Received: ${JSON.stringify(data)}`}
              onRetry={() => void refresh()}
            />
          )}

          {checkedAt && (
            <p className="mt-4 text-[10px] text-slate-500 dark:text-slate-400">
              Last checked: {checkedAt}
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 sm:p-8">
          <div>
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Globe2 className="h-5 w-5" />
            </div>
            <h2 className={`${headingClass} text-2xl`}>
              Ready for the next innings?
            </h2>
            <p className={`mt-3 text-sm leading-7 ${mutedClass}`}>
              Explore the WicketPulse match hub and experience cricket through
              live match information and interactive features.
            </p>
          </div>

          <Link
            to="/matches"
            className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-500"
          >
            Explore Matches
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* FINAL CTA */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-3xl border border-emerald-500/20 bg-white px-6 py-14 text-center shadow-sm dark:bg-slate-900 dark:shadow-none sm:px-12"
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[90px]" />

        <div className="relative">
          <Zap className="mx-auto mb-5 h-8 w-8 text-emerald-600 dark:text-emerald-400" />
          <h2 className={`${headingClass} text-3xl sm:text-4xl`}>
            Feel every moment of cricket.
          </h2>
          <p className={`mx-auto mt-4 max-w-xl text-sm leading-7 ${mutedClass}`}>
            Follow the action, explore insights and be part of a community
            that lives and breathes cricket.
          </p>

          <Link
            to="/matches"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500"
          >
            Discover WicketPulse
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </motion.section>
    </div>
  );
}












