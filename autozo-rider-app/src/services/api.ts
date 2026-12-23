import { ENV } from '../config/env';

export class ApiError extends Error {
  /** `status` is 0 when the server could not be reached. */
  constructor(message: string, public status = 0) {
    super(message);
  }
}

const NO_INTERNET = 'No internet. Check your connection and try again.';
const NO_ANSWER = 'Our server did not answer. Try again in a minute.';

async function send<T>(
  path: string,
  init: RequestInit,
  seconds: number,
): Promise<T> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), seconds * 1000);
  let res: Response;
  let json: any;
  try {
    res = await fetch(`${ENV.API_BASE_URL}${path}`, {
      ...init,
      signal: stop.signal,
    });
    json = await res.json().catch(() => null);
  } catch {
    throw new ApiError(NO_INTERNET);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok || json === null)
    throw new ApiError(json?.message ?? NO_ANSWER, res.ok ? 502 : res.status);
  return json as T;
}

const auth = (token?: string | null): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};

export const get = <T>(path: string, token?: string | null) =>
  send<T>(path, { headers: auth(token) }, 20);

export const post = <T>(path: string, body: object, token?: string | null) =>
  send<T>(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth(token) },
      body: JSON.stringify(body),
    },
    20,
  );

/** Sends one photo from the phone and gives back the id to attach. */
export async function uploadPhoto(uri: string, name: string, token: string) {
  let blob: Blob;
  try {
    blob = await (await fetch(uri)).blob();
  } catch {
    throw new ApiError('Could not read this photo. Pick another one.');
  }
  return send<{ id: string; name: string }>(
    '/files?panel=rider',
    {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'image/jpeg',
        'x-file-name': encodeURIComponent(name),
        ...auth(token),
      },
      body: blob,
    },
    120,
  );
}
