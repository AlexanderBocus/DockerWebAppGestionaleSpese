import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { savingsApi } from '../../api/savings';
import { SavingsGoal } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { DateField } from '../../components/DateField';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { ProgressBar } from '../../components/ProgressBar';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import { useSavingsContributions } from '../../hooks/useSavings';
import { spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { formatCurrency, formatDate, todayIso } from '../../utils/format';
import { validatePositiveAmount } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'SavingsDetail'>;

export function SavingsDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [goal, setGoal] = useState<SavingsGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const { contributions, loading: loadingContributions, reload: reloadContributions } = useSavingsContributions(id);

  const [kind, setKind] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [contribDate, setContribDate] = useState(todayIso());
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadGoal = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const g = await savingsApi.get(id);
      setGoal(g);
      navigation.setOptions({ title: g.name });
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [id, navigation]);

  useEffect(() => {
    loadGoal();
  }, [loadGoal]);

  const handleAddContribution = async () => {
    const amountError = validatePositiveAmount(amount);
    if (amountError) {
      setFieldErrors({ amount: amountError });
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setSaving(true);
    try {
      const signedAmount = Number(amount.replace(',', '.')) * (kind === 'withdraw' ? -1 : 1);
      await savingsApi.addContribution(id, {
        amount: signedAmount,
        contribution_date: contribDate,
        note: note.trim() || null,
      });
      setAmount('');
      setNote('');
      await Promise.all([loadGoal(), reloadContributions()]);
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteContribution = (contributionId: number) => {
    confirmAndRun({ title: 'Eliminare il movimento?' }, async () => {
      try {
        await savingsApi.removeContribution(id, contributionId);
        await Promise.all([loadGoal(), reloadContributions()]);
      } catch (err) {
        setSubmitError(err);
      }
    });
  };

  const handleDeleteGoal = () => {
    confirmAndRun(
      { title: 'Eliminare il progetto di risparmio?', message: 'Tutti i movimenti collegati andranno persi.' },
      async () => {
        try {
          await savingsApi.remove(id);
          navigation.goBack();
        } catch (err) {
          setSubmitError(err);
        }
      }
    );
  };

  if (loading || !goal) return <LoadingView />;

  const progress = goal.target_amount > 0 ? goal.current_amount / goal.target_amount : 0;

  return (
    <Screen>
      <ErrorBanner error={loadError ?? submitError} />

      <Card>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.title}>{goal.name}</Text>
          <Pressable
            onPress={() => navigation.navigate('SavingsForm', { id })}
            accessibilityRole="button"
            accessibilityLabel="Modifica progetto"
            hitSlop={13}
          >
            <Ionicons name="create-outline" size={24} color={colors.primary} />
          </Pressable>
        </View>
        <ProgressBar progress={progress} />
        <Text style={styles.amountText}>
          {formatCurrency(goal.current_amount)} / {formatCurrency(goal.target_amount)} ({Math.round(progress * 100)}%)
        </Text>
        {goal.target_date ? <Text style={styles.dateText}>Obiettivo entro {formatDate(goal.target_date)}</Text> : null}
      </Card>

      <Text style={styles.sectionTitle}>Aggiungi movimento</Text>
      <SegmentedControl
        value={kind}
        onChange={setKind}
        options={[
          { value: 'deposit', label: 'Versamento' },
          { value: 'withdraw', label: 'Prelievo' },
        ]}
      />
      <TextField
        label="Importo (EUR)"
        required
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={fieldErrors.amount}
      />
      <DateField label="Data" value={contribDate} onChange={setContribDate} required />
      <TextField label="Nota" value={note} onChangeText={setNote} placeholder="Facoltativa" />
      <Button
        label={kind === 'deposit' ? 'Aggiungi versamento' : 'Registra prelievo'}
        onPress={handleAddContribution}
        loading={saving}
        style={styles.addButton}
      />

      <Text style={styles.sectionTitle}>Movimenti</Text>
      {loadingContributions ? (
        <LoadingView />
      ) : contributions.length === 0 ? (
        <EmptyState title="Nessun movimento registrato" />
      ) : (
        contributions.map((c) => (
          <View key={c.id} style={styles.contribRow}>
            <View style={styles.contribInfo}>
              <Text style={[styles.contribAmount, { color: c.amount >= 0 ? colors.income : colors.expense }]}>
                {c.amount >= 0 ? '+' : ''}
                {formatCurrency(c.amount)}
              </Text>
              <Text style={styles.dateText}>{formatDate(c.contribution_date)}</Text>
              {c.note ? <Text style={styles.noteText}>{c.note}</Text> : null}
            </View>
            <Pressable
              onPress={() => handleDeleteContribution(c.id)}
              accessibilityRole="button"
              accessibilityLabel="Elimina movimento"
              hitSlop={13}
            >
              <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        ))
      )}

      <Button label="Elimina progetto" variant="danger" onPress={handleDeleteGoal} style={styles.deleteGoalButton} />
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
    title: { ...typography.h2, color: colors.text, flex: 1, marginRight: spacing.sm },
    amountText: { ...typography.bodyBold, color: colors.text, marginTop: spacing.sm },
    dateText: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
    noteText: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
    sectionTitle: { ...typography.h2, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
    addButton: { marginTop: spacing.sm, marginBottom: spacing.md },
    contribRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    contribInfo: { flex: 1 },
    contribAmount: { ...typography.bodyBold },
    deleteGoalButton: { marginTop: spacing.lg, marginBottom: spacing.xl },
  });
