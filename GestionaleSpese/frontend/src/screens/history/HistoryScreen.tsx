import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { downloadReportPdf } from '../../api/reports';
import { transactionsApi } from '../../api/transactions';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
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
  BottomTabScreenProps<MainTabParamList, 'History'>,
  NativeStackScreenProps<AppStackParamList>
>;

type TypeFilter = 'all' | 'income' | 'expense';

export function HistoryScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<unknown>(null);

  const query = useMemo(
    () => ({
      type: typeFilter,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    }),
    [typeFilter, startDate, endDate]
  );

  const { items, loading, loadingMore, error, hasMore, loadMore, refresh } = useTransactions(query);
  const incomeCategories = useCategories('income');
  const expenseCategories = useCategories('expense');

  const categoryLookup = useMemo(() => {
    const map = new Map<number, (typeof incomeCategories.categories)[number]>();
    [...incomeCategories.categories, ...expenseCategories.categories].forEach((c) => map.set(c.id, c));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomeCategories.categories, expenseCategories.categories]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const uri = await downloadReportPdf({
        type: typeFilter,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Resoconto transazioni' });
      }
    } catch (err) {
      setDownloadError(err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Storico</Text>
        <Pressable
          onPress={() => setFiltersOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel="Mostra/nascondi filtri"
          hitSlop={8}
          style={styles.filterToggle}
        >
          <Ionicons name={filtersOpen ? 'chevron-up' : 'options-outline'} size={24} color={colors.primary} />
        </Pressable>
      </View>

      {filtersOpen ? (
        <View style={styles.filters}>
          <SegmentedControl
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'Tutte' },
              { value: 'income', label: 'Entrate' },
              { value: 'expense', label: 'Uscite' },
            ]}
          />
          <View style={styles.dateRow}>
            <View style={styles.dateCol}>
              <DateField label="Dal" value={startDate} onChange={setStartDate} />
            </View>
            <View style={styles.dateCol}>
              <DateField label="Al" value={endDate} onChange={setEndDate} />
            </View>
          </View>
          {(startDate || endDate) ? (
            <Button
              label="Azzera date"
              variant="text"
              onPress={() => {
                setStartDate('');
                setEndDate('');
              }}
            />
          ) : null}
        </View>
      ) : null}

      <ErrorBanner error={downloadError} />

      <Button
        label="Scarica resoconto PDF"
        variant="secondary"
        onPress={handleDownloadPdf}
        loading={downloading}
        style={styles.pdfButton}
      />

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
          ListEmptyComponent={<EmptyState title="Nessuna transazione nel periodo selezionato" />}
          renderItem={({ item, index }) => (
            <StaggerItem index={index}>
              <TransactionRow
                transaction={item}
                category={categoryLookup.get(item.category_id)}
                onPress={() => navigation.navigate('TransactionForm', { id: item.id })}
                onDelete={() =>
                  confirmAndRun({ title: 'Eliminare la transazione?' }, () => {
                    transactionsApi.remove(item.id).then(refresh);
                  })
                }
              />
            </StaggerItem>
          )}
          ListFooterComponent={loadingMore ? <LoadingView /> : null}
        />
      )}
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
    filterToggle: { padding: spacing.xs },
    filters: { paddingHorizontal: spacing.md },
    dateRow: { flexDirection: 'row', gap: spacing.md },
    dateCol: { flex: 1 },
    pdfButton: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
    listContent: { paddingHorizontal: spacing.md, paddingBottom: 40 },
  });
