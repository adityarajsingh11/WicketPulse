import { Activity, LogOut, Shield } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BRAND } from '../constants/appConfig';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}

const navItems: readonly NavItem[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/matches', label: 'Matches' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/status', label: 'Status' }
];

export function MainLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-pitch-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-pitch-700/70 bg-pitch-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-pulse-400/40 bg-pitch-900 text-pulse-lime">
              <Activity className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-zinc-50">
              {BRAND.name}
            </span>
          </Link>

          <nav className="flex flex-wrap items-center justify-end gap-1" aria-label="Primary navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-pitch-800 text-pulse-400'
                      : 'text-zinc-400 hover:bg-pitch-900 hover:text-zinc-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {isAdmin && (
              <NavLink
                to="/admin/matches"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-pitch-800 text-pulse-lime'
                      : 'text-pulse-400 hover:bg-pitch-900'
                  }`
                }
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </NavLink>
            )}

            <span className="mx-1 hidden h-4 w-px bg-pitch-700 sm:inline-block" />

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <NavLink
                  to="/profile"
                  className="hidden rounded-full border border-pitch-700 bg-pitch-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-pulse-400/50 hover:text-zinc-100 sm:inline-block"
                >
                  {user.name} · <span className="text-pulse-400">{user.role}</span>
                </NavLink>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-pulse-400/50 hover:text-zinc-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <NavLink
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-300 transition hover:bg-pitch-900 hover:text-zinc-50"
                >
                  Login
                </NavLink>
                <NavLink
                  to="/signup"
                  className="rounded-lg bg-pulse-500 px-3 py-1.5 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400"
                >
                  Sign up
                </NavLink>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-pitch-700/60 bg-pitch-950 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 lg:px-8">
          <span>
            {BRAND.name} — {BRAND.tagline}
          </span>
          <span>{BRAND.phaseLabel}</span>
        </div>
      </footer>
    </div>
  );
}
