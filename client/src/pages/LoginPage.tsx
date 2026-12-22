import { type FormEvent, useState } from 'react';
import { LogIn } from 'lucide-react';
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
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setErrorMessage(
        isNormalizedApiError(err) ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-zinc-50">Sign in to WicketPulse</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Access your fan profile or admin match controls.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="surface-card space-y-4 p-6">
        {errorMessage && <ErrorState title="Sign in failed" message={errorMessage} />}

        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-medium text-zinc-300">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="fan@example.com"
            className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="login-password" className="block text-xs font-medium text-zinc-300">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-pulse-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pulse-500 px-4 py-2.5 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>

        <p className="text-center text-xs text-zinc-400">
          New to WicketPulse?{' '}
          <Link to="/signup" className="font-medium text-pulse-400 hover:underline">
            Create a fan account
          </Link>
        </p>
      </form>
    </div>
  );
}
