import { Platform } from 'react-native';
import { apiClient } from './client';
import {
  PaginatedResponse,
  Transaction,
  TransactionCreateRequest,
  TransactionListQuery,
  TransactionUpdateRequest,
} from './types';

/** Immagine scelta dall'utente (expo-image-picker) da allegare a una transazione. */
export interface ReceiptAsset {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}

export const transactionsApi = {
  list: (query: TransactionListQuery) =>
    apiClient
      .get<PaginatedResponse<Transaction>>('/transactions', { params: query })
      .then((r) => r.data),

  get: (id: number) => apiClient.get<Transaction>(`/transactions/${id}`).then((r) => r.data),

  create: (payload: TransactionCreateRequest) =>
    apiClient.post<Transaction>('/transactions', payload).then((r) => r.data),

  update: (id: number, payload: TransactionUpdateRequest) =>
    apiClient.put<Transaction>(`/transactions/${id}`, payload).then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/transactions/${id}`).then((r) => r.data),

  /**
   * Carica la foto dello scontrino. Su web l'uri del picker è un blob:/data:
   * URL da convertire in Blob; su nativo si passa il descrittore {uri,name,type}
   * che FormData di React Native sa gestire.
   *
   * Content-Type esplicitamente `undefined`: l'istanza axios ha come default
   * application/json, mentre qui serve che sia il browser a impostare
   * multipart/form-data con il boundary corretto.
   */
  uploadReceipt: async (id: number, asset: ReceiptAsset): Promise<Transaction> => {
    const form = new FormData();
    const name = asset.fileName ?? `receipt_${id}.jpg`;
    const type = asset.mimeType ?? 'image/jpeg';

    if (Platform.OS === 'web') {
      const blob = await (await fetch(asset.uri)).blob();
      form.append('file', blob, name);
    } else {
      form.append('file', { uri: asset.uri, name, type } as unknown as Blob);
    }

    const res = await apiClient.post<Transaction>(`/transactions/${id}/receipt`, form, {
      headers: { 'Content-Type': undefined },
    });
    return res.data;
  },

  /**
   * Scarica l'allegato come object URL utilizzabile in <Image source={{uri}}>.
   * Passa dall'istanza axios per includere il token; chi lo usa deve
   * revocare l'URL (URL.revokeObjectURL) quando non serve più.
   */
  receiptObjectUrl: async (id: number): Promise<string> => {
    const res = await apiClient.get(`/transactions/${id}/receipt`, { responseType: 'blob' });
    return URL.createObjectURL(res.data as Blob);
  },

  removeReceipt: (id: number) =>
    apiClient.delete<Transaction>(`/transactions/${id}/receipt`).then((r) => r.data),
};
