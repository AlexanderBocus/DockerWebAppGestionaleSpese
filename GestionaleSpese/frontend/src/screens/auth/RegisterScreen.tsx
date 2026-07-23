import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { ErrorBanner, extractFieldErrors } from '../../components/ErrorBanner';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { spacing, typography } from '../../theme/theme';
import { AppTheme } from '../../theme/theme';
import { useThemedStyles } from '../../theme/useThemedStyles';
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
} from '../../utils/validation';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const styles = useThemedStyles(makeStyles);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const errors: Record<string, string> = {};
    const fullNameError = validateFullName(fullName);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmationError = validatePasswordConfirmation(password, passwordConfirmation);
    if (fullNameError) errors.full_name = fullNameError;
    if (emailError) errors.email = emailError;
    if (passwordError) errors.password = passwordError;
    if (confirmationError) errors.password_confirmation = confirmationError;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
        full_name: fullName.trim(),
      });
    } catch (err) {
      setSubmitError(err);
      setFieldErrors(extractFieldErrors(err) ?? {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Crea il tuo account</Text>
      </View>

      <ErrorBanner error={submitError} />

      <TextField
        label="Nome completo"
        required
        value={fullName}
        onChangeText={setFullName}
        autoComplete="name"
        error={fieldErrors.full_name}
      />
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
        autoComplete="password-new"
        hint={`Minimo ${PASSWORD_MIN_LENGTH} caratteri`}
        error={fieldErrors.password}
      />
      <TextField
        label="Conferma password"
        required
        value={passwordConfirmation}
        onChangeText={setPasswordConfirmation}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password-new"
        error={fieldErrors.password_confirmation}
      />

      <Button label="Registrati" onPress={handleSubmit} loading={loading} style={styles.submit} />

      <Button label="Hai già un account? Accedi" variant="text" onPress={() => navigation.navigate('Login')} />
    </Screen>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    header: { marginTop: spacing.xl, marginBottom: spacing.lg, alignItems: 'center' },
    title: { ...typography.h1, color: colors.primary, textAlign: 'center' },
    submit: { marginTop: spacing.sm, marginBottom: spacing.sm },
  });
