import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { motion } from '../theme/theme';

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  /** Stile del riquadro esterno (Pressable): padding, sfondo, bordo, dimensioni. */
  style?: StyleProp<ViewStyle>;
  /** Stile applicato al wrapper animato interno (raramente necessario). */
  innerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

/**
 * Pressable con feedback a molla (scale, default 0.97 da design system) su
 * press/release. Disattivato automaticamente quando l'utente ha attivato
 * "Riduci movimento" (useReducedMotion), nel qual caso si comporta come un
 * Pressable normale senza alcuna trasformazione.
 *
 * Nota implementativa: lo scale è applicato a un Animated.View interno
 * (non al Pressable stesso) perché i componenti creati con
 * Animated.createAnimatedComponent non supportano la style-as-function di
 * Pressable usata per lo stato `pressed`. Qui lo stato pressed è gestito
 * direttamente via shared value in onPressIn/onPressOut.
 */
export function AnimatedPressable({
  children,
  style,
  innerStyle,
  scaleTo = motion.pressScale,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: AnimatedPressableProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      style={style}
      disabled={disabled}
      onPressIn={(event) => {
        if (!reduceMotion) {
          scale.value = withSpring(scaleTo, motion.spring);
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduceMotion) {
          scale.value = withSpring(1, motion.spring);
        }
        onPressOut?.(event);
      }}
      {...rest}
    >
      <Animated.View style={[innerStyle, !reduceMotion && animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
