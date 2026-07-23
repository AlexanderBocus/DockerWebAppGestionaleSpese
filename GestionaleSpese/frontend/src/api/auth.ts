import { apiClient } from './client';
import { LoginRequest, LoginResponse, MeResponse, RegisterRequest, RegisterResponse } from './types';

export const authApi = {
  register: (payload: RegisterRequest) =>
    apiClient.post<RegisterResponse>('/auth/register', payload).then((r) => r.data),

  login: (payload: LoginRequest) =>
    apiClient.post<LoginResponse>('/auth/login', payload).then((r) => r.data),

  me: () => apiClient.get<MeResponse>('/auth/me').then((r) => r.data),
};
