import axios, { AxiosError, AxiosHeaders, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import Constants from 'expo-constants';
import { secureStorage as SecureStore } from '../utils/secureStorage';
import { ApiErrorBody } from './types';

// EXPO_PUBLIC_* è iniettato da Expo a build/runtime da .env (vedi frontend/README.md).
// Fallback locale utile solo in web/simulator sulla stessa macchina del backend.
const FALLBACK_BASE_URL = 'http://localhost:8000/api';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  FALLBACK_BASE_URL;

export const TOKEN_STORAGE_KEY = 'gfp_access_token';

/** Classe di errore uniforme usata in tutta l'app per mostrare detail/field_errors. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly detail: string;
  readonly fieldErrors: Record<string, string> | undefined;

  constructor(status: number | null, body: Partial<ApiErrorBody> | undefined, fallbackMessage: string) {
    const detail = body?.detail ?? fallbackMessage;
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.fieldErrors = body?.field_errors;
  }
}

/** Callback impostata da AuthContext per reagire a un 401 globale (logout + redirect). */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  // /auth/register e /auth/login non richiedono token (vedi API_CONTRACT.md).
  const isPublicAuthRoute =
    typeof config.url === 'string' && /\/auth\/(login|register)$/.test(config.url);

  if (!isPublicAuthRoute) {
    const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
    if (token) {
      const headers = AxiosHeaders.from(config.headers);
      headers.set('Authorization', `Bearer ${token}`);
      config.headers = headers;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => {
    const status = error.response?.status ?? null;
    const body = error.response?.data;

    if (status === 401) {
      // Sessione scaduta/non valida: notifica AuthContext per logout + redirect a login.
      onUnauthorized?.();
    }

    const fallback =
      status === null
        ? 'Impossibile contattare il server. Verifica la connessione e l\'indirizzo API configurato.'
        : 'Si è verificato un errore imprevisto. Riprova.';

    return Promise.reject(new ApiError(status, body, fallback));
  }
);
