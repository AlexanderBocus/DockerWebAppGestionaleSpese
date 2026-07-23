import { apiClient } from './client';
import { Budget, BudgetCreateRequest, BudgetUpdateRequest } from './types';

/** month: YYYY-MM su cui calcolare lo speso (default backend: mese corrente). */
export const budgetsApi = {
  list: (month?: string) =>
    apiClient
      .get<Budget[]>('/budgets', { params: month ? { month } : undefined })
      .then((r) => r.data),

  create: (payload: BudgetCreateRequest, month?: string) =>
    apiClient
      .post<Budget>('/budgets', payload, { params: month ? { month } : undefined })
      .then((r) => r.data),

  update: (id: number, payload: BudgetUpdateRequest, month?: string) =>
    apiClient
      .put<Budget>(`/budgets/${id}`, payload, { params: month ? { month } : undefined })
      .then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/budgets/${id}`).then((r) => r.data),
};
