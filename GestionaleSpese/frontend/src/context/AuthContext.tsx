import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { secureStorage as SecureStore } from '../utils/secureStorage';
import { authApi } from '../api/auth';
import { ApiError, TOKEN_STORAGE_KEY, setUnauthorizedHandler } from '../api/client';
import { MeResponse } from '../api/types';

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: MeResponse | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    password: string;
    password_confirmation: string;
    full_name: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  const loadFromStorage = useCallback(async () => {
    const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
    if (!token) {
      setState({ status: 'signedOut', user: null });
      return;
    }
    try {
      const user = await authApi.me();
      setState({ status: 'signedIn', user });
    } catch {
      // Token presente ma non più valido (scaduto/revocato): puliamo e torniamo al login.
      await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
      setState({ status: 'signedOut', user: null });
    }
  }, []);

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  // Qualsiasi risposta 401 dall'API (token scaduto/non valido durante l'uso
  // dell'app) riporta l'utente al login, ripulendo il token persistito.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY).finally(() => {
        setState({ status: 'signedOut', user: null });
      });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, res.access_token);
    const user = await authApi.me();
    setState({ status: 'signedIn', user });
  }, []);

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      password_confirmation: string;
      full_name: string;
    }) => {
      await authApi.register(input);
      // Registrazione riuscita: effettua subito il login per ottenere il token.
      await login(input.email, input.password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
    setState({ status: 'signedOut', user: null });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const user = await authApi.me();
      setState((prev) => ({ ...prev, user }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
      }
    }
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout, refreshUser }),
    [state, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}
