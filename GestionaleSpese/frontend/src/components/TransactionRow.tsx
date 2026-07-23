import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { Category, Transaction } from '../api/types';
import { radius, spacing, typography } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { useThemedStyles } from '../theme/useThemedStyles';
import { formatCurrency, formatDate } from '../utils/format';
import { AnimatedPressable } from './AnimatedPressable';

function RightAction({
  progress,
  color,
  icon,
  label,
  onPress,
}: {
  progress: SharedValue<number>;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const styles = useThemedStyles(makeStyles);

  return (
    <Animated.View style={[styles.action, { backgroundColor: color }, fadeStyle]}>
      <Pressable
        onPress={onPress}
        style={styles.actionPressable}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
      >
        <Ionicons name={icon} size={20} color="#fff" />
        <Text style={styles.actionLabel}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Riga di transazione con swipe-to-action (modifica/elimina) via
 * react-native-gesture-handler. Il tap normale sulla riga continua a
 * chiamare `onPress` (modifica) come prima; il piccolo pulsante cestino
 * inline resta come fallback accessibile (le azioni rivelate dallo swipe
 * gestuale non sono affidabilmente raggiungibili da screen reader).
 */
export function TransactionRow({
  transaction,
  category,
  onPress,
  onDelete,
}: {
  transaction: Transaction;
  category: Category | undefined;
  onPress: () => void;
  onDelete: () => void;
}) {
  const isIncome = transaction.type === 'income';
  const swipeableRef = useRef<SwipeableMethods>(null);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const renderRightActions = (progress: SharedValue<number>) => (
    <View style={styles.actionsWrap}>
      <RightAction
        progress={progress}
        color={colors.primary}
        icon="create-outline"
        label="Modifica"
        onPress={() => {
          swipeableRef.current?.close();
          onPress();
        }}
      />
      <RightAction
        progress={progress}
        color={colors.danger}
        icon="trash-outline"
        label="Elimina"
        onPress={() => {
          swipeableRef.current?.close();
          onDelete();
        }}
      />
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={styles.swipeContainer}
    >
      <AnimatedPressable
        onPress={onPress}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`${category?.name ?? 'Transazione'}, ${formatCurrency(transaction.amount)}, ${formatDate(transaction.transaction_date)}`}
      >
        <View style={[styles.iconWrap, { backgroundColor: (category?.color ?? colors.textMuted) + '22' }]}>
          <Ionicons name={(category?.icon as any) ?? 'pricetag-outline'} size={20} color={category?.color ?? colors.textMuted} />
        </View>
        <View style={styles.middle}>
          <Text style={styles.title} numberOfLines={1}>
            {category?.name ?? 'Categoria'}
          </Text>
          {transaction.description ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {transaction.description}
            </Text>
          ) : null}
          <Text style={styles.date}>{formatDate(transaction.transaction_date)}</Text>
        </View>
        <View style={styles.right}>
          <Text style={[styles.amount, { color: isIncome ? colors.income : colors.expense }]}>
            {isIncome ? '+' : '-'}
            {formatCurrency(Math.abs(transaction.amount))}
          </Text>
          <Pressable
            onPress={onDelete}
            hitSlop={13}
            accessibilityRole="button"
            accessibilityLabel="Elimina transazione"
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      </AnimatedPressable>
    </Swipeable>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
  swipeContainer: { marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  middle: { flex: 1, marginRight: spacing.sm },
  title: { ...typography.bodyBold, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  date: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  right: { alignItems: 'flex-end' },
  amount: { ...typography.bodyBold },
  deleteBtn: { marginTop: spacing.xs },
  actionsWrap: { flexDirection: 'row', alignItems: 'stretch' },
  action: { width: 72, borderRadius: radius.md, marginLeft: spacing.xs, overflow: 'hidden' },
  actionPressable: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  actionLabel: { ...typography.caption, color: '#fff' },
  });
