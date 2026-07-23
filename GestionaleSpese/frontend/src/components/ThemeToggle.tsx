import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';
import { radius, spacing } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { AnimatedPressable } from './AnimatedPressable';

/**
 * Pulsante compatto per alternare tema chiaro/scuro. Mostra l'icona della
 * modalità verso cui si passerà (luna quando si è in chiaro, sole quando si
 * è in scuro) su una pastiglia dal contorno tenue, coerente con l'estetica.
 */
export function ThemeToggle({ style }: { style?: object }) {
  const { mode, colors, toggle } = useTheme();
  const isDark = mode === 'dark';
  return (
    <AnimatedPressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
      hitSlop={8}
      style={[
        styles.pill,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        style,
      ]}
    >
      <Ionicons
        name={isDark ? 'sunny-outline' : 'moon-outline'}
        size={20}
        color={colors.primary}
      />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
});
