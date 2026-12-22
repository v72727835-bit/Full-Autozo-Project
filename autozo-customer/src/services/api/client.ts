import { ENV } from '../../config/env';

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

let authToken: string | null = null;
export const setAuthToken = (t: string | null) => {
  authToken = t;
};

/** Small fetch wrapper for the real backend. */
export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${ENV.API_BASE_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(json?.message ?? 'Something went wrong', res.status);
  return (json?.data ?? json) as T;
}

/** Simulated network latency for mock services, so loading states are visible and realistic. */
export const delay = (ms = 600) => new Promise<void>(r => setTimeout(r, ms));

export const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
