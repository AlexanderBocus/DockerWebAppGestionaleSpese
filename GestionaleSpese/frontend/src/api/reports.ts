import * as FileSystem from 'expo-file-system/legacy';
import { secureStorage as SecureStore } from '../utils/secureStorage';
import { API_BASE_URL, ApiError, TOKEN_STORAGE_KEY } from './client';
import { ReportPdfQuery } from './types';

/**
 * Il report PDF è un binary stream (application/pdf), non JSON: non passa
 * per apiClient/axios ma per expo-file-system, che scarica direttamente su
 * disco e ci evita di gestire base64/arraybuffer in RN. Il file scaricato
 * viene poi aperto/condiviso con expo-sharing (vedi ReportScreen).
 */
function buildQueryString(query: ReportPdfQuery): string {
  const params = new URLSearchParams();
  if (query.start_date) params.set('start_date', query.start_date);
  if (query.end_date) params.set('end_date', query.end_date);
  if (query.category_id !== undefined) params.set('category_id', String(query.category_id));
  if (query.type) params.set('type', query.type);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export async function downloadReportPdf(query: ReportPdfQuery): Promise<string> {
  const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  const url = `${API_BASE_URL}/reports/pdf${buildQueryString(query)}`;
  const targetUri = `${FileSystem.cacheDirectory}resoconto-${Date.now()}.pdf`;

  const result = await FileSystem.downloadAsync(url, targetUri, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (result.status < 200 || result.status >= 300) {
    // Il body dell'errore in questo caso è probabilmente JSON (ApiErrorBody)
    // anche se la richiesta punta a un endpoint "binario": proviamo a
    // leggerlo come testo per estrarre un messaggio utile, senza bloccare
    // se il parsing fallisce.
    let detail = 'Impossibile generare il report PDF.';
    try {
      const text = await FileSystem.readAsStringAsync(result.uri);
      const parsed = JSON.parse(text);
      if (parsed?.detail) detail = parsed.detail;
    } catch {
      // ignora: manteniamo il messaggio generico
    }
    throw new ApiError(result.status, { detail }, detail);
  }

  return result.uri;
}
