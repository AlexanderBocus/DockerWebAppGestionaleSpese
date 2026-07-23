import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../context/AuthContext';
import { spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { validateEmail, validateRequired } from '../../utils/validation';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const emailError = validateEmail(email);
    const passwordError = validateRequired(password, 'Password');
    if (emailError || passwordError) {
      setFieldErrors({
        ...(emailError ? { email: emailError } : {}),
        ...(passwordError ? { password: passwordError } : {}),
      });
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.toggleRow}>
        <ThemeToggle />
      </View>
      <View style={styles.header}>
        <Text style={styles.title}>Gestionale Finanza Personale</Text>
        <Text style={styles.subtitle}>Accedi al tuo account</Text>
      </View>

      <ErrorBanner error={submitError} />

      <TextField
        label="Email"
        required
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        error={fieldErrors.email}
      />
      <TextField
        label="Password"
        required
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        error={fieldErrors.password}
      />

      <Button label="Accedi" onPress={handleSubmit} loading={loading} style={styles.submit} />

      <Button
        label="Non hai un account? Registrati"
        variant="text"
        onPress={() => navigation.navigate('Register')}
      />
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    toggleRow: { alignItems: 'flex-end', marginTop: spacing.sm },
    header: { marginTop: spacing.md, marginBottom: spacing.lg, alignItems: 'center' },
    title: { ...typography.h1, color: colors.primary, textAlign: 'center' },
    subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },
    submit: { marginTop: spacing.sm, marginBottom: spacing.sm },
  });
