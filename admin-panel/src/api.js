const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://gyansetu-qhne.onrender.com').replace(/\/$/, '');
const SESSION_KEY = 'gyansetu_admin_session';

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; }
}

export function saveSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

async function request(path, options = {}) {
  let session = getSession();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;
  let response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (response.status === 401 && session?.refreshToken && path !== '/api/auth/login' && path !== '/api/auth/admin/login' && path !== '/api/auth/refresh') {
    try {
      const refreshResponse = await fetch(`${BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      const refreshBody = await refreshResponse.json().catch(() => null);
      if (!refreshResponse.ok || !refreshBody?.data?.tokens) throw new Error('Session expired');
      session = { ...session, ...refreshBody.data.tokens, user: refreshBody.data.user };
      saveSession(session);
      headers.Authorization = `Bearer ${session.accessToken}`;
      response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
    } catch {
      saveSession(null);
      const error = new Error('Your session has expired. Please sign in again.');
      error.status = 401;
      error.code = 'INVALID_REFRESH_TOKEN';
      throw error;
    }
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({ success: false, error: { message: 'Invalid server response' } }));
  if (!response.ok) {
    const error = new Error(body?.error?.message || 'Request failed');
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }
  return body.data;
}

export const api = {
  login: (identifier, password) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  adminLogin: (identifier, password) => request('/api/auth/admin/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  firebaseLogin: (idToken) => request('/api/auth/firebase/login', { method: 'POST', body: JSON.stringify({ idToken }) }),
  me: () => request('/api/auth/me'),
  logout: (refreshToken) => request('/api/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  refresh: (refreshToken) => request('/api/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  academicStats: () => request('/api/dashboard/academic-stats'),
  payments: params => request(`/api/payments/admin/payments?${new URLSearchParams(params || {})}`),
  paymentOrders: params => request(`/api/payments/admin/orders?${new URLSearchParams(params || {})}`),
  paymentRefunds: params => request(`/api/payments/admin/refunds?${new URLSearchParams(params || {})}`),
  requestRefund: body => request('/api/payments/admin/refunds', { method: 'POST', body: JSON.stringify(body) }),
  paymentPackages: () => request('/api/payments/packages'),
  createPaymentPackage: body => request('/api/payments/packages', { method: 'POST', body: JSON.stringify(body) }),
  updatePaymentPackage: (id, body) => request(`/api/payments/packages/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  sentNotifications: params => request(`/api/sent-notifications?${new URLSearchParams(params || {})}`),
  auditLogs: params => request(`/api/audit-logs?${new URLSearchParams(params || {})}`),
  list: (resource, params = {}) => request(`/api/${resource}?${new URLSearchParams(params)}`),
  get: (resource, id) => request(`/api/${resource}/${id}`),
  create: (resource, body) => request(`/api/${resource}`, { method: 'POST', body: JSON.stringify(body) }),
  update: (resource, id, body) => request(`/api/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (resource, id) => request(`/api/${resource}/${id}`, { method: 'DELETE' }),
  registerDeviceToken: (token, platform = 'WEB') => request('/api/device-tokens', { method: 'POST', body: JSON.stringify({ token, platform }) }),
  unregisterDeviceToken: token => request(`/api/device-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' }),
  uploadMaterialFiles: (id, files) => {
    const form = new FormData();
    [...files].forEach(file => form.append('files', file));
    return request(`/api/materials/${id}/files`, { method: 'POST', body: form });
  },
  academicImport: (type, mode, payload) => mode === 'preview'
    ? request(`/api/academic-imports/${type}/preview`, { method: 'POST', body: JSON.stringify({ csv: payload }) })
    : request(`/api/academic-imports/${type}/commit`, { method: 'POST', body: JSON.stringify({ rows: payload }) }),
};
