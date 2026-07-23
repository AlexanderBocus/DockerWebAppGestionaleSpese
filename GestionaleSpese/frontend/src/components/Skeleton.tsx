import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { radius, spacing } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useThemedStyles } from '../theme/useThemedStyles';

/** Singolo blocco "pulsante" dello skeleton. Statico (opacità fissa) se "Riduci movimento" è attivo. */
function SkeletonBlock({ style }: { style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const styles = useThemedStyles(makeStyles);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(opacity);
      opacity.value = 0.6;
      return;
    }
    opacity.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[styles.block, style, animatedStyle]} />;
}

/**
 * Placeholder animato ("pulse") da mostrare al posto di uno spinner
 * statico durante il caricamento iniziale delle liste principali
 * (transazioni, risparmi, ricorrenti, storico). Ricalca la sagoma di una
 * riga tipica (icona + due righe di testo + importo).
 */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View accessibilityLabel="Caricamento in corso" accessibilityLiveRegion="polite">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={styles.row}>
          <SkeletonBlock style={styles.icon} />
          <View style={styles.middle}>
            <SkeletonBlock style={styles.lineWide} />
            <SkeletonBlock style={styles.lineNarrow} />
          </View>
          <SkeletonBlock style={styles.amount} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
  block: { backgroundColor: colors.border, borderRadius: radius.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  icon: { width: 40, height: 40, borderRadius: radius.pill, marginRight: spacing.sm },
  middle: { flex: 1, marginRight: spacing.sm, gap: spacing.xs },
  lineWide: { height: 14, width: '60%', borderRadius: 4 },
  lineNarrow: { height: 11, width: '35%', borderRadius: 4 },
  amount: { height: 16, width: 56, borderRadius: 4 },
  });
