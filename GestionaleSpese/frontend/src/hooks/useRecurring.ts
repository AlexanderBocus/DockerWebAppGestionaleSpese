import { useCallback, useEffect, useState } from 'react';
import { recurringApi } from '../api/recurring';
import {
  MarkPaidRequest,
  RecurringPayment,
  RecurringPaymentCreateRequest,
  RecurringPaymentUpdateRequest,
} from '../api/types';

export function useRecurring() {
  const [payments, setPayments] = useState<RecurringPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await recurringApi.list();
      // Ordina per prossima scadenza crescente: le più urgenti in cima.
      data.sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));
      setPayments(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (payload: RecurringPaymentCreateRequest) => {
    const created = await recurringApi.create(payload);
    setPayments((prev) => [...prev, created].sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)));
    return created;
  }, []);

  const update = useCallback(async (id: number, payload: RecurringPaymentUpdateRequest) => {
    const updated = await recurringApi.update(id, payload);
    setPayments((prev) => prev.map((p) => (p.id === id ? updated : p)));
    return updated;
  }, []);

  const remove = useCallback(async (id: number) => {
    await recurringApi.remove(id);
    setPayments((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const markPaid = useCallback(async (id: number, payload: MarkPaidRequest) => {
    const result = await recurringApi.markPaid(id, payload);
    // Ricarichiamo il singolo pagamento per ottenere next_due_date aggiornato
    // dal backend piuttosto che ricalcolarlo lato client.
    const refreshed = await recurringApi.get(id);
    setPayments((prev) => prev.map((p) => (p.id === id ? refreshed : p)));
    return result;
  }, []);

  return { payments, loading, error, reload: load, create, update, remove, markPaid };
}
