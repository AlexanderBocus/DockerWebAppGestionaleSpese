import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { savingsApi } from '../../api/savings';
import { Button } from '../../components/Button';
import { CategoryPicker } from '../../components/CategoryPicker';
import { DateField } from '../../components/DateField';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useCategories } from '../../hooks/useCategories';
import { spacing } from '../../theme/theme';
import { validatePositiveAmount, validateRequired } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'SavingsForm'>;

export function SavingsFormScreen({ route, navigation }: Props) {
  const editingId = route.params?.id;
  const isEditing = editingId !== undefined;

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { categories, loading: loadingCategories } = useCategories('saving');

  useEffect(() => {
    navigation.setOptions({ title: isEditing ? 'Modifica progetto' : 'Nuovo progetto di risparmio' });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    savingsApi
      .get(editingId)
      .then((g) => {
        if (cancelled) return;
        setName(g.name);
        setCategoryId(g.category_id);
        setTargetAmount(String(g.target_amount));
        setTargetDate(g.target_date ?? '');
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
    const amountError = validatePositiveAmount(targetAmount);
    if (nameError) errors.name = nameError;
    if (amountError) errors.target_amount = amountError;
    if (categoryId === null) errors.category_id = 'Seleziona una categoria';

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
        target_amount: Number(targetAmount.replace(',', '.')),
        target_date: targetDate || null,
      };
      if (isEditing) {
        await savingsApi.update(editingId, payload);
      } else {
        await savingsApi.create(payload);
      }
      navigation.goBack();
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  if (loadingInitial) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={submitError} />

      <TextField label="Nome progetto" required value={name} onChangeText={setName} error={fieldErrors.name} />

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
        label="Obiettivo (EUR)"
        required
        value={targetAmount}
        onChangeText={setTargetAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={fieldErrors.target_amount}
      />

      <DateField label="Data obiettivo" value={targetDate} onChange={setTargetDate} error={fieldErrors.target_date} />

      <View style={styles.actions}>
        <Button label={isEditing ? 'Salva modifiche' : 'Crea progetto'} onPress={handleSubmit} loading={saving} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { marginTop: spacing.sm },
});
