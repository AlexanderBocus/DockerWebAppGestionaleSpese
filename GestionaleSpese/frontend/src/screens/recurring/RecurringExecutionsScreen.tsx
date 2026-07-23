import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { recurringApi } from '../../api/recurring';
import { RecurringPaymentExecution } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { LoadingView } from '../../components/LoadingView';
import { Screen } from '../../components/Screen';
import { radius, spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useTheme } from '../../theme/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { executionStatusLabel, formatDate } from '../../utils/format';
import { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'RecurringExecutions'>;

export function RecurringExecutionsScreen({ route }: Props) {
  const { id } = route.params;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [executions, setExecutions] = useState<RecurringPaymentExecution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const statusStyle = (status: string) => {
    if (status === 'paid') return { color: colors.income };
    if (status === 'skipped') return { color: colors.textMuted };
    return { color: colors.warning };
  };

  useEffect(() => {
    recurringApi
      .executions(id)
      .then(setExecutions)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingView />;

  return (
    <Screen>
      <ErrorBanner error={error} />
      {executions.length === 0 ? (
        <EmptyState title="Nessuna esecuzione registrata" />
      ) : (
        executions.map((ex) => (
          <View key={ex.id} style={styles.row}>
            <View>
              <Text style={styles.dueDate}>Scadenza {formatDate(ex.due_date)}</Text>
              {ex.paid_date ? <Text style={styles.paidDate}>Pagato il {formatDate(ex.paid_date)}</Text> : null}
            </View>
            <Text style={[styles.status, statusStyle(ex.status)]}>{executionStatusLabel(ex.status)}</Text>
          </View>
        ))
      )}
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    dueDate: { ...typography.bodyBold, color: colors.text },
    paidDate: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
    status: { ...typography.bodyBold },
  });
