import { useCallback, useEffect, useState } from 'react';
import { statsApi } from '../api/stats';
import { StatsInsights } from '../api/types';

/**
 * Insight avanzati della dashboard (confronto mese-su-mese, proiezione di
 * fine mese, saldo netto cumulato, top categorie di spesa). `month` YYYY-MM
 * opzionale; se omesso il backend usa il mese corrente.
 */
export function useInsights(month?: string) {
  const [insights, setInsights] = useState<StatsInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await statsApi.insights(month ? { month } : undefined);
      setInsights(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  return { insights, loading, error, reload: load };
}
