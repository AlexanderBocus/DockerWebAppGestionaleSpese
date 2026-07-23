import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { motion, radius } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { useThemedStyles } from '../theme/useThemedStyles';

/** Barra di progresso con riempimento animato al montaggio e ad ogni cambio di `progress`. */
export function ProgressBar({ progress, color }: { progress: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, progress));
  const reduceMotion = useReducedMotion();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const width = useSharedValue(reduceMotion ? pct : 0);

  useEffect(() => {
    if (reduceMotion) {
      width.value = pct;
    } else {
      width.value = withTiming(pct, { duration: motion.duration.standard, easing: motion.easing });
    }
  }, [pct, reduceMotion, width]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${width.value * 100}%`,
  }));

  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <Animated.View style={[styles.fill, { backgroundColor: color ?? colors.primary }, animatedStyle]} />
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    track: {
      height: 10,
      borderRadius: radius.pill,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: radius.pill },
  });
