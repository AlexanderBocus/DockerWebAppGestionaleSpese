import { useCallback, useEffect, useState } from 'react';
import { savingsApi } from '../api/savings';
import {
  SavingsContributionCreateRequest,
  SavingsGoal,
  SavingsGoalCreateRequest,
  SavingsGoalUpdateRequest,
} from '../api/types';

export function useSavings() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await savingsApi.list();
      setGoals(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (payload: SavingsGoalCreateRequest) => {
    const created = await savingsApi.create(payload);
    setGoals((prev) => [created, ...prev]);
    return created;
  }, []);

  const update = useCallback(async (id: number, payload: SavingsGoalUpdateRequest) => {
    const updated = await savingsApi.update(id, payload);
    setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
    return updated;
  }, []);

  const remove = useCallback(async (id: number) => {
    await savingsApi.remove(id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const addContribution = useCallback(async (goalId: number, payload: SavingsContributionCreateRequest) => {
    const contribution = await savingsApi.addContribution(goalId, payload);
    // Il current_amount aggiornato è autoritativo lato backend: ricarichiamo
    // il singolo progetto per restare coerenti invece di sommare in locale.
    const refreshed = await savingsApi.get(goalId);
    setGoals((prev) => prev.map((g) => (g.id === goalId ? refreshed : g)));
    return contribution;
  }, []);

  const removeContribution = useCallback(async (goalId: number, contributionId: number) => {
    await savingsApi.removeContribution(goalId, contributionId);
    const refreshed = await savingsApi.get(goalId);
    setGoals((prev) => prev.map((g) => (g.id === goalId ? refreshed : g)));
  }, []);

  return { goals, loading, error, reload: load, create, update, remove, addContribution, removeContribution };
}

export function useSavingsContributions(goalId: number | null) {
  const [contributions, setContributions] = useState<Awaited<ReturnType<typeof savingsApi.listContributions>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    if (goalId === null) return;
    setLoading(true);
    setError(null);
    try {
      const data = await savingsApi.listContributions(goalId);
      setContributions(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [goalId]);

  useEffect(() => {
    load();
  }, [load]);

  return { contributions, loading, error, reload: load };
}
