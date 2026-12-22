import { AppState as PhoneState } from 'react-native';
import { SavedVehicle } from '../types/models';
import { useAppStore } from '../store/useAppStore';
import { setLoggedOutHandler } from './api/client';
import { signOut as closeLogin } from './auth.service';
import { clearLive, getMaster, refresh, run } from './live';

const REFRESH_MS = 20000;

const forServer = (list: SavedVehicle[]) =>
  // The chosen vehicle goes first, so another phone picks the same one.
  [...list]
    .sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault))
    .map(({ isDefault: _d, nickname: _n, ...v }) => v);

async function load() {
  if (!useAppStore.getState().token) return;
  const { user } = await refresh();
  const app = useAppStore.getState();
  if (!app.token) return;
  const { vehicles, ...profile } = user;
  app.updateProfile(profile);
  if (!app.vehicles.length && vehicles.length) app.restoreVehicles(vehicles);
}

export async function logOut() {
  await closeLogin();
  useAppStore.getState().signOut();
}

/** Keeps this phone and the server the same while the app is open. Returns the stop function. */
export function startSession(): () => void {
  setLoggedOutHandler(() => useAppStore.getState().signOut());

  const quietly = (job: Promise<unknown>) => job.catch(() => {});
  const tick = () => {
    if (PhoneState.currentState !== 'active') return;
    quietly(getMaster());
    quietly(load());
  };
  tick();
  const timer = setInterval(tick, REFRESH_MS);
  const phone = PhoneState.addEventListener('change', s => {
    if (s === 'active') tick();
  });
  const store = useAppStore.subscribe((now, before) => {
    if (now.token !== before.token) {
      clearLive();
      if (now.token) quietly(load());
    } else if (now.token && now.vehicles !== before.vehicles)
      quietly(run('setVehicles', { vehicles: forServer(now.vehicles) }));
  });
  return () => {
    clearInterval(timer);
    phone.remove();
    store();
  };
}
