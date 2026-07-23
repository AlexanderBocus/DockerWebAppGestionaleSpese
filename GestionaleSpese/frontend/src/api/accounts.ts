import { apiClient } from './client';
import { Account, AccountCreateRequest, AccountUpdateRequest } from './types';

export const accountsApi = {
  list: () => apiClient.get<Account[]>('/accounts').then((r) => r.data),

  create: (payload: AccountCreateRequest) =>
    apiClient.post<Account>('/accounts', payload).then((r) => r.data),

  update: (id: number, payload: AccountUpdateRequest) =>
    apiClient.put<Account>(`/accounts/${id}`, payload).then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/accounts/${id}`).then((r) => r.data),
};
