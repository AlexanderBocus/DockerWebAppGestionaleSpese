import { useCallback, useEffect, useRef, useState } from 'react';
import { categoriesApi } from '../api/categories';
import { Category, CategoryCreateRequest, CategoryType, CategoryUpdateRequest } from '../api/types';

/**
 * Categorie per un dato `type` (income|expense|saving|recurring):
 * predefinite (is_default, non modificabili) + personalizzate dell'utente.
 * Usato sia dai form di creazione/modifica sia dallo screen di gestione
 * categorie personalizzate.
 */
export function useCategories(type: CategoryType) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Se `type` cambia rapidamente (es. toggle income/expense in un form),
  // una risposta più vecchia potrebbe risolversi dopo una più recente:
  // il ref tiene traccia dell'ultima richiesta effettivamente in corso per
  // scartare risposte "stale" invece di sovrascrivere dati più freschi.
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await categoriesApi.list(type);
      if (requestIdRef.current === requestId) setCategories(data);
    } catch (err) {
      if (requestIdRef.current === requestId) setError(err);
    } finally {
      if (requestIdRef.current === requestId) setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(
    async (payload: Omit<CategoryCreateRequest, 'type'>) => {
      const created = await categoriesApi.create({ ...payload, type });
      setCategories((prev) => [...prev, created]);
      return created;
    },
    [type]
  );

  const update = useCallback(async (id: number, payload: CategoryUpdateRequest) => {
    const updated = await categoriesApi.update(id, payload);
    setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
    return updated;
  }, []);

  const remove = useCallback(async (id: number) => {
    await categoriesApi.remove(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const customCategories = categories.filter((c) => !c.is_default);
  const defaultCategories = categories.filter((c) => c.is_default);

  return { categories, defaultCategories, customCategories, loading, error, reload: load, create, update, remove };
}
