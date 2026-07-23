import { useCallback, useEffect, useState } from 'react';
import { statsApi } from '../api/stats';
import {
  StatsByCategory,
  StatsSavingsProgress,
  StatsSummary,
  StatsTrendPoint,
  TransactionType,
} from '../api/types';

export interface DashboardFilters {
  period: 'month' | 'year';
  date: string; // YYYY-MM per month, YYYY per year
  granularity: 'day' | 'week' | 'month';
  trendStart: string;
  trendEnd: string;
  categoryType: TransactionType;
}

export function useDashboardStats(filters: DashboardFilters) {
  const [summary, setSummary] = useState<StatsSummary | null>(null);
  const [byCategory, setByCategory] = useState<StatsByCategory[]>([]);
  const [trend, setTrend] = useState<StatsTrendPoint[]>([]);
  const [savingsProgress, setSavingsProgress] = useState<StatsSavingsProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, byCategoryRes, trendRes, savingsRes] = await Promise.all([
        statsApi.summary({ period: filters.period, date: filters.date }),
        statsApi.byCategory({ type: filters.categoryType, start_date: filters.trendStart, end_date: filters.trendEnd }),
        statsApi.trend({ granularity: filters.granularity, start_date: filters.trendStart, end_date: filters.trendEnd }),
        statsApi.savingsProgress(),
      ]);
      setSummary(summaryRes);
      setByCategory(byCategoryRes);
      setTrend(trendRes);
      setSavingsProgress(savingsRes);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters.period, filters.date, filters.granularity, filters.trendStart, filters.trendEnd, filters.categoryType]);

  useEffect(() => {
    load();
  }, [load]);

  return { summary, byCategory, trend, savingsProgress, loading, error, reload: load };
}
