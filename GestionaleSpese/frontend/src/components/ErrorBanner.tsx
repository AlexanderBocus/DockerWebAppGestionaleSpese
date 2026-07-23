import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useThemedStyles } from '../theme/useThemedStyles';
import { ApiError } from '../api/client';

/**
 * Mostra il messaggio `detail` di un ApiError (o un errore generico) in
 * modo uniforme in tutta l'app. Gli errori campo-specifici (`field_errors`)
 * vanno mostrati vicino al campo tramite TextField/error, non qui.
 */
export function ErrorBanner({ error }: { error: unknown }) {
  const styles = useThemedStyles(makeStyles);
  if (!error) return null;
  const message = error instanceof ApiError ? error.detail : 'Si è verificato un errore imprevisto. Riprova.';
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

export function extractFieldErrors(error: unknown): Record<string, string> | undefined {
  return error instanceof ApiError ? error.fieldErrors : undefined;
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    banner: {
      // Tinta danger translucida: funziona su chiaro e scuro senza il
      // rosa fisso di prima, che stonava sul fondo scuro.
      backgroundColor: colors.danger + '1F',
      borderRadius: radius.sm,
      padding: spacing.md,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    text: { ...typography.body, color: colors.danger },
  });
