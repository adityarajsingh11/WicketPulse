import { Activity, LogOut, Menu, Monitor, Moon, Shield, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { NotificationSettingsBar } from '../components/NotificationSettingsBar';
import { BRAND } from '../constants/appConfig';
import { useAuth } from '../context/AuthContext';
import { type ThemePreference, useTheme } from '../context/ThemeContext';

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

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: typeof Moon;
}> = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'System', icon: Monitor }
];

function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-lg border border-pitch-700 bg-pitch-900 p-0.5"
    >
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            aria-label={`${opt.label} theme`}
            aria-pressed={active}
            title={`${opt.label} theme`}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
              active
                ? 'bg-pitch-800 text-pulse-400 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span className="hidden lg:inline">{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function MainLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-pitch-950 text-zinc-100 transition-colors duration-200">
      <header className="sticky top-0 z-20 border-b border-pitch-700/70 bg-pitch-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-pulse-400/40 bg-pitch-900 text-pulse-lime">
              <Activity className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-zinc-50">
              {BRAND.name}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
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

            <span className="mx-1.5 h-4 w-px bg-pitch-700" />

            <ThemeSwitcher />
            <NotificationSettingsBar />

            <span className="mx-1.5 h-4 w-px bg-pitch-700" />

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <NavLink
                  to="/profile"
                  className="rounded-full border border-pitch-700 bg-pitch-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-pulse-400/50 hover:text-zinc-100"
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

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeSwitcher compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-pitch-700 bg-pitch-900 text-zinc-200 transition hover:border-pulse-400/50"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="space-y-2 border-t border-pitch-700/70 bg-pitch-950 px-4 py-4 md:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-pitch-800 text-pulse-400'
                        : 'bg-pitch-900 text-zinc-300 hover:text-zinc-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {isAdmin && (
                <NavLink
                  to="/admin/matches"
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-pitch-800 text-pulse-lime'
                        : 'bg-pitch-900 text-pulse-400'
                    }`
                  }
                >
                  <Shield className="h-3.5 w-3.5" />
                  Admin
                </NavLink>
              )}
            </div>

            <div className="border-t border-pitch-700/60 pt-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-400">Wicket Alerts</span>
                <NotificationSettingsBar />
              </div>
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-2">
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-full border border-pitch-700 bg-pitch-900 px-3 py-1.5 text-xs text-zinc-200"
                  >
                    {user.name} · <span className="text-pulse-400">{user.role}</span>
                  </NavLink>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-3 py-1.5 text-xs font-medium text-zinc-200"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <NavLink
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-pitch-700 bg-pitch-900 px-3 py-2 text-center text-sm font-medium text-zinc-200"
                  >
                    Login
                  </NavLink>
                  <NavLink
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-pulse-500 px-3 py-2 text-center text-sm font-semibold text-pitch-950"
                  >
                    Sign up
                  </NavLink>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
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
