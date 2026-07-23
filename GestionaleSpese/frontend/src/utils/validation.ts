/**
 * Validazione client-side "best effort": allineata alla password policy
 * (min 12 caratteri, vedi docs/PROJECT_BRIEF.md) ma sempre subordinata al
 * backend, che resta l'autorità finale. Qui intercettiamo solo gli errori
 * più ovvi per dare feedback immediato; i field_errors del backend
 * vengono sempre mostrati quando presenti (vedi useFieldErrors).
 */

export const PASSWORD_MIN_LENGTH = 12;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email obbligatoria';
  if (!EMAIL_REGEX.test(email.trim())) return 'Formato email non valido';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password obbligatoria';
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `La password deve contenere almeno ${PASSWORD_MIN_LENGTH} caratteri`;
  }
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (!confirmation) return 'Conferma password obbligatoria';
  if (password !== confirmation) return 'Le password non coincidono';
  return null;
}

export function validateFullName(fullName: string): string | null {
  if (!fullName.trim()) return 'Nome completo obbligatorio';
  return null;
}

export function validateRequired(value: string, label: string): string | null {
  if (!value.trim()) return `${label} obbligatorio`;
  return null;
}

export function validatePositiveAmount(value: string): string | null {
  if (!value.trim()) return 'Importo obbligatorio';
  const n = Number(value.replace(',', '.'));
  if (Number.isNaN(n)) return 'Importo non valido';
  if (n <= 0) return "L'importo deve essere maggiore di 0";
  return null;
}
