import { Ionicons } from '@expo/vector-icons';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useMemo, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { ProgressBar } from '../../components/ProgressBar';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { StaggerItem } from '../../components/StaggerItem';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../context/AuthContext';
import { useAccounts } from '../../hooks/useAccounts';
import { useBudgets } from '../../hooks/useBudgets';
import { useInsights } from '../../hooks/useInsights';
import { useDashboardStats } from '../../hooks/useStats';
import { BudgetStatus } from '../../api/types';
import { gradientDirection, radius, spacing, typography } from '../../theme/theme';
import { AppTheme, ThemeColors } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { currentMonthKey, formatCurrency, todayIso } from '../../utils/format';
import { AppStackParamList, MainTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Dashboard'>,
  NativeStackScreenProps<AppStackParamList>
>;

const CHART_WIDTH = Dimensions.get('window').width - spacing.md * 2 - spacing.md * 2;

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function budgetStatusColor(status: BudgetStatus, colors: ThemeColors): string {
  if (status === 'over') return colors.danger;
  if (status === 'warning') return colors.warning;
  return colors.income;
}

const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
function shortMonth(monthKey: string): string {
  const m = parseInt(monthKey.split('-')[1] ?? '', 10);
  return MONTHS_SHORT[m - 1] ?? monthKey;
}

export function DashboardScreen({ navigation }: Props) {
  const { user, logout } = useAuth();
  const { colors, gradients, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [granularity, setGranularity] = useState<'day' | 'week' | 'month'>('day');
  const [categoryType, setCategoryType] = useState<'income' | 'expense'>('expense');

  const today = todayIso();
  const filters = useMemo(
    () => ({
      period,
      date: period === 'month' ? today.slice(0, 7) : today.slice(0, 4),
      granularity,
      trendStart: daysAgoIso(30),
      trendEnd: today,
      categoryType,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, granularity, categoryType]
  );

  const { summary, byCategory, trend, savingsProgress, loading, error, reload } = useDashboardStats(filters);
  const { budgets, reload: reloadBudgets } = useBudgets(currentMonthKey());
  const { insights, reload: reloadInsights } = useInsights(currentMonthKey());
  const { accounts, reload: reloadAccounts } = useAccounts();

  useFocusEffect(
    useCallback(() => {
      reload();
      reloadBudgets();
      reloadInsights();
      reloadAccounts();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const pieData = byCategory.map((c, i) => ({
    name: c.category_name,
    // Number(): i Decimal arrivano come stringhe dal backend; senza cast
    // react-native-chart-kit concatena invece di sommare e mostra "NaN%".
    population: Number(c.total),
    color: colors.chartPalette[i % colors.chartPalette.length],
    legendFontColor: colors.textMuted,
    legendFontSize: 12,
  }));

  const trendLabels = trend.map((t) => t.bucket.slice(5));
  const chartConfig = {
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    decimalPlaces: 0,
    color: (opacity = 1) => hexToRgba(colors.primary, opacity),
    labelColor: () => colors.textMuted,
    propsForDots: { r: '3' },
  };

  // Badge di variazione percentuale vs mese precedente.
  const renderDelta = (pct: number | null, goodWhenUp: boolean) => {
    if (pct === null) return <Text style={styles.compareValueMuted}>n.d.</Text>;
    if (pct === 0) return <Text style={styles.compareValueMuted}>0%</Text>;
    const up = pct > 0;
    const good = goodWhenUp ? up : !up;
    const color = good ? colors.income : colors.expense;
    return (
      <Text style={[styles.compareValue, { color }]}>
        {up ? '▲' : '▼'} {Math.abs(pct)}%
      </Text>
    );
  };

  const renderBalanceDelta = (delta: number) => {
    if (delta === 0) return <Text style={styles.compareValueMuted}>0 €</Text>;
    const up = delta > 0;
    const color = up ? colors.income : colors.expense;
    return (
      <Text style={[styles.compareValue, { color }]}>
        {up ? '▲' : '▼'} {formatCurrency(Math.abs(delta))}
      </Text>
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Ciao{user ? `, ${user.full_name}` : ''}</Text>
          <Text style={styles.subtitle}>Il tuo riepilogo finanziario</Text>
        </View>
        <View style={styles.headerActions}>
          <ThemeToggle />
          <Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Esci" hitSlop={8}>
            <Ionicons name="log-out-outline" size={24} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <ErrorBanner error={error} />

      <SegmentedControl
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'Questo mese' },
          { value: 'year', label: "Quest'anno" },
        ]}
      />

      {loading && !summary ? (
        <LoadingView />
      ) : (
        <>
          <LinearGradient
            colors={gradients.summary}
            start={gradientDirection.start}
            end={gradientDirection.end}
            style={[styles.summaryCard, shadow.primary]}
          >
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <View style={styles.summaryLabelRow}>
                  <Ionicons name="arrow-up-circle" size={14} color="#fff" accessible={false} />
                  <Text style={styles.summaryLabel}>Entrate</Text>
                </View>
                <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatCurrency(summary?.income_total ?? 0)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <View style={styles.summaryLabelRow}>
                  <Ionicons name="arrow-down-circle" size={14} color="#fff" accessible={false} />
                  <Text style={styles.summaryLabel}>Uscite</Text>
                </View>
                <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatCurrency(summary?.expense_total ?? 0)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <View style={styles.summaryLabelRow}>
                  <Ionicons name="wallet-outline" size={14} color="#fff" accessible={false} />
                  <Text style={styles.summaryLabel}>Saldo</Text>
                </View>
                <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatCurrency(summary?.balance ?? 0)}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitleInline}>Conti</Text>
            <Pressable
              onPress={() => navigation.navigate('AccountManager')}
              accessibilityRole="button"
              accessibilityLabel="Gestisci conti"
              hitSlop={8}
            >
              <Text style={styles.manageLink}>Gestisci</Text>
            </Pressable>
          </View>
          {accounts.length > 0 ? (
            <Card>
              {accounts.map((a, i) => (
                <View key={a.id} style={[styles.accountRow, i > 0 && styles.accountRowBorder]}>
                  <Text style={styles.accountName} numberOfLines={1}>
                    {a.name}
                  </Text>
                  <Text style={[styles.accountBalance, { color: a.balance < 0 ? colors.expense : colors.text }]}>
                    {formatCurrency(a.balance)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          {insights ? (
            <>
              <Card>
                <Text style={styles.insightCardLabel}>Rispetto al mese scorso</Text>
                <View style={styles.compareRow}>
                  <View style={styles.compareItem}>
                    <Text style={styles.compareLabel}>Entrate</Text>
                    {renderDelta(insights.comparison.income_delta_pct, true)}
                  </View>
                  <View style={styles.compareItem}>
                    <Text style={styles.compareLabel}>Uscite</Text>
                    {renderDelta(insights.comparison.expense_delta_pct, false)}
                  </View>
                  <View style={styles.compareItem}>
                    <Text style={styles.compareLabel}>Saldo</Text>
                    {renderBalanceDelta(insights.comparison.balance_delta)}
                  </View>
                </View>
              </Card>

              <Card>
                <Text style={styles.insightCardLabel}>Proiezione spesa a fine mese</Text>
                <Text style={styles.projectionValue}>
                  {formatCurrency(insights.projection.expense_projected)}
                </Text>
                <Text style={styles.projectionCaption}>
                  {formatCurrency(insights.projection.expense_so_far)} spesi in {insights.projection.days_elapsed} di{' '}
                  {insights.projection.days_in_month} giorni
                </Text>
              </Card>

              <Text style={styles.sectionTitle}>Saldo netto (ultimi 6 mesi)</Text>
              <Card>
                <LineChart
                  data={{
                    labels: insights.net_balance_trend.map((p) => shortMonth(p.month)),
                    datasets: [
                      {
                        data: insights.net_balance_trend.map((p) => p.cumulative),
                        color: () => colors.primary,
                        strokeWidth: 2,
                      },
                    ],
                  }}
                  width={CHART_WIDTH}
                  height={200}
                  chartConfig={chartConfig}
                  bezier
                  style={styles.chartStyle}
                />
              </Card>

              {insights.top_expense_categories.length > 0 ? (
                <>
                  <Text style={styles.sectionTitle}>Top categorie di spesa</Text>
                  <Card>
                    {insights.top_expense_categories.map((c, i) => (
                      <View key={c.category_id} style={styles.topRow}>
                        <Text style={styles.topRank}>{i + 1}</Text>
                        <Text style={styles.topName} numberOfLines={1}>
                          {c.category_name}
                        </Text>
                        <Text style={styles.topAmount}>{formatCurrency(c.total)}</Text>
                      </View>
                    ))}
                  </Card>
                </>
              ) : null}
            </>
          ) : null}

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitleInline}>Budget del mese</Text>
            <Pressable
              onPress={() => navigation.navigate('BudgetManager')}
              accessibilityRole="button"
              accessibilityLabel="Gestisci budget"
              hitSlop={8}
            >
              <Text style={styles.manageLink}>Gestisci</Text>
            </Pressable>
          </View>
          {budgets.length === 0 ? (
            <Card onPress={() => navigation.navigate('BudgetManager')} accessibilityLabel="Imposta un budget">
              <Text style={styles.budgetEmptyText}>
                Imposta un limite di spesa mensile per le tue categorie e tieni sotto controllo le uscite.
              </Text>
            </Card>
          ) : (
            budgets.map((b, index) => {
              const color = budgetStatusColor(b.status, colors);
              const pct = Math.min(b.progress_pct / 100, 1);
              return (
                <StaggerItem key={b.id} index={index}>
                  <Card>
                    <View style={styles.budgetRow}>
                      <Text style={styles.budgetName} numberOfLines={1}>
                        {b.category_name}
                      </Text>
                      <Text style={styles.budgetAmounts}>
                        {formatCurrency(b.spent)} / {formatCurrency(b.amount)}
                      </Text>
                    </View>
                    <ProgressBar progress={pct} color={color} />
                    <Text style={[styles.budgetRemaining, { color }]}>
                      {b.remaining >= 0
                        ? `Rimangono ${formatCurrency(b.remaining)}`
                        : `Sforato di ${formatCurrency(Math.abs(b.remaining))}`}
                    </Text>
                  </Card>
                </StaggerItem>
              );
            })
          )}

          <Text style={styles.sectionTitle}>Distribuzione per categoria</Text>
          <SegmentedControl
            value={categoryType}
            onChange={setCategoryType}
            options={[
              { value: 'expense', label: 'Uscite' },
              { value: 'income', label: 'Entrate' },
            ]}
          />
          <Card>
            {pieData.length === 0 ? (
              <EmptyState title="Nessun dato per il periodo selezionato" />
            ) : (
              <PieChart
                data={pieData}
                width={CHART_WIDTH}
                height={200}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="8"
              />
            )}
          </Card>

          <Text style={styles.sectionTitle}>Andamento entrate/uscite (ultimi 30 giorni)</Text>
          <SegmentedControl
            value={granularity}
            onChange={setGranularity}
            options={[
              { value: 'day', label: 'Giorno' },
              { value: 'week', label: 'Settimana' },
              { value: 'month', label: 'Mese' },
            ]}
          />
          <Card>
            {trend.length === 0 ? (
              <EmptyState title="Nessun dato per il periodo selezionato" />
            ) : (
              <LineChart
                data={{
                  labels: trendLabels,
                  datasets: [
                    { data: trend.map((t) => t.income_total), color: () => colors.income, strokeWidth: 2 },
                    { data: trend.map((t) => t.expense_total), color: () => colors.expense, strokeWidth: 2 },
                  ],
                  legend: ['Entrate', 'Uscite'],
                }}
                width={CHART_WIDTH}
                height={200}
                chartConfig={chartConfig}
                bezier
                style={styles.chartStyle}
              />
            )}
          </Card>

          <Text style={styles.sectionTitle}>Progresso risparmi</Text>
          {savingsProgress.length === 0 ? (
            <EmptyState title="Nessun progetto di risparmio attivo" />
          ) : (
            savingsProgress.map((g, index) => (
              <StaggerItem key={g.savings_goal_id} index={index}>
                <Card>
                  <Text style={styles.goalName}>{g.name}</Text>
                  <ProgressBar progress={g.progress_pct / 100} />
                  <Text style={styles.goalAmount}>
                    {formatCurrency(g.current_amount)} / {formatCurrency(g.target_amount)} ({Math.round(g.progress_pct)}%)
                  </Text>
                </Card>
              </StaggerItem>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

/** Converte un colore esadecimale (#RGB o #RRGGBB) in stringa rgba() per chart-kit. */
function hexToRgba(hex: string, opacity: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { ...typography.h1, color: colors.text },
    subtitle: { ...typography.body, color: colors.textMuted },
    sectionTitle: { ...typography.h2, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    sectionTitleInline: { ...typography.h2, color: colors.text },
    manageLink: { ...typography.bodyBold, color: colors.primary },
    budgetEmptyText: { ...typography.body, color: colors.textMuted },
    budgetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
    budgetName: { ...typography.bodyBold, color: colors.text, flex: 1, marginRight: spacing.sm },
    budgetAmounts: { ...typography.caption, color: colors.textMuted },
    budgetRemaining: { ...typography.caption, marginTop: spacing.sm },
    insightCardLabel: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.sm },
    compareRow: { flexDirection: 'row', justifyContent: 'space-between' },
    compareItem: { flex: 1, alignItems: 'center' },
    compareLabel: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.xs },
    compareValue: { ...typography.bodyBold },
    compareValueMuted: { ...typography.bodyBold, color: colors.textMuted },
    projectionValue: { ...typography.h1, color: colors.expense },
    projectionCaption: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
    topRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
    topRank: {
      ...typography.caption,
      color: colors.textMuted,
      width: 20,
    },
    topName: { ...typography.body, color: colors.text, flex: 1, marginRight: spacing.sm },
    topAmount: { ...typography.bodyBold, color: colors.text },
    accountRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.sm,
    },
    accountRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    accountName: { ...typography.body, color: colors.text, flex: 1, marginRight: spacing.sm },
    accountBalance: { ...typography.bodyBold },
    summaryCard: { borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    summaryItem: { alignItems: 'center', flex: 1 },
    summaryDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.3)' },
    summaryLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    summaryLabel: { ...typography.caption, color: '#fff' },
    summaryValue: { ...typography.h2, color: '#fff', marginTop: spacing.xs },
    chartStyle: { borderRadius: radius.md },
    goalName: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.sm },
    goalAmount: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
  });
