/**
 * API switch. With VITE_API_BASE_URL empty (the default) every service
 * works on the demo data in src/mocks. When the backend is ready, set
 * VITE_API_BASE_URL and fill in the endpoint paths below; screens do not
 * need to change because they only call src/services/partner.service.ts.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '';
export const USE_MOCK = !API_BASE_URL;

/** Planned backend routes (same backend as the customer app and Super Admin). */
export const ENDPOINTS = {
  sendOtp: '/partner/auth/otp',
  verifyOtp: '/partner/auth/verify', // Firebase phone auth token -> partner session
  register: '/partner/register',
  profile: '/partner/me',
  documents: '/partner/me/documents',
  bank: '/partner/me/bank',
  leads: '/partner/leads', // inquiries in the partner's categories and 5-50 km area
  quotes: '/partner/leads/:id/quote',
  orders: '/partner/orders',
  orderStatus: '/partner/orders/:id/status',
  orderOtp: '/partner/orders/:id/verify-otp',
  orderProof: '/partner/orders/:id/proof', // photo / video / PDF upload
  catalog: '/partner/catalog',
  complaints: '/partner/complaints',
  alerts: '/partner/alerts',
  conversations: '/partner/conversations',
  settlements: '/partner/settlements',
} as const;

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('azbp_token');
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}
