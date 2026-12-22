import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';
import type { AuthCredentials, SignupInput, User } from '@shared/types';
import { getAuthToken, setAuthToken } from '../services/apiClient';
import { fetchCurrentUser, login as loginRequest, signup as signupRequest } from '../services/authService';

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  initializing: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (input: AuthCredentials) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(getAuthToken()));

  useEffect(() => {
    let active = true;
    const existingToken = getAuthToken();

    if (!existingToken) {
      setInitializing(false);
      return;
    }

    fetchCurrentUser()
      .then((loadedUser) => {
        if (!active) return;
        setUser(loadedUser);
        setToken(existingToken);
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) {
          setInitializing(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: AuthCredentials): Promise<User> => {
    const response = await loginRequest(input);
    setAuthToken(response.token);
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const signup = useCallback(async (input: SignupInput): Promise<User> => {
    const response = await signupRequest(input);
    setAuthToken(response.token);
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      login,
      signup,
      logout
    }),
    [user, token, initializing, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
