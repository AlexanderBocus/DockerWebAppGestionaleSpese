import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Fab } from '../../components/Fab';
import { LoadingView } from '../../components/LoadingView';
import { ListSkeleton } from '../../components/Skeleton';
import { SegmentedControl } from '../../components/SegmentedControl';
import { StaggerItem } from '../../components/StaggerItem';
import { TransactionRow } from '../../components/TransactionRow';
import { useCategories } from '../../hooks/useCategories';
import { useTransactions } from '../../hooks/useTransactions';
import { spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { AppStackParamList, MainTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Transactions'>,
  NativeStackScreenProps<AppStackParamList>
>;

type TypeFilter = 'all' | 'income' | 'expense';

export function TransactionsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const { items, loading, loadingMore, error, hasMore, loadMore, refresh, remove } = useTransactions({
    type: typeFilter,
  });
  const incomeCategories = useCategories('income');
  const expenseCategories = useCategories('expense');

  const categoryLookup = useMemo(() => {
    const map = new Map<number, (typeof incomeCategories.categories)[number]>();
    [...incomeCategories.categories, ...expenseCategories.categories].forEach((c) => map.set(c.id, c));
    return map;
  }, [incomeCategories.categories, expenseCategories.categories]);

  const manageCategoriesType = typeFilter === 'income' ? 'income' : 'expense';

  useFocusEffect(
    useCallback(() => {
      refresh();
      incomeCategories.reload();
      expenseCategories.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Entrate e Uscite</Text>
        <Pressable
          onPress={() => navigation.navigate('CategoryManager', { type: manageCategoriesType })}
          accessibilityRole="button"
          accessibilityLabel="Gestisci categorie"
          hitSlop={8}
          style={styles.categoriesBtn}
        >
          <Ionicons name="pricetags-outline" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.filterWrap}>
        <SegmentedControl
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: 'Tutte' },
            { value: 'income', label: 'Entrate' },
            { value: 'expense', label: 'Uscite' },
          ]}
        />
      </View>

      <ErrorBanner error={error} />

      {loading && items.length === 0 ? (
        <View style={styles.listContent}>
          <ListSkeleton />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          onRefresh={refresh}
          refreshing={loading}
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          ListEmptyComponent={
            <EmptyState title="Nessuna transazione" subtitle="Aggiungi la tua prima entrata o uscita con il pulsante +" />
          }
          renderItem={({ item, index }) => (
            <StaggerItem index={index}>
              <TransactionRow
                transaction={item}
                category={categoryLookup.get(item.category_id)}
                onPress={() => navigation.navigate('TransactionForm', { id: item.id })}
                onDelete={() =>
                  confirmAndRun(
                    { title: 'Eliminare la transazione?', message: 'L\'operazione non è reversibile.' },
                    () => remove(item.id)
                  )
                }
              />
            </StaggerItem>
          )}
          ListFooterComponent={loadingMore ? <LoadingView /> : null}
        />
      )}

      <Fab onPress={() => navigation.navigate('TransactionForm')} accessibilityLabel="Aggiungi transazione" />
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
    filterWrap: { paddingHorizontal: spacing.md },
    listContent: { paddingHorizontal: spacing.md, paddingBottom: 90 },
  });
