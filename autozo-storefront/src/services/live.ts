/**
 * The panel's link to the common backend (anshpath-api).
 * Screens read one snapshot with useDb(). Every change goes to the server first-hand:
 * it answers with the fresh snapshot, so what you see is what is really saved.
 */
import { useSyncExternalStore } from 'react';

export const API: string = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function call<T = any>(path: string, opts: { token?: string | null; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: opts.body === undefined ? 'GET' : 'POST',
      headers: { ...(opts.body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch { throw new ApiError('No internet, or the server is not answering. Please try again.', 0); }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ApiError(json?.message ?? 'The server is not answering. Please try again in a minute.', res.status);
  return json as T;
}

/** Server links start with /api; a panel on another address needs the full one. */
export const link = (url?: string) => (url?.startsWith('/api/') ? API + url.slice(4) : url);

/** Short message at the bottom of the screen. */
export function toast(text: string, kind: 'error' | 'ok' = 'error') {
  document.querySelector('.live-toast')?.remove();
  const el = document.createElement('div');
  el.className = `live-toast ${kind}`; el.setAttribute('role', kind === 'error' ? 'alert' : 'status'); el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 5000);
}

export type Sent<R = any> = { ok: true; result: R } | { ok: false; error: string };
export interface Uploaded { id: string; name: string; mime: string; url: string }

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const POLL_MS = 8000;

export function createLive<Db extends object>(panel: string, empty: Db, tokenKey: string) {
  let db: Db = clone(empty);
  let token: string | null = localStorage.getItem(tokenKey);
  let ready = !token;
  let problem = '';
  let round = 0;
  let timer: number | undefined;
  let last = '';
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const status = () => (ready ? '' : problem || 'loading');

  const put = (state: Partial<Db>) => {
    const text = JSON.stringify(state);
    if (text === last && ready) return;
    last = text; ready = true; problem = '';
    db = { ...clone(empty), ...state };
    emit();
  };
  const setToken = (t: string | null) => {
    token = t; round++; last = '';
    if (t) localStorage.setItem(tokenKey, t); else localStorage.removeItem(tokenKey);
  };
  const clear = () => { setToken(null); clearInterval(timer); timer = undefined; ready = true; problem = ''; db = clone(empty); emit(); };

  async function refresh() {
    if (!token) return;
    const mine = ++round;
    try {
      const state = await call<Partial<Db>>(`/${panel}/state`, { token });
      // A change made while this was loading is newer, so its answer wins.
      if (mine === round) put(state);
    } catch (e) {
      if ((e as ApiError).status === 401) { if (mine === round) clear(); return; }
      if (!ready) { problem = (e as Error).message; emit(); }
    }
  }
  function start() {
    if (timer) return;
    timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, POLL_MS);
  }
  async function begin(t: string, state?: Partial<Db>) { setToken(t); start(); if (state) put(state); else { ready = false; await refresh(); } }

  /** Never throws: a failure shows a toast and comes back as { ok: false }. `quick` paints the change before the server answers. */
  async function send<R = any>(action: string, input: object = {}, quick?: (d: Db) => void, silent = false): Promise<Sent<R>> {
    const before = db;
    if (quick) { const next = clone(db); quick(next); db = next; last = ''; emit(); }
    const mine = ++round;
    try {
      const r = await call<{ result: R & { error?: string }; state: Partial<Db> }>(`/${panel}/do/${action}`, { token, body: input });
      if (mine === round) put(r.state);
      if (r.result?.error) { if (!silent) toast(r.result.error); return { ok: false, error: r.result.error }; }
      return { ok: true, result: r.result };
    } catch (e) {
      if ((e as ApiError).status === 401) clear();
      else { if (quick && mine === round) { db = before; emit(); } void refresh(); }
      if (!silent) toast((e as Error).message);
      return { ok: false, error: (e as Error).message };
    }
  }

  async function upload(file: File): Promise<Uploaded | undefined> {
    if (file.size > 40 * 1024 * 1024) { toast('This file is too big. The limit is 40 MB.'); return undefined; }
    try {
      const res = await fetch(`${API}/files?panel=${panel}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) }, body: file });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message ?? 'The file could not be uploaded. Try again.');
      return json as Uploaded;
    } catch (e) { toast((e as Error).message); return undefined; }
  }

  const sub = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
  if (token) { start(); void refresh(); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && token) void refresh(); });

  return {
    getDb: () => db, token: () => token, refresh, begin, clear, send, upload, setToken,
    useDb: (): Db => useSyncExternalStore(sub, () => db),
    /** '' when the data is here, 'loading', or the reason it could not load. */
    useStatus: (): string => useSyncExternalStore(sub, status),
    logout: () => { if (token) void call(`/${panel}/auth/logout`, { token, body: {} }).catch(() => undefined); clear(); },
  };
}

/** Browser GPS, or undefined when the person says no. */
export function gps(): Promise<{ lat: number; lng: number } | undefined> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(undefined);
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(undefined), { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
  });
}
export interface PlaceFound { pincode: string; city: string; area: string; state: string; lat: number; lng: number }
export const placeByPincode = (pincode: string) => call<PlaceFound>(`/public/place?pincode=${encodeURIComponent(pincode)}`);
export const placeByPoint = (p: { lat: number; lng: number }) => call<PlaceFound>(`/public/place?lat=${p.lat}&lng=${p.lng}`);
