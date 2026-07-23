import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Budget, BudgetStatus } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { CategoryPicker } from '../../components/CategoryPicker';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { ProgressBar } from '../../components/ProgressBar';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useBudgets } from '../../hooks/useBudgets';
import { useCategories } from '../../hooks/useCategories';
import { spacing, typography } from '../../theme/theme';
import { AppTheme, ThemeColors } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { currentMonthKey, formatCurrency, formatMonthLabel } from '../../utils/format';
import { validatePositiveAmount } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'BudgetManager'>;

function statusColor(status: BudgetStatus, colors: ThemeColors): string {
  if (status === 'over') return colors.danger;
  if (status === 'warning') return colors.warning;
  return colors.income;
}

export function BudgetManagerScreen({}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const month = currentMonthKey();

  const { budgets, loading, error, create, update, remove } = useBudgets(month);
  const { categories: expenseCategories, loading: loadingCategories } = useCategories('expense');

  const [editing, setEditing] = useState<Budget | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Categorie di spesa non ancora associate a un budget (per la creazione).
  const availableCategories = useMemo(() => {
    const used = new Set(budgets.map((b) => b.category_id));
    return expenseCategories.filter((c) => !used.has(c.id));
  }, [expenseCategories, budgets]);

  const resetForm = () => {
    setEditing(null);
    setCategoryId(null);
    setAmount('');
    setFieldErrors({});
    setSubmitError(null);
  };

  const startEdit = (budget: Budget) => {
    setEditing(budget);
    setCategoryId(budget.category_id);
    setAmount(String(budget.amount));
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    const errors: Record<string, string> = {};
    const amountError = validatePositiveAmount(amount);
    if (amountError) errors.amount = amountError;
    if (editing === null && categoryId === null) errors.category_id = 'Seleziona una categoria';
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setSaving(true);
    try {
      const value = Number(amount.replace(',', '.'));
      if (editing !== null) {
        await update(editing.id, { amount: value });
      } else {
        await create({ category_id: categoryId as number, amount: value });
      }
      resetForm();
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (budget: Budget) => {
    confirmAndRun({ title: 'Eliminare il budget?', message: budget.category_name }, async () => {
      try {
        await remove(budget.id);
        if (editing?.id === budget.id) resetForm();
      } catch (err) {
        setSubmitError(err);
      }
    });
  };

  if (loading && budgets.length === 0) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={error ?? submitError} />

      <Text style={styles.monthLabel}>Budget di {formatMonthLabel(month)}</Text>

      {budgets.length === 0 ? (
        <EmptyState
          title="Nessun budget impostato"
          subtitle="Imposta un limite di spesa mensile per una categoria qui sotto."
        />
      ) : (
        budgets.map((b) => {
          const color = statusColor(b.status, colors);
          const pct = Math.min(b.progress_pct / 100, 1);
          return (
            <Card key={b.id}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleRow}>
                  <Ionicons
                    name={(b.category_icon as any) ?? 'pricetag-outline'}
                    size={20}
                    color={b.category_color ?? colors.textMuted}
                    style={styles.cardIcon}
                  />
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {b.category_name}
                  </Text>
                </View>
                <View style={styles.cardActions}>
                  <Pressable
                    onPress={() => startEdit(b)}
                    accessibilityRole="button"
                    accessibilityLabel={`Modifica budget ${b.category_name}`}
                    hitSlop={10}
                  >
                    <Ionicons name="create-outline" size={20} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(b)}
                    accessibilityRole="button"
                    accessibilityLabel={`Elimina budget ${b.category_name}`}
                    hitSlop={10}
                    style={styles.deleteIcon}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
              </View>

              <ProgressBar progress={pct} color={color} />

              <View style={styles.cardFooter}>
                <Text style={styles.spentText}>
                  {formatCurrency(b.spent)} / {formatCurrency(b.amount)}
                </Text>
                <Text style={[styles.remainingText, { color }]}>
                  {b.remaining >= 0
                    ? `Rimangono ${formatCurrency(b.remaining)}`
                    : `Sforato di ${formatCurrency(Math.abs(b.remaining))}`}
                </Text>
              </View>
            </Card>
          );
        })
      )}

      <Text style={styles.sectionTitle}>{editing !== null ? 'Modifica budget' : 'Nuovo budget'}</Text>

      {editing !== null ? (
        <View style={styles.editingCategoryRow}>
          <Text style={styles.label}>Categoria</Text>
          <Text style={styles.editingCategoryName}>{editing.category_name}</Text>
        </View>
      ) : loadingCategories ? (
        <LoadingView />
      ) : availableCategories.length === 0 ? (
        <Text style={styles.helperText}>
          Tutte le categorie di spesa hanno già un budget. Modifica o elimina quelli esistenti, oppure crea nuove
          categorie di spesa.
        </Text>
      ) : (
        <CategoryPicker
          categories={availableCategories}
          selectedId={categoryId}
          onSelect={setCategoryId}
          error={fieldErrors.category_id}
          required
        />
      )}

      <TextField
        label="Limite mensile (EUR)"
        required
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={fieldErrors.amount}
      />

      <View style={styles.formActions}>
        <Button
          label={editing !== null ? 'Salva modifiche' : 'Crea budget'}
          onPress={handleSubmit}
          loading={saving}
          disabled={editing === null && availableCategories.length === 0}
        />
        {editing !== null ? <Button label="Annulla modifica" variant="text" onPress={resetForm} /> : null}
      </View>
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    monthLabel: { ...typography.h2, color: colors.text, marginBottom: spacing.sm, textTransform: 'capitalize' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: spacing.sm },
    cardIcon: { marginRight: spacing.sm },
    cardTitle: { ...typography.bodyBold, color: colors.text, flex: 1 },
    cardActions: { flexDirection: 'row', alignItems: 'center' },
    deleteIcon: { marginLeft: spacing.md },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.sm,
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    spentText: { ...typography.body, color: colors.text },
    remainingText: { ...typography.caption },
    sectionTitle: { ...typography.h2, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
    label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
    editingCategoryRow: { marginBottom: spacing.md },
    editingCategoryName: { ...typography.body, color: colors.textMuted },
    helperText: { ...typography.body, color: colors.textMuted, marginBottom: spacing.md },
    formActions: { marginTop: spacing.sm, marginBottom: spacing.xl },
  });
