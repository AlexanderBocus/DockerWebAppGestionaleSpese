import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ReceiptAsset, transactionsApi } from '../../api/transactions';
import { TransactionType } from '../../api/types';
import { Button } from '../../components/Button';
import { CategoryPicker } from '../../components/CategoryPicker';
import { DateField } from '../../components/DateField';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import { useAccounts } from '../../hooks/useAccounts';
import { useCategories } from '../../hooks/useCategories';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { todayIso } from '../../utils/format';
import { validatePositiveAmount } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'TransactionForm'>;

export function TransactionFormScreen({ route, navigation }: Props) {
  const editingId = route.params?.id;
  const isEditing = editingId !== undefined;

  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [type, setType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso());

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Allegato: `pendingReceipt` è una foto appena scelta e non ancora caricata
  // (viene inviata dopo il salvataggio, quando la transazione ha un id);
  // `receiptUrl` è l'anteprima di un allegato già presente sul server.
  const [pendingReceipt, setPendingReceipt] = useState<ReceiptAsset | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [hasStoredReceipt, setHasStoredReceipt] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);

  const { categories, loading: loadingCategories } = useCategories(type);
  const { accounts } = useAccounts();

  // Nuova transazione: preseleziona il conto predefinito appena disponibile.
  useEffect(() => {
    if (!isEditing && accountId === null && accounts.length > 0) {
      const def = accounts.find((a) => a.is_default) ?? accounts[0];
      setAccountId(def.id);
    }
  }, [accounts, isEditing, accountId]);

  useEffect(() => {
    navigation.setOptions({ title: isEditing ? 'Modifica transazione' : 'Nuova transazione' });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    transactionsApi
      .get(editingId)
      .then((t) => {
        if (cancelled) return;
        setType(t.type);
        setCategoryId(t.category_id);
        setAccountId(t.account_id);
        setAmount(String(t.amount));
        setDescription(t.description ?? '');
        setTransactionDate(t.transaction_date);
        if (t.receipt_path) {
          setHasStoredReceipt(true);
          // L'immagine è protetta da auth: la scarichiamo come blob e la
          // mostriamo tramite object URL.
          transactionsApi
            .receiptObjectUrl(t.id)
            .then((url) => !cancelled && setReceiptUrl(url))
            .catch(() => undefined);
        }
      })
      .catch((err) => setSubmitError(err))
      .finally(() => !cancelled && setLoadingInitial(false));
    return () => {
      cancelled = true;
    };
  }, [isEditing, editingId]);

  // Cambiando il tipo, la categoria selezionata potrebbe non appartenere
  // più all'elenco valido: la resettiamo per evitare invii incoerenti.
  // Guardia su `loadingCategories`: durante il passaggio tra tipo
  // income/expense, `categories` può contenere transitoriamente ancora la
  // lista del tipo precedente (lo stato si aggiorna solo a fetch concluso).
  // Senza questa guardia, in modifica di una transazione con tipo diverso
  // dal default del form, la categoria verrebbe azzerata prematuramente
  // prima che la lista corretta finisca di caricare.
  useEffect(() => {
    if (loadingCategories) return;
    if (categoryId !== null && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, loadingCategories]);

  // Rilascia l'object URL dell'anteprima quando cambia o si esce dallo screen.
  useEffect(() => {
    return () => {
      if (receiptUrl) URL.revokeObjectURL(receiptUrl);
    };
  }, [receiptUrl]);

  const applyPickerResult = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    setPendingReceipt({ uri: asset.uri, mimeType: asset.mimeType, fileName: asset.fileName });
  };

  // mediaTypes non specificato: il default di expo-image-picker sono già le immagini.
  const handlePickFromLibrary = async () => {
    setSubmitError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setSubmitError(new Error('Permesso negato: consenti l\'accesso alle foto per allegare uno scontrino.'));
        return;
      }
      applyPickerResult(await ImagePicker.launchImageLibraryAsync({ quality: 0.7 }));
    } catch (err) {
      setSubmitError(err);
    }
  };

  const handleTakePhoto = async () => {
    setSubmitError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setSubmitError(new Error('Permesso negato: consenti l\'accesso alla fotocamera.'));
        return;
      }
      applyPickerResult(await ImagePicker.launchCameraAsync({ quality: 0.7 }));
    } catch (err) {
      setSubmitError(err);
    }
  };

  const handleRemoveReceipt = async () => {
    // Foto scelta ma non ancora caricata: basta scartarla.
    if (pendingReceipt !== null) {
      setPendingReceipt(null);
      return;
    }
    if (!isEditing || !hasStoredReceipt) return;
    setReceiptBusy(true);
    setSubmitError(null);
    try {
      await transactionsApi.removeReceipt(editingId);
      if (receiptUrl) URL.revokeObjectURL(receiptUrl);
      setReceiptUrl(null);
      setHasStoredReceipt(false);
    } catch (err) {
      setSubmitError(err);
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleSubmit = async () => {
    const errors: Record<string, string> = {};
    const amountError = validatePositiveAmount(amount);
    if (amountError) errors.amount = amountError;
    if (categoryId === null) errors.category_id = 'Seleziona una categoria';
    if (!transactionDate) errors.transaction_date = 'Seleziona una data';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSaving(true);
    try {
      const payload = {
        type,
        category_id: categoryId as number,
        account_id: accountId,
        amount: Number(amount.replace(',', '.')),
        description: description.trim() || null,
        transaction_date: transactionDate,
      };
      const saved = isEditing
        ? await transactionsApi.update(editingId, payload)
        : await transactionsApi.create(payload);

      // La foto si carica solo ora: per una nuova transazione l'id esiste
      // soltanto dopo il salvataggio.
      if (pendingReceipt !== null) {
        await transactionsApi.uploadReceipt(saved.id, pendingReceipt);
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
      await transactionsApi.remove(editingId);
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

      <SegmentedControl
        value={type}
        onChange={(v) => setType(v)}
        options={[
          { value: 'expense', label: 'Uscita' },
          { value: 'income', label: 'Entrata' },
        ]}
      />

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

      <DateField
        label="Data"
        required
        value={transactionDate}
        onChange={setTransactionDate}
        error={fieldErrors.transaction_date}
      />

      {accounts.length > 0 ? (
        <>
          <Text style={styles.label}>Conto</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accountRow}>
            {accounts.map((a) => {
              const selected = a.id === accountId;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAccountId(a.id)}
                  style={[styles.accountChip, selected && styles.accountChipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={a.name}
                >
                  <Ionicons
                    name="wallet-outline"
                    size={16}
                    color={selected ? '#fff' : colors.textMuted}
                    style={styles.accountChipIcon}
                  />
                  <Text style={[styles.accountChipText, selected && styles.accountChipTextSelected]} numberOfLines={1}>
                    {a.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <TextField
        label="Descrizione"
        value={description}
        onChangeText={setDescription}
        placeholder="Facoltativa"
        error={fieldErrors.description}
      />

      <Text style={styles.label}>Foto scontrino</Text>
      {pendingReceipt || receiptUrl ? (
        <View style={styles.receiptWrap}>
          <Image
            source={{ uri: pendingReceipt?.uri ?? (receiptUrl as string) }}
            style={styles.receiptImage}
            resizeMode="cover"
            accessibilityLabel="Anteprima scontrino allegato"
          />
          {pendingReceipt ? <Text style={styles.receiptHint}>Verrà caricata al salvataggio.</Text> : null}
        </View>
      ) : (
        <Text style={styles.receiptHint}>Nessuna foto allegata.</Text>
      )}

      <View style={styles.receiptActions}>
        <Pressable
          onPress={handlePickFromLibrary}
          style={styles.receiptButton}
          accessibilityRole="button"
          accessibilityLabel="Scegli una foto dalla galleria"
          disabled={receiptBusy}
        >
          <Ionicons name="image-outline" size={18} color={colors.primary} style={styles.receiptButtonIcon} />
          <Text style={styles.receiptButtonText}>Scegli foto</Text>
        </Pressable>

        {Platform.OS !== 'web' ? (
          <Pressable
            onPress={handleTakePhoto}
            style={styles.receiptButton}
            accessibilityRole="button"
            accessibilityLabel="Scatta una foto"
            disabled={receiptBusy}
          >
            <Ionicons name="camera-outline" size={18} color={colors.primary} style={styles.receiptButtonIcon} />
            <Text style={styles.receiptButtonText}>Scatta foto</Text>
          </Pressable>
        ) : null}

        {pendingReceipt || hasStoredReceipt ? (
          <Pressable
            onPress={handleRemoveReceipt}
            style={styles.receiptButton}
            accessibilityRole="button"
            accessibilityLabel="Rimuovi la foto allegata"
            disabled={receiptBusy}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} style={styles.receiptButtonIcon} />
            <Text style={[styles.receiptButtonText, { color: colors.danger }]}>Rimuovi</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button label={isEditing ? 'Salva modifiche' : 'Aggiungi transazione'} onPress={handleSubmit} loading={saving} />
        {isEditing ? (
          <Button label="Elimina transazione" variant="danger" onPress={handleDelete} loading={deleting} style={styles.deleteBtn} />
        ) : null}
      </View>
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
    accountRow: { gap: spacing.sm, paddingVertical: spacing.xs, marginBottom: spacing.md },
    accountChip: {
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
    accountChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    accountChipIcon: { marginRight: spacing.xs },
    accountChipText: { ...typography.body, color: colors.text },
    accountChipTextSelected: { ...typography.bodyBold, color: '#fff' },
    receiptWrap: { marginBottom: spacing.sm },
    receiptImage: {
      width: '100%',
      height: 200,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.surfaceAlt,
    },
    receiptHint: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.sm },
    receiptActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    receiptButton: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      marginRight: spacing.sm,
      minHeight: 44,
    },
    receiptButtonIcon: { marginRight: spacing.xs },
    receiptButtonText: { ...typography.bodyBold, color: colors.primary },
    actions: { marginTop: spacing.sm },
    deleteBtn: { marginTop: spacing.sm },
  });
