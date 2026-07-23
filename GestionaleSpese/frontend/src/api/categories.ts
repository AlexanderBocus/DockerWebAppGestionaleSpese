import { apiClient } from './client';
import { Category, CategoryCreateRequest, CategoryType, CategoryUpdateRequest } from './types';

export const categoriesApi = {
  list: (type: CategoryType) =>
    apiClient.get<Category[]>('/categories', { params: { type } }).then((r) => r.data),

  create: (payload: CategoryCreateRequest) =>
    apiClient.post<Category>('/categories', payload).then((r) => r.data),

  update: (id: number, payload: CategoryUpdateRequest) =>
    apiClient.put<Category>(`/categories/${id}`, payload).then((r) => r.data),

  remove: (id: number) => apiClient.delete<void>(`/categories/${id}`).then((r) => r.data),
};
