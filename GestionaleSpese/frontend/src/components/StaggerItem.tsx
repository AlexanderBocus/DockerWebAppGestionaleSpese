import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { motion } from '../theme/theme';

interface StaggerItemProps {
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ingresso a cascata (fade + translateY, ~40ms di stagger) per le righe
 * delle liste principali (transazioni, risparmi, ricorrenti, storico).
 * Limitato a `motion.stagger.maxItems` righe per non appesantire liste
 * lunghe, e disattivato quando l'utente ha attivato "Riduci movimento"
 * (in quel caso la riga appare direttamente, senza animazione).
 */
export function StaggerItem({ index, children, style }: StaggerItemProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion || index >= motion.stagger.maxItems) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View
      style={style}
      entering={FadeInDown.delay(index * motion.stagger.delayStep)
        .duration(motion.duration.standard)
        .easing(motion.easing)}
    >
      {children}
    </Animated.View>
  );
}
