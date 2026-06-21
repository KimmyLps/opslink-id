import axios from 'axios';
import type { AdminUser, Client } from '../types';

const http = axios.create({ baseURL: '/admin', withCredentials: true });

http.interceptors.request.use(config => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export interface CreateClientPayload {
  name: string;
  description?: string;
  logo_url?: string;
  redirect_uris: string[];
  allowed_scopes?: string[];
}

export const adminApi = {
  getUsers: (params?: { search?: string; page?: number; limit?: number }): Promise<{ users: AdminUser[]; total: number }> =>
    http.get('/users', { params }).then(r => r.data),
  updateRole: (id: string, role: 'user' | 'admin'): Promise<{ user: AdminUser }> =>
    http.patch(`/users/${id}/role`, { role }).then(r => r.data),
  toggleActive: (id: string, is_active: boolean): Promise<{ user: AdminUser }> =>
    http.patch(`/users/${id}/active`, { is_active }).then(r => r.data),
  deleteUser: (id: string): Promise<void> => http.delete(`/users/${id}`).then(r => r.data),

  getClients: (): Promise<{ clients: Client[] }> => http.get('/clients').then(r => r.data),
  createClient: (data: CreateClientPayload): Promise<{ client: Client; rawSecret: string }> =>
    http.post('/clients', data).then(r => r.data),
  updateClient: (id: string, data: Partial<CreateClientPayload & { is_active: boolean }>): Promise<{ client: Client }> =>
    http.put(`/clients/${id}`, data).then(r => r.data),
  rotateSecret: (id: string): Promise<{ rawSecret: string }> =>
    http.post(`/clients/${id}/rotate-secret`).then(r => r.data),
  deleteClient: (id: string): Promise<void> => http.delete(`/clients/${id}`).then(r => r.data),
};
