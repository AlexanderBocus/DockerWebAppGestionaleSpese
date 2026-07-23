import { useCallback, useEffect, useState } from 'react';
import { transactionsApi } from '../api/transactions';
import {
  Transaction,
  TransactionCreateRequest,
  TransactionListQuery,
  TransactionUpdateRequest,
} from '../api/types';

const DEFAULT_PAGE_SIZE = 20;

/**
 * Lista transazioni con filtri (usato sia dallo screen Entrate/Uscite con
 * filtri impliciti sia dallo Storico con filtri espliciti period/categoria/
 * tipo) e paginazione "carica altro".
 */
export function useTransactions(query: TransactionListQuery) {
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const pageSize = query.page_size ?? DEFAULT_PAGE_SIZE;

  const load = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await transactionsApi.list({ ...query, page: targetPage, page_size: pageSize });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(res.page);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(query), pageSize]
  );

  useEffect(() => {
    load(1, false);
  }, [load]);

  const hasMore = items.length < total;

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    load(page + 1, true);
  }, [loading, loadingMore, hasMore, page, load]);

  const refresh = useCallback(() => load(1, false), [load]);

  const create = useCallback(
    async (payload: TransactionCreateRequest) => {
      const created = await transactionsApi.create(payload);
      await refresh();
      return created;
    },
    [refresh]
  );

  const update = useCallback(
    async (id: number, payload: TransactionUpdateRequest) => {
      const updated = await transactionsApi.update(id, payload);
      setItems((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return updated;
    },
    []
  );

  const remove = useCallback(async (id: number) => {
    await transactionsApi.remove(id);
    setItems((prev) => prev.filter((t) => t.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
  }, []);

  return { items, total, loading, loadingMore, error, hasMore, loadMore, refresh, create, update, remove };
}
