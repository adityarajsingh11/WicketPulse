import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="surface-card mx-auto max-w-lg p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-pulse-400">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-zinc-50">Page not found</h1>
      <p className="mt-2 text-sm text-zinc-400">
        The route you requested is not part of the Phase 1 foundation.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-xl bg-pulse-500 px-4 py-2 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400"
      >
        Back to Overview
      </Link>
    </div>
  );
}
