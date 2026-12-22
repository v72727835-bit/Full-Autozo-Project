import { ENV } from '../../config/env';

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

const TIMEOUT_MS = 20000;
const UPLOAD_TIMEOUT_MS = 120000;

let authToken: string | null = null;
let onLoggedOut: () => void = () => {};

export const setAuthToken = (t: string | null) => {
  authToken = t;
};
/** Called when the server says this login is no longer valid. */
export const setLoggedOutHandler = (fn: () => void) => {
  onLoggedOut = fn;
};

async function send<T>(
  path: string,
  init: { method: string; headers?: Record<string, string>; body?: any },
  timeout: number,
): Promise<T> {
  const sentWith = authToken;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  let res: Response;
  let json: any;
  try {
    res = await fetch(`${ENV.API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...init.headers,
        ...(sentWith ? { Authorization: `Bearer ${sentWith}` } : {}),
      },
      signal: stop.signal,
    });
    json = await res.json().catch(() => null);
  } catch {
    throw new ApiError('No internet. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    if (res.status === 401 && sentWith && sentWith === authToken) onLoggedOut();
    throw new ApiError(
      json?.message ?? 'Our server did not answer. Try again in a minute.',
      res.status,
    );
  }
  if (json === null)
    throw new ApiError(
      'Our server did not answer. Try again in a minute.',
      502,
    );
  return json as T;
}

export const api = <T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> =>
  send<T>(
    path,
    {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json' },
      body: init.body ? JSON.stringify(init.body) : undefined,
    },
    TIMEOUT_MS,
  );

/** Sends one photo from the phone and gives back the id to attach. */
export async function uploadPhoto(uri: string): Promise<string> {
  let blob: Blob;
  try {
    blob = await (await fetch(uri)).blob();
  } catch {
    throw new ApiError('Could not read this photo. Pick another one.');
  }
  const f = await send<{ id: string }>(
    '/files?panel=customer',
    {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'image/jpeg',
        'x-file-name': 'photo.jpg',
      },
      body: blob,
    },
    UPLOAD_TIMEOUT_MS,
  );
  return f.id;
}

/** Turns "/api/files/..." into a full address the phone can open. */
export const fileUrl = (path?: string) =>
  path?.startsWith('/') ? `${ENV.ORIGIN}${path}` : path;

export const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
