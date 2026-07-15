import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE || '/api';
const TOKEN_KEY = 'token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

const normalizedBase = String(API_BASE || '/api').replace(/\/+$/, '');
const apiClient = axios.create({
  baseURL: `${normalizedBase}/`,
  withCredentials: true,
  headers: {
    Accept: 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`
    };
  }
  return config;
});

export async function api(path, options = {}) {
  const { method = 'GET', body, headers, ...rest } = options;

  const normalizeUrl = (input) => {
    if (typeof input !== 'string') return input;
    if (/^https?:\/\//i.test(input)) return input;

    const stripped = input.replace(/^\/+/, '');
    const baseKey = API_BASE.replace(/\/+$/, '').replace(/^\/+/, '');

    if (baseKey && stripped.startsWith(`${baseKey}/`)) {
      return stripped.slice(baseKey.length + 1);
    }

    if (stripped === baseKey) {
      return '';
    }

    return stripped;
  };

  const requestConfig = {
    url: normalizeUrl(path),
    method,
    headers: {
      ...(headers || {})
    },
    ...rest
  };

  if (body !== undefined) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    requestConfig.data = isFormData || typeof body === 'string' ? body : JSON.stringify(body);
    if (!isFormData && !requestConfig.headers['Content-Type'] && !requestConfig.headers['content-type']) {
      requestConfig.headers['Content-Type'] = 'application/json';
    }
  }

  const bodySummary = body instanceof FormData
    ? Array.from(body.entries()).map(([key, value]) => [
        key,
        value instanceof File ? { name: value.name, type: value.type, size: value.size } : value
      ])
    : body;

  console.debug('API request', { url: requestConfig.url, method, body: bodySummary, headers: requestConfig.headers });
  // compute full URL for easier debugging
  const computeFullUrl = () => {
    try {
      const base = String(apiClient.defaults.baseURL || '').replace(/\/+$/, '');
      const p = String(requestConfig.url || '').replace(/^\/+/, '');
      return `${base}/${p}`.replace(/([^:]\/)\/+/, '$1');
    } catch (e) {
      return requestConfig.url;
    }
  };
  const fullUrl = computeFullUrl();
  console.debug('API full URL', fullUrl);

  try {
    const response = await apiClient.request(requestConfig);
    console.debug('API response', { url: requestConfig.url, status: response.status, data: response.data });
    return response.data;
  } catch (error) {
    if (error.response) {
      console.error('API Error', {
        path,
        method,
        status: error.response.status,
        data: error.response.data,
        url: fullUrl
      });
      console.error('Full API error response', error.response);
      const message = error.response?.data?.error || error.response?.data?.message || error.message;
      throw new Error(message);
    }

    if (error.request) {
      console.error('API request failed without a response', {
        path,
        method,
        url: fullUrl,
        message: error.message,
        readyState: error.request.readyState,
        status: error.request.status
      });
      throw new Error(`No response from API at ${fullUrl}. Check that the backend is running and CORS allows this origin. ${error.message}`);
    }

    console.error('Network Error', {
      path,
      method,
      message: error.message,
      url: fullUrl
    });
    throw error;
  }
}

export async function downloadReport(path, filename) {
  const response = await apiClient.get(path, {
    responseType: 'blob'
  });

  const blob = new Blob([response.data]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
