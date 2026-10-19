import axios from 'axios';
import { getAccessToken, clearTokens } from '../utils/storage';
import { notifyAuthSessionRefresh } from '../utils/authEvents';
import { refreshAccessToken } from '../utils/sessionRefresh';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const httpClient = axios.create({
  baseURL: API_BASE_URL,
  // Keep snappy for normal calls; login overrides for rare cold starts.
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
});

httpClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const refreshed = await refreshAccessToken();
      if (refreshed.ok) {
        original.headers.Authorization = `Bearer ${refreshed.access}`;
        notifyAuthSessionRefresh();
        return httpClient(original);
      }
      if (refreshed.rejected) clearTokens();
    }
    return Promise.reject(error);
  }
);

export default httpClient;
