import axios from 'axios';
import type { User } from '../types';

const http = axios.create({ baseURL: '/auth', withCredentials: true });

http.interceptors.request.use(config => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  r => r,
  async err => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true;
      try {
        const { data } = await axios.post('/auth/refresh', {}, { withCredentials: true });
        localStorage.setItem('access_token', data.accessToken);
        err.config.headers.Authorization = `Bearer ${data.accessToken}`;
        return http(err.config);
      } catch {
        localStorage.removeItem('access_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

const authApi = {
  me: (): Promise<{ user: User }> => http.get('/me').then(r => r.data),
  login: (email: string, password: string): Promise<{ accessToken: string; user: User }> =>
    http.post('/login', { email, password }).then(r => r.data),
  register: (email: string, password: string, displayName?: string): Promise<{ accessToken: string; user: User }> =>
    http.post('/register', { email, password, displayName }).then(r => r.data),
  logout: (): Promise<void> => http.post('/logout').then(r => r.data),
  unlinkProvider: (provider: string): Promise<{ user: User }> =>
    http.delete(`/providers/${provider}`).then(r => r.data),
  linkInit: (provider: string): Promise<{ ok: boolean }> =>
    http.post(`/link-init/${provider}`).then(r => r.data),
  syncProvider: (provider: string): Promise<{ user: User }> =>
    http.post('/me/sync-provider', { provider }).then(r => r.data),
};

export default authApi;
