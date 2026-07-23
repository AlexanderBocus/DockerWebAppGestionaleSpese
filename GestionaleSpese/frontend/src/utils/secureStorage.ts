import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * expo-secure-store non è implementato per la piattaforma web: su web
 * ricade su localStorage (solo per l'anteprima browser/dev, non usato
 * nelle build mobile dove SecureStore resta quello reale).
 */
const webStorage = {
  async getItemAsync(key: string): Promise<string | null> {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  },
  async setItemAsync(key: string, value: string): Promise<void> {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  async deleteItemAsync(key: string): Promise<void> {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export const secureStorage = Platform.OS === 'web' ? webStorage : SecureStore;
