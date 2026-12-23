/**
 * The app's link to the common server (anshpath-api). Every change goes there first and comes back
 * with the fresh state, so what the rider sees is what is really saved.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { EMPTY_DRAFT, useStore } from '../store';
import type { RiderState } from '../types';
import { ApiError, get, post } from './api';
import { toast } from './toast';

const REFRESH_MS = 8000;

/** Goes up with every change, login and logout, so an older answer never replaces a newer one. */
let round = 0;

/** Changes on their way to the server. A refresh in between could bring back the state before them. */
let sending = 0;

const token = () => useStore.getState().token;

/** The same answer again changes nothing, so the screens stay still and nothing is written to the phone. */
function put(data: RiderState) {
  const had = useStore.getState();
  if (JSON.stringify(had.data) !== JSON.stringify(data))
    useStore.setState({ data });
  if (had.offline || had.problem)
    useStore.setState({ offline: false, problem: '' });
}

export function clearSession() {
  round++;
  useStore.setState({ token: null, data: null, offline: false, problem: '' });
}

export async function begin(newToken: string) {
  round++;
  useStore.setState({ token: newToken, data: null, problem: '' });
  await refresh();
}

export async function refresh() {
  const t = token();
  if (!t || sending) return;
  const mine = ++round;
  try {
    const data = await get<RiderState>('/rider/state', t);
    if (mine === round) put(data);
  } catch (e) {
    if (mine !== round) return;
    const { status, message } = e as ApiError;
    if (status === 401) clearSession();
    else
      useStore.setState(s =>
        s.data ? { offline: status === 0 } : { problem: message },
      );
  }
}

export type Sent<R = any> =
  | { ok: true; result: R }
  | { ok: false; error: string };

/**
 * Does one thing on the server. Never throws: a failure shows a message and comes back as
 * { ok: false }. `quick` paints a small change before the server answers.
 */
export async function send<R = any>(
  action: string,
  input: object = {},
  quick?: (d: RiderState) => RiderState,
): Promise<Sent<R>> {
  const before = useStore.getState().data;
  const mine = ++round;
  sending++;
  if (quick && before) useStore.setState({ data: quick(before) });
  try {
    const r = await post<{ result: R; state: RiderState }>(
      `/rider/do/${action}`,
      input,
      token(),
    ).finally(() => sending--);
    if (mine === round) put(r.state);
    return { ok: true, result: r.result };
  } catch (e) {
    const { status, message } = e as ApiError;
    if (status === 401) {
      if (mine === round) clearSession();
    } else {
      if (quick && mine === round) useStore.setState({ data: before });
      refresh();
    }
    toast(message);
    return { ok: false, error: message };
  }
}

export function logOut() {
  const t = token();
  if (t) post('/rider/auth/logout', {}, t).catch(() => {});
  clearSession();
  useStore.setState({ draft: EMPTY_DRAFT });
}

/** Keeps the screens fresh while the app is open. */
export function useSession() {
  const ready = useStore(s => s.hydrated);
  useEffect(() => {
    if (!ready) return undefined;
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, REFRESH_MS);
    const phone = AppState.addEventListener('change', s => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      phone.remove();
    };
  }, [ready]);
}

export const useData = () => useStore(s => s.data)!;
export const useRider = () => useStore(s => s.data?.rider)!;
