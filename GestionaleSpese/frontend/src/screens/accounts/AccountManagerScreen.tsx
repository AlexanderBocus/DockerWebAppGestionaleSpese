import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Account, AccountType } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import { useAccounts } from '../../hooks/useAccounts';
import { spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { formatCurrency } from '../../utils/format';
import { validateRequired } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'AccountManager'>;

const TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Contante',
  card: 'Carta',
  bank: 'Conto',
  other: 'Altro',
};

const TYPE_ICONS: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  cash: 'cash-outline',
  card: 'card-outline',
  bank: 'business-outline',
  other: 'wallet-outline',
};

export function AccountManagerScreen({}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { accounts, loading, error, create, update, remove } = useAccounts();

  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('cash');
  const [initialBalance, setInitialBalance] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const resetForm = () => {
    setEditing(null);
    setName('');
    setType('cash');
    setInitialBalance('');
    setFieldErrors({});
    setSubmitError(null);
  };

  const startEdit = (account: Account) => {
    setEditing(account);
    setName(account.name);
    setType(account.type);
    setInitialBalance(String(account.initial_balance));
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    const nameError = validateRequired(name, 'Nome');
    if (nameError) {
      setFieldErrors({ name: nameError });
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setSaving(true);
    try {
      const balance = initialBalance.trim() === '' ? 0 : Number(initialBalance.replace(',', '.'));
      if (editing !== null) {
        await update(editing.id, { name: name.trim(), type, initial_balance: balance });
      } else {
        await create({ name: name.trim(), type, initial_balance: balance });
      }
      resetForm();
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (account: Account) => {
    confirmAndRun(
      {
        title: 'Eliminare il conto?',
        message: `Le transazioni di "${account.name}" verranno spostate sul conto predefinito.`,
      },
      async () => {
        try {
          await remove(account.id);
          if (editing?.id === account.id) resetForm();
        } catch (err) {
          setSubmitError(err);
        }
      }
    );
  };

  if (loading && accounts.length === 0) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={error ?? submitError} />

      {accounts.length === 0 ? (
        <EmptyState title="Nessun conto" subtitle="Aggiungi il tuo primo conto qui sotto." />
      ) : (
        accounts.map((a) => (
          <Card key={a.id}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <Ionicons name={TYPE_ICONS[a.type]} size={22} color={colors.primary} style={styles.cardIcon} />
                <View style={styles.cardTitleCol}>
                  <View style={styles.nameRow}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {a.name}
                    </Text>
                    {a.is_default ? <Text style={styles.defaultBadge}>predefinito</Text> : null}
                  </View>
                  <Text style={styles.cardType}>{TYPE_LABELS[a.type]}</Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <Pressable
                  onPress={() => startEdit(a)}
                  accessibilityRole="button"
                  accessibilityLabel={`Modifica ${a.name}`}
                  hitSlop={10}
                >
                  <Ionicons name="create-outline" size={20} color={colors.primary} />
                </Pressable>
                {!a.is_default ? (
                  <Pressable
                    onPress={() => handleDelete(a)}
                    accessibilityRole="button"
                    accessibilityLabel={`Elimina ${a.name}`}
                    hitSlop={10}
                    style={styles.deleteIcon}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Text style={[styles.balance, { color: a.balance < 0 ? colors.danger : colors.text }]}>
              {formatCurrency(a.balance)}
            </Text>
          </Card>
        ))
      )}

      <Text style={styles.sectionTitle}>{editing !== null ? 'Modifica conto' : 'Nuovo conto'}</Text>

      <TextField label="Nome" required value={name} onChangeText={setName} error={fieldErrors.name} />

      <Text style={styles.label}>Tipo</Text>
      <SegmentedControl
        value={type}
        onChange={setType}
        options={[
          { value: 'cash', label: 'Contante' },
          { value: 'card', label: 'Carta' },
          { value: 'bank', label: 'Conto' },
          { value: 'other', label: 'Altro' },
        ]}
      />

      <TextField
        label="Saldo iniziale (EUR)"
        value={initialBalance}
        onChangeText={setInitialBalance}
        keyboardType="decimal-pad"
        placeholder="0.00"
        hint="Quanto è già presente su questo conto oggi."
        error={fieldErrors.initial_balance}
      />

      <View style={styles.formActions}>
        <Button label={editing !== null ? 'Salva modifiche' : 'Crea conto'} onPress={handleSubmit} loading={saving} />
        {editing !== null ? <Button label="Annulla modifica" variant="text" onPress={resetForm} /> : null}
      </View>
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: spacing.sm },
    cardIcon: { marginRight: spacing.sm },
    cardTitleCol: { flex: 1 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
    cardTitle: { ...typography.bodyBold, color: colors.text },
    defaultBadge: {
      ...typography.caption,
      color: colors.primary,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    cardType: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
    cardActions: { flexDirection: 'row', alignItems: 'center' },
    deleteIcon: { marginLeft: spacing.md },
    balance: { ...typography.h2, marginTop: spacing.sm },
    sectionTitle: { ...typography.h2, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
    label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
    formActions: { marginTop: spacing.sm, marginBottom: spacing.xl },
  });
