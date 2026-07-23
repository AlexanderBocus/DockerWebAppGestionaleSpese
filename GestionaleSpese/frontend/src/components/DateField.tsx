import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/theme';
import { AppTheme } from '../theme/theme';
import { useThemedStyles } from '../theme/useThemedStyles';
import { formatDate } from '../utils/format';

interface DateFieldProps {
  label: string;
  value: string; // ISO YYYY-MM-DD, può essere ''
  onChange: (isoDate: string) => void;
  error?: string | null;
  required?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Selettore data nativo, coerente con il formato ISO 8601 richiesto dal backend. */
export function DateField({ label, value, onChange, error, required, minimumDate, maximumDate }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const styles = useThemedStyles(makeStyles);
  const dateValue = value ? new Date(`${value}T00:00:00`) : new Date();

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed') return;
    if (selected) onChange(toIso(selected));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.input, error ? styles.inputError : null]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDate(value) : 'seleziona data'}`}
      >
        <Text style={value ? styles.valueText : styles.placeholderText}>
          {value ? formatDate(value) : 'Seleziona data'}
        </Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={dateValue}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={handleChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      ) : null}
      {Platform.OS === 'ios' && open ? (
        <Pressable
          onPress={() => setOpen(false)}
          style={styles.doneButton}
          accessibilityRole="button"
          accessibilityLabel="Chiudi selezione data"
          hitSlop={8}
        >
          <Text style={styles.doneText}>Fatto</Text>
        </Pressable>
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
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
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  inputError: { borderColor: colors.danger },
  valueText: { ...typography.body, color: colors.text },
  placeholderText: { ...typography.body, color: colors.textMuted },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
  doneButton: { alignSelf: 'flex-end', paddingVertical: spacing.sm },
  doneText: { ...typography.bodyBold, color: colors.primary },
  });
