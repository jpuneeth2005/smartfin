import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

export function getStoredToken() {
  return localStorage.getItem('token') || sessionStorage.getItem('token');
}

export function setStoredToken(token, remember = true) {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
  if (token) {
    (remember ? localStorage : sessionStorage).setItem('token', token);
  }
}

export function clearStoredToken() {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
}

client.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthRequest =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/me');

    if (status === 401 && !isAuthRequest) {
      clearStoredToken();
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const errMsg = (error) => {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    return data.errors[0].msg || data.message || 'Validation failed';
  }
  return data?.message || error?.message || 'Something went wrong';
};

export default client;
