import { Alert } from 'react-native';

/** Conferma nativa prima di un'azione distruttiva (es. eliminazione). */
export function confirmAndRun(options: { title: string; message?: string; confirmLabel?: string }, action: () => void) {
  Alert.alert(options.title, options.message, [
    { text: 'Annulla', style: 'cancel' },
    { text: options.confirmLabel ?? 'Elimina', style: 'destructive', onPress: action },
  ]);
}
