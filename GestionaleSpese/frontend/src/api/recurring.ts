import { apiClient } from './client';
import {
  MarkPaidRequest,
  RecurringPayment,
  RecurringPaymentCreateRequest,
  RecurringPaymentExecution,
  RecurringPaymentUpdateRequest,
} from './types';

export const recurringApi = {
  list: () => apiClient.get<RecurringPayment[]>('/recurring').then((r) => r.data),

  get: (id: number) => apiClient.get<RecurringPayment>(`/recurring/${id}`).then((r) => r.data),

  create: (payload: RecurringPaymentCreateRequest) =>
    apiClient.post<RecurringPayment>('/recurring', payload).then((r) => r.data),

  update: (id: number, payload: RecurringPaymentUpdateRequest) =>
    apiClient.put<RecurringPayment>(`/recurring/${id}`, payload).then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/recurring/${id}`).then((r) => r.data),

  // BUG (verificato contro API reale): il backend risponde con l'oggetto
  // ExecutionOut "piatto" (id, recurring_payment_id, transaction_id,
  // due_date, paid_date, status, created_at), non con
  // { execution, transaction, payment } come assumeva questo tipo in
  // precedenza. Nessun crash a runtime perché il chiamante (useRecurring)
  // non legge questi campi e ricarica sempre via GET /recurring/{id}, ma
  // il tipo TS era comunque errato rispetto al contratto reale.
  markPaid: (id: number, payload: MarkPaidRequest) =>
    apiClient
      .post<RecurringPaymentExecution>(`/recurring/${id}/mark-paid`, payload)
      .then((r) => r.data),

  executions: (id: number) =>
    apiClient.get<RecurringPaymentExecution[]>(`/recurring/${id}/executions`).then((r) => r.data),
};
