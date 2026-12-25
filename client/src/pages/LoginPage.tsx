import { type FormEvent, useState } from 'react';
import { motion } from 'framer-motion';
import {
  LogIn,
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { ErrorState } from '../components/ErrorState';
import { useAuth } from '../context/AuthContext';
import { isNormalizedApiError } from '../services/apiClient';

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = (location.state ?? null) as LocationState | null;
  const redirectTo = state?.from ?? '/matches';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await login({
        email: email.trim(),
        password,
      });

      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err)
          ? err.message
          : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-180px)] items-center justify-center overflow-hidden px-4 py-10">

      {/* Background decoration */}
      <div className="pointer-events-none absolute left-1/2 top-10 h-64 w-64 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="relative w-full max-w-md"
      >
        {/* Heading */}
        <div className="mb-7 text-center">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 shadow-lg shadow-emerald-500/5 dark:text-emerald-400"
          >
            <LogIn className="h-7 w-7" />
          </motion.div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            Welcome Back
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Sign in and stay connected with every cricket moment.
          </p>
        </div>

        {/* Login card */}
        <motion.form
          onSubmit={(e) => void handleSubmit(e)}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-xl shadow-slate-200/50 backdrop-blur-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/20"
        >
          {errorMessage && (
            <ErrorState
              title="Sign in failed"
              message={errorMessage}
            />
          )}

          {/* Email */}
          <div className="space-y-2">
            <label
              htmlFor="login-email"
              className="text-sm font-semibold text-slate-700 dark:text-zinc-300"
            >
              Email address
            </label>

            <div className="group relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-emerald-500" />

              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-zinc-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-2">
            <label
              htmlFor="login-password"
              className="text-sm font-semibold text-slate-700 dark:text-zinc-300"
            >
              Password
            </label>

            <div className="group relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-emerald-500" />

              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-12 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-zinc-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:hover:text-emerald-400"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Security information */}
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />

            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
              Your account access is protected. Sign in to continue to WicketPulse.
            </p>
          </div>

          {/* Submit */}
          <motion.button
            whileHover={{ scale: submitting ? 1 : 1.015 }}
            whileTap={{ scale: submitting ? 1 : 0.98 }}
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-all hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />

            {submitting ? 'Signing in...' : 'Sign In'}

            {!submitting && <ArrowRight className="h-4 w-4" />}
          </motion.button>

          {/* Signup link */}
          <p className="text-center text-sm text-slate-500 dark:text-zinc-400">
            New to WicketPulse?{' '}
            <Link
              to="/signup"
              className="font-semibold text-emerald-600 transition-colors hover:text-emerald-500 hover:underline dark:text-emerald-400"
            >
              Create a fan account
            </Link>
          </p>
        </motion.form>

        <p className="mt-5 text-center text-xs text-slate-400 dark:text-zinc-600">
          Every Ball. Every Moment. Every Pulse.
        </p>
      </motion.div>
    </div>
  );
}
