import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance } from 'react-native';
import { secureStorage } from '../utils/secureStorage';
import { AppTheme, ThemeMode, themes } from './theme';

const THEME_STORAGE_KEY = 'app_theme_mode';

interface ThemeContextValue extends AppTheme {
  /** Imposta esplicitamente il tema e lo persiste. */
  setMode: (mode: ThemeMode) => void;
  /** Alterna chiaro/scuro. */
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function initialMode(): ThemeMode {
  // Preferenza di sistema come default finché l'utente non sceglie.
  const scheme = Appearance.getColorScheme();
  return scheme === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(initialMode);

  // Carica la scelta persistita (se presente) al primo mount.
  useEffect(() => {
    let active = true;
    secureStorage
      .getItemAsync(THEME_STORAGE_KEY)
      .then((stored) => {
        if (active && (stored === 'light' || stored === 'dark')) {
          setModeState(stored);
        }
      })
      .catch(() => {
        // Non fatale: si resta sul default di sistema.
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    secureStorage.setItemAsync(THEME_STORAGE_KEY, next).catch(() => {
      // Persistenza best-effort.
    });
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      secureStorage.setItemAsync(THEME_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ ...themes[mode], setMode, toggle }),
    [mode, setMode, toggle]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme deve essere usato dentro ThemeProvider');
  return ctx;
}
