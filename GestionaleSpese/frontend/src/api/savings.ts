import { apiClient } from './client';
import {
  SavingsContribution,
  SavingsContributionCreateRequest,
  SavingsGoal,
  SavingsGoalCreateRequest,
  SavingsGoalUpdateRequest,
} from './types';

export const savingsApi = {
  list: () => apiClient.get<SavingsGoal[]>('/savings').then((r) => r.data),

  get: (id: number) => apiClient.get<SavingsGoal>(`/savings/${id}`).then((r) => r.data),

  create: (payload: SavingsGoalCreateRequest) =>
    apiClient.post<SavingsGoal>('/savings', payload).then((r) => r.data),

  update: (id: number, payload: SavingsGoalUpdateRequest) =>
    apiClient.put<SavingsGoal>(`/savings/${id}`, payload).then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/savings/${id}`).then((r) => r.data),

  listContributions: (goalId: number) =>
    apiClient.get<SavingsContribution[]>(`/savings/${goalId}/contributions`).then((r) => r.data),

  addContribution: (goalId: number, payload: SavingsContributionCreateRequest) =>
    apiClient
      .post<SavingsContribution>(`/savings/${goalId}/contributions`, payload)
      .then((r) => r.data),

  removeContribution: (goalId: number, contributionId: number) =>
    apiClient.delete<void>(`/savings/${goalId}/contributions/${contributionId}`).then((r) => r.data),
};
