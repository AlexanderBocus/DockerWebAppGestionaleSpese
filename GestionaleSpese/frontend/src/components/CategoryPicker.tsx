import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Category } from '../api/types';
import { radius, spacing, typography } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useTheme } from '../theme/ThemeContext';
import { useThemedStyles } from '../theme/useThemedStyles';

interface CategoryPickerProps {
  label?: string;
  categories: Category[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  error?: string | null;
  required?: boolean;
}

/** Fallback sicuro se `icon` non è un nome Ionicons valido/riconosciuto. */
const FALLBACK_ICON = 'pricetag-outline' as const;

export function CategoryPicker({ label = 'Categoria', categories, selectedId, onSelect, error, required }: CategoryPickerProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {categories.map((cat) => {
          const selected = cat.id === selectedId;
          return (
            <Pressable
              key={cat.id}
              onPress={() => onSelect(cat.id)}
              style={[
                styles.chip,
                { borderColor: cat.color ?? colors.border },
                selected && { backgroundColor: cat.color ?? colors.primary },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={cat.name}
            >
              <Ionicons
                name={(cat.icon as any) ?? FALLBACK_ICON}
                size={16}
                color={selected ? '#fff' : cat.color ?? colors.textMuted}
                style={styles.icon}
              />
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{cat.name}</Text>
            </Pressable>
          );
        })}
        {categories.length === 0 ? <Text style={styles.emptyText}>Nessuna categoria disponibile</Text> : null}
      </ScrollView>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
  row: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
    minHeight: 44,
  },
  icon: { marginRight: spacing.xs },
  chipText: { ...typography.body, color: colors.text },
  chipTextSelected: { ...typography.bodyBold, color: '#fff' },
  emptyText: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
  });
