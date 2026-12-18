/**
 * API switch. With VITE_API_BASE_URL empty (the default) every service
 * works on the demo data in src/mocks. When the backend is ready, set
 * VITE_API_BASE_URL and fill in the endpoint paths below; screens do not
 * need to change because they only call src/services/admin.service.ts.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '';
export const USE_MOCK = !API_BASE_URL;

/** Planned backend routes (match the customer app's service layer). */
export const ENDPOINTS = {
  login: '/admin/auth/login',
  customers: '/admin/customers',
  partners: '/admin/partners',
  riders: '/admin/riders',
  vehicleMaster: '/admin/vehicle-master',
  categories: '/admin/categories',
  inquiries: '/admin/inquiries',
  orders: '/admin/orders',
  payments: '/admin/payments',
  settlements: '/admin/settlements',
  complaints: '/admin/complaints',
  notifications: '/admin/notifications',
  inbox: '/admin/inbox',
  whiteLabels: '/admin/white-labels',
} as const;

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('azsa_token');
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
