import { supabase } from './supabase';

const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const API_BASE_URL =
  import.meta.env.PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configuredBaseUrl)
    ? ''
    : configuredBaseUrl;

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function getAccessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

async function requestJson(path, options = {}) {
  const { requireAuth = false, token: explicitToken, ...fetchOptions } = options;
  const authHeaders = {};

  if (requireAuth) {
    const token = explicitToken || (await getAccessToken());
    if (token) {
      authHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers: {
      Accept: 'application/json',
      ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
      ...authHeaders,
      ...fetchOptions.headers,
    },
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(payload?.error || `Request failed with status ${response.status}`, {
      status: response.status,
      code: payload?.code || 'API_ERROR',
      details: payload?.details || null,
    });
  }

  return payload;
}

// --- Phase 1 & 2 endpoints (preserved) ---
export function fetchBackendHealth(signal) {
  return requestJson('/api/health', { method: 'GET', signal });
}

export function fetchAssistantStatus(signal) {
  return requestJson('/api/assistant/status', { method: 'GET', signal });
}

export function fetchAssistantInventory(signal) {
  return requestJson('/api/assistant/inventory', { method: 'GET', signal });
}

export function fetchAssistantSummary(signal) {
  return requestJson('/api/assistant/summary', { method: 'GET', signal });
}

export function sendAssistantMessage({ message, conversationId, signal }) {
  return requestJson('/api/assistant/chat', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ message, conversationId }),
    signal,
  });
}

export function fetchAssistantSalesSummary(params = {}, signal) {
  const qs = new URLSearchParams();
  if (params.period) qs.set('period', params.period);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.includeDemo !== undefined) qs.set('includeDemo', String(params.includeDemo));
  if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
  const query = qs.toString();
  return requestJson(`/api/assistant/sales-summary${query ? `?${query}` : ''}`, {
    method: 'GET',
    requireAuth: true,
    signal,
  });
}

// --- Phase 3 authenticated Supabase endpoints ---
export function fetchMyShop(token) {
  return requestJson('/api/shop/me', { method: 'GET', requireAuth: true, token });
}

export function submitShopOnboarding(payload) {
  return requestJson('/api/shop', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function resetShopDemoData() {
  return requestJson('/api/shop/demo/reset', {
    method: 'POST',
    requireAuth: true,
  });
}

export function clearShopDemoData() {
  return requestJson('/api/shop/demo', {
    method: 'DELETE',
    requireAuth: true,
  });
}

export function fetchProducts() {
  return requestJson('/api/products', { method: 'GET', requireAuth: true });
}

export function createProduct(payload) {
  return requestJson('/api/products', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function updateProduct(id, payload) {
  return requestJson(`/api/products/${id}`, {
    method: 'PUT',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(id) {
  return requestJson(`/api/products/${id}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}

export function fetchSales(params = {}) {
  const qs = new URLSearchParams();
  if (params.period && params.period !== 'all') qs.set('period', params.period);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.paymentMethod && params.paymentMethod !== 'All') qs.set('paymentMethod', params.paymentMethod);
  if (params.includeDemo !== undefined) qs.set('includeDemo', String(params.includeDemo));
  const query = qs.toString();
  return requestJson(`/api/sales${query ? `?${query}` : ''}`, { method: 'GET', requireAuth: true });
}

export function recordSale(payload) {
  return requestJson('/api/sales', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function fetchExpenses() {
  return requestJson('/api/expenses', { method: 'GET', requireAuth: true });
}

export function createExpense(payload) {
  return requestJson('/api/expenses', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function fetchDashboardSummary() {
  return requestJson('/api/dashboard/summary', { method: 'GET', requireAuth: true });
}

export { API_BASE_URL };
