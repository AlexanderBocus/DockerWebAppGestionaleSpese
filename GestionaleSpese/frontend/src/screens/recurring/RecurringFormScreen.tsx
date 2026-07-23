import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { recurringApi } from '../../api/recurring';
import { RecurringFrequency } from '../../api/types';
import { Button } from '../../components/Button';
import { CategoryPicker } from '../../components/CategoryPicker';
import { DateField } from '../../components/DateField';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import { useCategories } from '../../hooks/useCategories';
import { useSavings } from '../../hooks/useSavings';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { todayIso } from '../../utils/format';
import { validatePositiveAmount, validateRequired } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'RecurringForm'>;

export function RecurringFormScreen({ route, navigation }: Props) {
  const editingId = route.params?.id;
  const isEditing = editingId !== undefined;

  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState('');
  const [reminderDays, setReminderDays] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [savingsGoalId, setSavingsGoalId] = useState<number | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { categories, loading: loadingCategories } = useCategories('recurring');
  const { goals: savingsGoals } = useSavings();

  useEffect(() => {
    navigation.setOptions({ title: isEditing ? 'Modifica pagamento ricorrente' : 'Nuovo pagamento ricorrente' });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    recurringApi
      .get(editingId)
      .then((p) => {
        if (cancelled) return;
        setName(p.name);
        setCategoryId(p.category_id);
        setAmount(String(p.amount));
        setFrequency(p.frequency);
        setStartDate(p.start_date);
        setEndDate(p.end_date ?? '');
        setReminderDays(String(p.reminder_days));
        setIsActive(p.is_active);
        setSavingsGoalId(p.savings_goal_id ?? null);
      })
      .catch((err) => setSubmitError(err))
      .finally(() => !cancelled && setLoadingInitial(false));
    return () => {
      cancelled = true;
    };
  }, [isEditing, editingId]);

  const handleSubmit = async () => {
    const errors: Record<string, string> = {};
    const nameError = validateRequired(name, 'Nome');
    const amountError = validatePositiveAmount(amount);
    if (nameError) errors.name = nameError;
    if (amountError) errors.amount = amountError;
    if (categoryId === null) errors.category_id = 'Seleziona una categoria';
    if (!startDate) errors.start_date = 'Seleziona una data di inizio';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category_id: categoryId as number,
        amount: Number(amount.replace(',', '.')),
        frequency,
        start_date: startDate,
        end_date: endDate || null,
        reminder_days: Number(reminderDays) || 0,
        savings_goal_id: savingsGoalId,
      };
      if (isEditing) {
        await recurringApi.update(editingId, { ...payload, is_active: isActive });
      } else {
        await recurringApi.create(payload);
      }
      navigation.goBack();
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing) return;
    setDeleting(true);
    setSubmitError(null);
    try {
      await recurringApi.remove(editingId);
      navigation.goBack();
    } catch (err) {
      setSubmitError(err);
    } finally {
      setDeleting(false);
    }
  };

  if (loadingInitial) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={submitError} />

      <TextField label="Nome" required value={name} onChangeText={setName} error={fieldErrors.name} />

      {loadingCategories ? (
        <LoadingView />
      ) : (
        <CategoryPicker
          categories={categories}
          selectedId={categoryId}
          onSelect={setCategoryId}
          error={fieldErrors.category_id}
          required
        />
      )}

      <TextField
        label="Importo (EUR)"
        required
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={fieldErrors.amount}
      />

      <Text style={styles.label}>Frequenza *</Text>
      <SegmentedControl
        value={frequency}
        onChange={setFrequency}
        options={[
          { value: 'weekly', label: 'Sett.' },
          { value: 'monthly', label: 'Mensile' },
          { value: 'yearly', label: 'Annuale' },
          { value: 'custom', label: 'Custom' },
        ]}
      />

      <DateField label="Data inizio" required value={startDate} onChange={setStartDate} error={fieldErrors.start_date} />
      <DateField label="Data fine" value={endDate} onChange={setEndDate} error={fieldErrors.end_date} />

      <TextField
        label="Promemoria (giorni prima)"
        value={reminderDays}
        onChangeText={setReminderDays}
        keyboardType="number-pad"
        error={fieldErrors.reminder_days}
      />

      <Text style={styles.label}>Versa in un obiettivo di risparmio</Text>
      <Text style={styles.helperText}>
        Se collegato, ogni pagamento aggiunge automaticamente lo stesso importo all'obiettivo scelto.
      </Text>
      {savingsGoals.length === 0 ? (
        <Text style={styles.helperText}>Nessun obiettivo di risparmio disponibile. Creane uno nella sezione Risparmi.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.goalRow}>
          <Pressable
            onPress={() => setSavingsGoalId(null)}
            style={[styles.goalChip, savingsGoalId === null && styles.goalChipSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected: savingsGoalId === null }}
          >
            <Ionicons
              name="close-circle-outline"
              size={16}
              color={savingsGoalId === null ? '#fff' : colors.textMuted}
              style={styles.goalChipIcon}
            />
            <Text style={[styles.goalChipText, savingsGoalId === null && styles.goalChipTextSelected]}>Nessuno</Text>
          </Pressable>
          {savingsGoals.map((g) => {
            const selected = g.id === savingsGoalId;
            return (
              <Pressable
                key={g.id}
                onPress={() => setSavingsGoalId(g.id)}
                style={[styles.goalChip, selected && styles.goalChipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={g.name}
              >
                <Ionicons
                  name="wallet-outline"
                  size={16}
                  color={selected ? '#fff' : colors.textMuted}
                  style={styles.goalChipIcon}
                />
                <Text style={[styles.goalChipText, selected && styles.goalChipTextSelected]} numberOfLines={1}>
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {isEditing ? (
        <View style={styles.switchRow}>
          <Text style={styles.label}>Attivo</Text>
          <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: colors.primary }} />
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button label={isEditing ? 'Salva modifiche' : 'Crea pagamento ricorrente'} onPress={handleSubmit} loading={saving} />
        {isEditing ? (
          <Button label="Elimina pagamento" variant="danger" onPress={handleDelete} loading={deleting} style={styles.deleteBtn} />
        ) : null}
      </View>
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
    helperText: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.sm },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    goalRow: { gap: spacing.sm, paddingVertical: spacing.xs, marginBottom: spacing.md },
    goalChip: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      marginRight: spacing.sm,
      minHeight: 44,
      maxWidth: 200,
    },
    goalChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    goalChipIcon: { marginRight: spacing.xs },
    goalChipText: { ...typography.body, color: colors.text },
    goalChipTextSelected: { ...typography.bodyBold, color: '#fff' },
    actions: { marginTop: spacing.sm },
    deleteBtn: { marginTop: spacing.sm },
  });
