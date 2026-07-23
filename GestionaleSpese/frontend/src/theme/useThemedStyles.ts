import { useMemo } from 'react';
import { AppTheme } from './theme';
import { useTheme } from './ThemeContext';

/**
 * Costruisce uno StyleSheet dipendente dal tema attivo, ricalcolandolo solo
 * quando il tema cambia. La factory tipicamente destruttura `{ colors, shadow }`
 * dal tema così che i corpi di StyleSheet.create restino identici al codice
 * precedente basato sugli import statici.
 *
 *   const makeStyles = ({ colors, shadow }: AppTheme) =>
 *     StyleSheet.create({ card: { backgroundColor: colors.surface, ...shadow.sm } });
 *
 *   const styles = useThemedStyles(makeStyles);
 */
export function useThemedStyles<T>(factory: (theme: AppTheme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
