import { Activity } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BRAND } from '../constants/appConfig';

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}

const navItems: readonly NavItem[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/status', label: 'System Status' }
];

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-pitch-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-pitch-700/70 bg-pitch-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-pulse-400/40 bg-pitch-900 text-pulse-lime">
              <Activity className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-zinc-50">
              {BRAND.name}
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Primary navigation">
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
