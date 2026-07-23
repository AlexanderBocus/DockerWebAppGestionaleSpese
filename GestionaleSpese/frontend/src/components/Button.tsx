import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { gradientDirection, radius, spacing, typography } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { useThemedStyles } from '../theme/useThemedStyles';
import { AnimatedPressable } from './AnimatedPressable';

type Variant = 'primary' | 'secondary' | 'danger' | 'text';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const { colors, gradients, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const variantStyles = useThemedStyles(makeVariantStyles);
  const isDisabled = disabled || loading;
  const textColor = variant === 'secondary' || variant === 'text' ? colors.primary : '#fff';

  const content = loading ? (
    <ActivityIndicator color={textColor} />
  ) : (
    <Text style={[typography.button, { color: textColor }]}>{label}</Text>
  );

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={style}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={gradients.primary}
          start={gradientDirection.start}
          end={gradientDirection.end}
          style={[styles.base, shadow.primary, isDisabled && styles.disabled]}
        >
          {content}
        </LinearGradient>
      ) : (
        <View style={[styles.base, variantStyles[variant], isDisabled && styles.disabled]}>{content}</View>
      )}
    </AnimatedPressable>
  );
}

const makeStyles = (_theme: AppTheme) =>
  StyleSheet.create({
    base: {
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    disabled: { opacity: 0.5 },
  });

const makeVariantStyles = ({ colors }: AppTheme): Record<Exclude<Variant, 'primary'>, ViewStyle> => ({
  danger: { backgroundColor: colors.danger },
  secondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary },
  text: { backgroundColor: 'transparent', minHeight: 44 },
});
