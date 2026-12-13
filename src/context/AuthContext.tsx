import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import { ApiError, authApi, setUnauthorizedHandler } from '@/lib/api';
import { clearToken, getToken, setToken } from '@/lib/storage';
import type { User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    passwordConfirmation: string
  ) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const storedToken = await getToken();
      if (!storedToken) {
        setTokenState(null);
        setUser(null);
        return;
      }

      const me = await authApi.me(storedToken);
      setTokenState(storedToken);
      setUser(me);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearToken();
      }
      setTokenState(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setTokenState(null);
      clearToken().catch(() => {});
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email.trim(), password);
    await setToken(res.access_token);
    const me = await authApi.me(res.access_token);
    setTokenState(res.access_token);
    setUser(me);
  }, []);

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      passwordConfirmation: string
    ) => {
      const res = await authApi.register(
        name.trim(),
        email.trim(),
        password,
        passwordConfirmation
      );
      await setToken(res.access_token);
      const me = await authApi.me(res.access_token);
      setTokenState(res.access_token);
      setUser(me);
    },
    []
  );

  const signOut = useCallback(async () => {
    const activeToken = token;
    setUser(null);
    setTokenState(null);
    await clearToken();

    if (activeToken) {
      try {
        await authApi.logout(activeToken);
      } catch {
        // Local session is already cleared; ignore network errors on logout.
      }
    }
  }, [token]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      return;
    }
    const me = await authApi.me(token);
    setUser(me);
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        signIn,
        register,
        signOut,
        refreshUser,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
