import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useCategories } from '../../hooks/useCategories';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { confirmAndRun } from '../../utils/confirm';
import { validateRequired } from '../../utils/validation';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'CategoryManager'>;

const ICON_OPTIONS = [
  'pricetag-outline',
  'cash-outline',
  'cart-outline',
  'home-outline',
  'car-outline',
  'medkit-outline',
  'game-controller-outline',
  'airplane-outline',
  'gift-outline',
  'trending-up-outline',
  'shield-checkmark-outline',
  'play-circle-outline',
  'barbell-outline',
  'laptop-outline',
  'restaurant-outline',
  'ellipsis-horizontal-outline',
] as const;

const TYPE_LABELS: Record<Props['route']['params']['type'], string> = {
  income: 'Entrate',
  expense: 'Uscite',
  saving: 'Risparmio',
  recurring: 'Pagamenti ricorrenti',
};

export function CategoryManagerScreen({ route, navigation }: Props) {
  const { type } = route.params;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { defaultCategories, customCategories, loading, error, create, update, remove } = useCategories(type);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0]);
  const [color, setColor] = useState<string>(colors.chartPalette[0]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    navigation.setOptions({ title: `Categorie · ${TYPE_LABELS[type]}` });
  }, [navigation, type]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setIcon(ICON_OPTIONS[0]);
    setColor(colors.chartPalette[0]);
    setFieldErrors({});
  };

  const startEdit = (id: number, currentName: string, currentIcon: string | null, currentColor: string | null) => {
    setEditingId(id);
    setName(currentName);
    setIcon(currentIcon ?? ICON_OPTIONS[0]);
    setColor(currentColor ?? colors.chartPalette[0]);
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
      if (editingId !== null) {
        await update(editingId, { name: name.trim(), icon, color });
      } else {
        await create({ name: name.trim(), icon, color });
      }
      resetForm();
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    confirmAndRun(
      { title: 'Eliminare la categoria?', message: 'Le transazioni collegate potrebbero essere riassegnate a "Altro".' },
      async () => {
        try {
          await remove(id);
          if (editingId === id) resetForm();
        } catch (err) {
          setSubmitError(err);
        }
      }
    );
  };

  if (loading) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={submitError} />

      <Text style={styles.sectionTitle}>Categorie predefinite</Text>
      <View style={styles.list}>
        {defaultCategories.map((c) => (
          <View key={c.id} style={styles.readonlyRow}>
            <Ionicons name={(c.icon as any) ?? 'pricetag-outline'} size={20} color={c.color ?? colors.textMuted} style={styles.rowIcon} />
            <Text style={styles.readonlyText}>{c.name}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Categorie personalizzate</Text>
      <View style={styles.list}>
        {customCategories.length === 0 ? <Text style={styles.emptyText}>Nessuna categoria personalizzata</Text> : null}
        {customCategories.map((c) => (
          <View key={c.id} style={styles.customRow}>
            <Ionicons name={(c.icon as any) ?? 'pricetag-outline'} size={20} color={c.color ?? colors.textMuted} style={styles.rowIcon} />
            <Text style={styles.readonlyText}>{c.name}</Text>
            <View style={styles.rowActions}>
              <Pressable
                onPress={() => startEdit(c.id, c.name, c.icon, c.color)}
                accessibilityRole="button"
                accessibilityLabel={`Modifica ${c.name}`}
                hitSlop={13}
              >
                <Ionicons name="create-outline" size={20} color={colors.primary} />
              </Pressable>
              <Pressable
                onPress={() => handleDelete(c.id)}
                accessibilityRole="button"
                accessibilityLabel={`Elimina ${c.name}`}
                hitSlop={13}
                style={styles.deleteIcon}
              >
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>{editingId !== null ? 'Modifica categoria' : 'Nuova categoria'}</Text>
      <TextField label="Nome" required value={name} onChangeText={setName} error={fieldErrors.name} />

      <Text style={styles.label}>Icona</Text>
      <View style={styles.pickerRow}>
        {ICON_OPTIONS.map((opt) => (
          <Pressable
            key={opt}
            onPress={() => setIcon(opt)}
            style={[styles.iconOption, icon === opt && { borderColor: color, backgroundColor: color + '22' }]}
            accessibilityRole="button"
            accessibilityLabel={`Icona ${opt}`}
            accessibilityState={{ selected: icon === opt }}
          >
            <Ionicons name={opt as any} size={20} color={icon === opt ? color : colors.textMuted} />
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Colore</Text>
      <View style={styles.pickerRow}>
        {colors.chartPalette.map((opt) => (
          <Pressable
            key={opt}
            onPress={() => setColor(opt)}
            style={[styles.colorOption, { backgroundColor: opt }, color === opt && styles.colorOptionSelected]}
            accessibilityRole="button"
            accessibilityLabel={`Colore ${opt}`}
            accessibilityState={{ selected: color === opt }}
            hitSlop={6}
          />
        ))}
      </View>

      <View style={styles.formActions}>
        <Button
          label={editingId !== null ? 'Salva modifiche' : 'Crea categoria'}
          onPress={handleSubmit}
          loading={saving}
        />
        {editingId !== null ? <Button label="Annulla modifica" variant="text" onPress={resetForm} /> : null}
      </View>
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    sectionTitle: { ...typography.h2, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
    list: { marginBottom: spacing.sm },
    readonlyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
    customRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    rowIcon: { marginRight: spacing.sm },
    readonlyText: { ...typography.body, color: colors.text, flex: 1 },
    rowActions: { flexDirection: 'row', gap: spacing.md },
    deleteIcon: { marginLeft: spacing.md },
    emptyText: { ...typography.caption, color: colors.textMuted },
    label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
    pickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    iconOption: {
      width: 44,
      height: 44,
      borderRadius: radius.sm,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorOption: { width: 32, height: 32, borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent' },
    colorOptionSelected: { borderColor: colors.text },
    formActions: { marginTop: spacing.sm, marginBottom: spacing.xl },
  });
