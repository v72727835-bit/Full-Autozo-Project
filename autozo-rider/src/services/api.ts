/**
 * API switch. With VITE_API_BASE_URL empty (the default) every service
 * works on the demo data in src/mocks. When the backend is ready, set
 * VITE_API_BASE_URL and fill in the endpoint paths below; screens do not
 * need to change because they only call src/services/rider.service.ts.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '';
export const USE_MOCK = !API_BASE_URL;

/** Planned backend routes (same backend as the customer app, Partner panel and Super Admin). */
export const ENDPOINTS = {
  sendOtp: '/rider/auth/otp',
  verifyOtp: '/rider/auth/verify', // Firebase phone auth token -> rider session
  register: '/rider/register',
  profile: '/rider/me',
  online: '/rider/me/online',
  location: '/rider/me/location', // live GPS while on a job, for the customer's tracking map
  documents: '/rider/me/documents',
  bank: '/rider/me/bank',
  offers: '/rider/offers', // delivery jobs inside the rider's 5-50 km work area
  acceptOffer: '/rider/offers/:id/accept',
  declineOffer: '/rider/offers/:id/decline',
  jobs: '/rider/jobs',
  jobStatus: '/rider/jobs/:id/status', // moves the partner order too (status engine)
  jobOtp: '/rider/jobs/:id/verify-otp',
  jobReturn: '/rider/jobs/:id/return',
  alerts: '/rider/alerts',
  conversations: '/rider/conversations',
  settlements: '/rider/settlements',
} as const;

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('azrd_token');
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
