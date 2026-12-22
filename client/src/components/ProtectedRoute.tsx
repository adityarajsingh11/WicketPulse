import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '@shared/types';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './LoadingState';

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, initializing, isAuthenticated } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <LoadingState label="Verifying session..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="surface-card mx-auto max-w-lg p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">403</p>
        <h1 className="mt-2 font-display text-xl font-bold text-zinc-50">Admin Access Required</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Your account has the <span className="font-semibold text-zinc-200">{user.role}</span> role.
          Only administrators can manage matches.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
