import axios from 'axios';

/**
 * Centralized Axios API client for WasteWatch AI.
 * Connects to the FastAPI backend configured via VITE_API_BASE_URL.
 *
 * Automatically attaches the verified JWT Bearer token and triggers
 * session-expiration handling on HTTP 401 responses.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const AUTH_TOKEN_KEY = 'wastewatch_auth_token';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
});

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractDetailMessage(data, fallback) {
  const detail = data?.detail ?? data?.message;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (typeof first === 'string') return first;
    if (first?.msg) {
      const field = Array.isArray(first.loc)
        ? first.loc.filter((part) => part !== 'body').join('.')
        : '';
      return field ? `${field}: ${first.msg}` : first.msg;
    }
  }
  return fallback;
}

function normalizeApiError(error) {
  if (error.response) {
    const status = error.response.status;
    const reqUrl = String(error.config?.url || '');
    const isAuthCredentialCall =
      reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');

    const message = extractDetailMessage(
      error.response.data,
      `Request failed with status ${status}`
    );

    if (status === 401 && !isAuthCredentialCall && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(message);
    }

    return {
      message,
      status,
      isNetworkError: false,
      raw: error.response.data,
    };
  }

  if (error.code === 'ECONNABORTED') {
    return {
      message: `Request timed out while contacting ${API_BASE_URL}.`,
      status: null,
      isNetworkError: true,
      raw: null,
    };
  }

  return {
    message: `Unable to reach backend API at ${API_BASE_URL}. Verify the FastAPI server is running and CORS is enabled.`,
    status: null,
    isNetworkError: true,
    raw: null,
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error))
);

/* ── Auth ───────────────────────────────────────────────────────────── */

export async function registerUser(payload) {
  const response = await apiClient.post('/auth/register', payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await apiClient.post('/auth/login', payload);
  return response.data;
}

export async function logoutUser() {
  const response = await apiClient.post('/auth/logout');
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response.data;
}

/* ── Admin User Management ──────────────────────────────────────────── */

export async function adminListUsers(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all')
  );
  const response = await apiClient.get('/admin/users', { params: cleanParams });
  return response.data;
}

export async function adminCreateUser(payload) {
  const response = await apiClient.post('/admin/users', payload);
  return response.data;
}

export async function adminUpdateUser(id, payload) {
  const response = await apiClient.patch(`/admin/users/${id}`, payload);
  return response.data;
}

/* ── Core WasteWatch Endpoints ──────────────────────────────────────── */

export async function checkBackendHealth() {
  const response = await apiClient.get('/health', { timeout: 5000 });
  return response.data;
}

export async function getDashboardStats(params = {}) {
  const response = await apiClient.get('/dashboard/stats', { params });
  return response.data;
}

export async function getIncidents(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all' && v !== false)
  );
  const response = await apiClient.get('/incidents', { params: cleanParams });
  return response.data;
}

export async function createIncident(payload) {
  const response = await apiClient.post('/incidents', payload);
  return response.data;
}

export async function detectWasteBurning(file, metadata = {}, onUploadProgress) {
  const formData = new FormData();
  formData.append('file', file);

  if (metadata.location) {
    formData.append('location', metadata.location);
  }
  if (metadata.latitude !== undefined && metadata.latitude !== '') {
    formData.append('latitude', String(metadata.latitude));
  }
  if (metadata.longitude !== undefined && metadata.longitude !== '') {
    formData.append('longitude', String(metadata.longitude));
  }
  if (metadata.notes) {
    formData.append('notes', metadata.notes);
  }

  const response = await apiClient.post('/detect', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 60000,
    onUploadProgress,
  });

  return response.data;
}

export async function getHotspots(params = {}) {
  const response = await apiClient.get('/hotspots', { params });
  return response.data;
}

export async function getInterventions(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all')
  );
  const response = await apiClient.get('/interventions', { params: cleanParams });
  return response.data;
}

export async function createIntervention(payload) {
  const response = await apiClient.post('/interventions', payload);
  return response.data;
}

export async function updateInterventionStatus(id, payload) {
  const response = await apiClient.patch(`/interventions/${id}`, payload);
  return response.data;
}

export async function getInterventionHistory(id) {
  const response = await apiClient.get(`/interventions/${id}/history`);
  return response.data;
}

export async function getAssignableOfficers() {
  const response = await apiClient.get('/interventions/officers');
  return response.data;
}

export default apiClient;
