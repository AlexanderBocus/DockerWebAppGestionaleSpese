import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavDefaultTheme,
  NavigationContainer,
  Theme,
} from '@react-navigation/native';
import React, { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { LoadingView } from '../components/LoadingView';
import { useTheme } from '../theme/ThemeContext';
import { AppNavigator } from './AppNavigator';
import { AuthNavigator } from './AuthNavigator';

/**
 * Punto di switch tra flusso non autenticato (Login/Registrazione) e app
 * principale. Su 401 durante l'uso dell'app, AuthContext riporta lo stato a
 * "signedOut" (vedi setUnauthorizedHandler in api/client.ts) e questo
 * componente riporta automaticamente l'utente al login.
 */
export function RootNavigator() {
  const { status } = useAuth();
  const { mode, colors } = useTheme();

  // Tema di React Navigation allineato alla palette attiva: evita flash
  // bianchi dietro le schermate durante le transizioni in tema scuro.
  const navTheme = useMemo<Theme>(() => {
    const base = mode === 'dark' ? NavDarkTheme : NavDefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [mode, colors]);

  if (status === 'loading') {
    return <LoadingView />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      {status === 'signedIn' ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
