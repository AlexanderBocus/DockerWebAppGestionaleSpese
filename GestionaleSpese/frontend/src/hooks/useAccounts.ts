import { useCallback, useEffect, useState } from 'react';
import { accountsApi } from '../api/accounts';
import { Account, AccountCreateRequest, AccountUpdateRequest } from '../api/types';

/** Conti/portafogli dell'utente con saldo calcolato lato backend. */
export function useAccounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accountsApi.list();
      setAccounts(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (payload: AccountCreateRequest) => {
    const created = await accountsApi.create(payload);
    await load();
    return created;
  }, [load]);

  const update = useCallback(async (id: number, payload: AccountUpdateRequest) => {
    const updated = await accountsApi.update(id, payload);
    await load();
    return updated;
  }, [load]);

  const remove = useCallback(async (id: number) => {
    await accountsApi.remove(id);
    await load();
  }, [load]);

  return { accounts, loading, error, reload: load, create, update, remove };
}
