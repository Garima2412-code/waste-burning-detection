import axios from 'axios';

/**
 * Centralized Axios API client for WasteWatch AI.
 * Connects to the FastAPI backend configured via VITE_API_BASE_URL.
 *
 * NOTE: This file intentionally contains NO mock data.
 * Mock data lives exclusively in src/data/mockData.js so switching
 * to the live backend requires only toggling VITE_USE_MOCK_DATA=false.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
});

function normalizeApiError(error) {
  if (error.response) {
    const detail = error.response.data?.detail || error.response.data?.message;
    const message =
      typeof detail === 'string'
        ? detail
        : `Request failed with status ${error.response.status}`;

    return {
      message,
      status: error.response.status,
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

/**
 * GET /health
 * Optional connectivity check for backend status indicator.
 */
export async function checkBackendHealth() {
  const response = await apiClient.get('/health', { timeout: 5000 });
  return response.data;
}

/**
 * GET /dashboard/stats
 * Fetches aggregated counts, activity series, recent incidents, and priority interventions.
 */
export async function getDashboardStats(params = {}) {
  const response = await apiClient.get('/dashboard/stats', { params });
  return response.data;
}

/**
 * GET /incidents
 * Fetches incident records with optional filter query parameters.
 * Supported params: search, start_date, end_date, detection_type, risk_level, status
 */
export async function getIncidents(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all')
  );
  const response = await apiClient.get('/incidents', { params: cleanParams });
  return response.data;
}

/**
 * POST /detect
 * Uploads an image as multipart/form-data to the YOLO detection backend endpoint.
 * Does NOT simulate predictions.
 */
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

/**
 * GET /hotspots
 * Fetches pre-computed hotspot clusters from the backend.
 * Frontend does NOT run clustering or hotspot algorithms.
 */
export async function getHotspots(params = {}) {
  const response = await apiClient.get('/hotspots', { params });
  return response.data;
}

/**
 * GET /interventions
 * Fetches backend-generated intervention recommendations and their status.
 */
export async function getInterventions(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all')
  );
  const response = await apiClient.get('/interventions', { params: cleanParams });
  return response.data;
}

/**
 * PATCH /interventions/{id}
 * Updates the workflow status of an intervention record.
 */
export async function updateInterventionStatus(id, payload) {
  const response = await apiClient.patch(`/interventions/${id}`, payload);
  return response.data;
}

export default apiClient;
