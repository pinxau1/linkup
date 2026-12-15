const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const getToken = () => localStorage.getItem('linkup_token');
export const setToken = (token) => token
  ? localStorage.setItem('linkup_token', token)
  : localStorage.removeItem('linkup_token');

// Sends an API request with JSON handling and the stored bearer token.
export async function api(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('linkup:unauthorized'));
    const error = new Error(data.error || 'Something went wrong.');
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}
