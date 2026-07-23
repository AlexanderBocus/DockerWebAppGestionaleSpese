import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';
import { gradientDirection, radius } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { AnimatedPressable } from './AnimatedPressable';

export function Fab({ onPress, accessibilityLabel = 'Aggiungi' }: { onPress: () => void; accessibilityLabel?: string }) {
  const { gradients, shadow } = useTheme();
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={[styles.wrap, shadow.primary]}
    >
      <LinearGradient
        colors={gradients.primary}
        start={gradientDirection.start}
        end={gradientDirection.end}
        style={styles.fab}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </LinearGradient>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    borderRadius: radius.pill,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
