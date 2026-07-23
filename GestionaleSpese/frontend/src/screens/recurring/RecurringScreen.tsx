import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable } from '../../components/AnimatedPressable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Fab } from '../../components/Fab';
import { LoadingView } from '../../components/LoadingView';
import { ListSkeleton } from '../../components/Skeleton';
import { StaggerItem } from '../../components/StaggerItem';
import { useRecurring } from '../../hooks/useRecurring';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { formatCurrency, formatDate, frequencyLabel, todayIso } from '../../utils/format';
import { AppStackParamList, MainTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Recurring'>,
  NativeStackScreenProps<AppStackParamList>
>;

export function RecurringScreen({ navigation }: Props) {
  const { colors, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { payments, loading, error, reload, remove, markPaid } = useRecurring();
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  useFocusEffect(
    useCallback(() => {
      reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const handleMarkPaid = async (id: number) => {
    setMarkingId(id);
    setActionError(null);
    try {
      await markPaid(id, { paid_date: todayIso() });
    } catch (err) {
      setActionError(err);
    } finally {
      setMarkingId(null);
    }
  };

  const handleRemove = (id: number, name: string) => {
    confirmAndRun({ title: 'Eliminare il pagamento ricorrente?', message: name }, async () => {
      setActionError(null);
      try {
        await remove(id);
      } catch (err) {
        setActionError(err);
      }
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Pagamenti ricorrenti</Text>
        <Pressable
          onPress={() => navigation.navigate('CategoryManager', { type: 'recurring' })}
          accessibilityRole="button"
          accessibilityLabel="Gestisci categorie pagamenti ricorrenti"
          hitSlop={8}
          style={styles.categoriesBtn}
        >
          <Ionicons name="pricetags-outline" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <ErrorBanner error={error ?? actionError} />

      {loading && payments.length === 0 ? (
        <View style={styles.listContent}>
          <ListSkeleton />
        </View>
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          onRefresh={reload}
          refreshing={loading}
          ListEmptyComponent={
            <EmptyState title="Nessun pagamento ricorrente" subtitle="Aggiungi un abbonamento con il pulsante +" />
          }
          renderItem={({ item, index }) => (
            <StaggerItem index={index}>
              <View style={[styles.card, shadow.sm, !item.is_active && styles.cardInactive]}>
                <AnimatedPressable
                  style={styles.cardMain}
                  onPress={() => navigation.navigate('RecurringForm', { id: item.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`Modifica ${item.name}`}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.cardAmount}>{formatCurrency(item.amount)}</Text>
                  </View>
                  <Text style={styles.cardMeta}>
                    {frequencyLabel(item.frequency)} · prossima scadenza {formatDate(item.next_due_date)}
                  </Text>
                  {!item.is_active ? <Text style={styles.inactiveTag}>Non attivo</Text> : null}
                </AnimatedPressable>
                <View style={styles.cardActions}>
                  <Pressable
                    onPress={() => navigation.navigate('RecurringExecutions', { id: item.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Storico esecuzioni ${item.name}`}
                    hitSlop={8}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="time-outline" size={20} color={colors.textMuted} />
                    <Text style={styles.actionText}>Storico</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleMarkPaid(item.id)}
                    disabled={markingId === item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Segna ${item.name} come pagato`}
                    hitSlop={8}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="checkmark-circle-outline" size={20} color={colors.primary} />
                    <Text style={[styles.actionText, { color: colors.primary }]}>
                      {markingId === item.id ? 'Attendere…' : 'Segna pagato'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleRemove(item.id, item.name)}
                    accessibilityRole="button"
                    accessibilityLabel={`Elimina ${item.name}`}
                    hitSlop={8}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
              </View>
            </StaggerItem>
          )}
        />
      )}

      <Fab onPress={() => navigation.navigate('RecurringForm')} accessibilityLabel="Nuovo pagamento ricorrente" />
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingTop: spacing.md },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      marginBottom: spacing.sm,
    },
    headerTitle: { ...typography.h1, color: colors.text },
    categoriesBtn: { padding: spacing.xs },
    listContent: { paddingHorizontal: spacing.md, paddingBottom: 90 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      marginBottom: spacing.md,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    cardInactive: { opacity: 0.6 },
    cardMain: { padding: spacing.md, minHeight: 44 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    cardTitle: { ...typography.bodyBold, color: colors.text, flex: 1, marginRight: spacing.sm },
    cardAmount: { ...typography.bodyBold, color: colors.expense },
    cardMeta: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
    inactiveTag: { ...typography.caption, color: colors.warning, marginTop: spacing.xs },
    cardActions: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.md,
    },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
    actionText: { ...typography.caption, color: colors.textMuted },
  });
