/** Lists shared by every store: categories, vehicle models and the general settings. */
import { useSyncExternalStore } from 'react';
import { call } from './live';
import type { Category, MasterModel, StoreCard } from '../types';

export interface Master {
  categories: Category[];
  models: MasterModel[];
  settings: { gst: number; minRadiusKm: number; maxRadiusKm: number; supportPhone: string; supportEmail: string; sms: boolean };
}
const EMPTY: Master = { categories: [], models: [], settings: { gst: 18, minRadiusKm: 5, maxRadiusKm: 50, supportPhone: '', supportEmail: '', sms: false } };

/** One value from the server, loaded when a screen first needs it and tried again after a failure. */
function loader<T>(empty: T, load: () => Promise<T>) {
  let value = empty; let state: '' | 'loading' | string = 'loading'; let started = false;
  const listeners = new Set<() => void>(); const emit = () => listeners.forEach((l) => l());
  const run = async () => {
    started = true;
    try { value = await load(); state = ''; } catch (e) { state = (e as Error).message; setTimeout(() => { if (listeners.size) void run(); else started = false; }, 5000); }
    emit();
  };
  const sub = (cb: () => void) => { listeners.add(cb); if (!started) void run(); return () => { listeners.delete(cb); }; };
  return { get: () => value, reload: run, use: () => useSyncExternalStore(sub, () => value), useState: () => useSyncExternalStore(sub, () => state) };
}

const master = loader<Master>(EMPTY, () => call<Master>('/public/master'));
export const useMaster = master.use;
export const categoryName = (id: string) => master.get().categories.find((c) => c.id === id)?.name ?? id.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());
export const modelName = (m: MasterModel) => `${m.brand} ${m.model}`;

const stores = loader<StoreCard[]>([], () => call<StoreCard[]>('/public/stores'));
export const useStores = stores.use;
export const useStoresState = stores.useState;
