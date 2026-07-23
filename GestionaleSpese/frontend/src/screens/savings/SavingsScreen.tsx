import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable } from '../../components/AnimatedPressable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Fab } from '../../components/Fab';
import { LoadingView } from '../../components/LoadingView';
import { ProgressBar } from '../../components/ProgressBar';
import { ListSkeleton } from '../../components/Skeleton';
import { StaggerItem } from '../../components/StaggerItem';
import { useSavings } from '../../hooks/useSavings';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { formatCurrency, formatDate } from '../../utils/format';
import { AppStackParamList, MainTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Savings'>,
  NativeStackScreenProps<AppStackParamList>
>;

export function SavingsScreen({ navigation }: Props) {
  const { colors, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { goals, loading, error, reload } = useSavings();

  useFocusEffect(
    useCallback(() => {
      reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Progetti di risparmio</Text>
        <Pressable
          onPress={() => navigation.navigate('CategoryManager', { type: 'saving' })}
          accessibilityRole="button"
          accessibilityLabel="Gestisci categorie risparmio"
          hitSlop={8}
          style={styles.categoriesBtn}
        >
          <Ionicons name="pricetags-outline" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <ErrorBanner error={error} />

      {loading && goals.length === 0 ? (
        <View style={styles.listContent}>
          <ListSkeleton />
        </View>
      ) : (
        <FlatList
          data={goals}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          onRefresh={reload}
          refreshing={loading}
          ListEmptyComponent={
            <EmptyState title="Nessun progetto di risparmio" subtitle="Crea il tuo primo obiettivo con il pulsante +" />
          }
          renderItem={({ item, index }) => {
            const progress = item.target_amount > 0 ? item.current_amount / item.target_amount : 0;
            return (
              <StaggerItem index={index}>
                <AnimatedPressable
                  style={[styles.card, shadow.sm]}
                  onPress={() => navigation.navigate('SavingsDetail', { id: item.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${Math.round(progress * 100)}% completato`}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.cardStatus}>{statusLabel(item.status)}</Text>
                  </View>
                  <ProgressBar progress={progress} />
                  <View style={styles.cardFooter}>
                    <Text style={styles.amountText}>
                      {formatCurrency(item.current_amount)} / {formatCurrency(item.target_amount)}
                    </Text>
                    {item.target_date ? <Text style={styles.dateText}>entro {formatDate(item.target_date)}</Text> : null}
                  </View>
                </AnimatedPressable>
              </StaggerItem>
            );
          }}
        />
      )}

      <Fab onPress={() => navigation.navigate('SavingsForm')} accessibilityLabel="Nuovo progetto di risparmio" />
    </View>
  );
}

function statusLabel(status: string): string {
  switch (status) {
    case 'completed':
      return 'Completato';
    case 'cancelled':
      return 'Annullato';
    default:
      return 'Attivo';
  }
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
      padding: spacing.md,
      marginBottom: spacing.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
    cardTitle: { ...typography.bodyBold, color: colors.text, flex: 1, marginRight: spacing.sm },
    cardStatus: { ...typography.caption, color: colors.textMuted },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
    amountText: { ...typography.body, color: colors.text },
    dateText: { ...typography.caption, color: colors.textMuted },
  });
