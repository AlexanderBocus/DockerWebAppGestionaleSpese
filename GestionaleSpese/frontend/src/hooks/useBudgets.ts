import { useCallback, useEffect, useState } from 'react';
import { budgetsApi } from '../api/budgets';
import { Budget, BudgetCreateRequest, BudgetUpdateRequest } from '../api/types';

/**
 * Gestisce i budget mensili per categoria. `month` (YYYY-MM) determina il
 * mese su cui il backend calcola lo speso; se omesso, usa il mese corrente.
 */
export function useBudgets(month?: string) {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await budgetsApi.list(month);
      setBudgets(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(
    async (payload: BudgetCreateRequest) => {
      const created = await budgetsApi.create(payload, month);
      setBudgets((prev) => [...prev, created].sort((a, b) => a.category_name.localeCompare(b.category_name)));
      return created;
    },
    [month]
  );

  const update = useCallback(
    async (id: number, payload: BudgetUpdateRequest) => {
      const updated = await budgetsApi.update(id, payload, month);
      setBudgets((prev) => prev.map((b) => (b.id === id ? updated : b)));
      return updated;
    },
    [month]
  );

  const remove = useCallback(async (id: number) => {
    await budgetsApi.remove(id);
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  return { budgets, loading, error, reload: load, create, update, remove };
}
