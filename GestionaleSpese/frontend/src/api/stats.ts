import { apiClient } from './client';
import {
  StatsByCategory,
  StatsInsights,
  StatsSavingsProgress,
  StatsSummary,
  StatsTrendPoint,
  TransactionType,
} from './types';

export const statsApi = {
  summary: (params: { period: 'month' | 'year'; date: string }) =>
    apiClient.get<StatsSummary>('/stats/summary', { params }).then((r) => r.data),

  byCategory: (params: { type: TransactionType; start_date?: string; end_date?: string }) =>
    apiClient.get<StatsByCategory[]>('/stats/by-category', { params }).then((r) => r.data),

  trend: (params: { granularity: 'day' | 'week' | 'month'; start_date?: string; end_date?: string }) =>
    apiClient.get<StatsTrendPoint[]>('/stats/trend', { params }).then((r) => r.data),

  savingsProgress: () =>
    apiClient.get<StatsSavingsProgress[]>('/stats/savings-progress').then((r) => r.data),

  insights: (params?: { month?: string }) =>
    apiClient.get<StatsInsights>('/stats/insights', { params }).then((r) => r.data),
};
