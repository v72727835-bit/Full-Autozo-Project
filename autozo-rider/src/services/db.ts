/**
 * In-memory demo database for the logged-in rider. Changes made in the
 * panel (accept a job, enter the OTP, change the work area...) live here
 * until reload.
 */
import { useSyncExternalStore } from 'react';
import { buildRiderData } from '../mocks/data';
import type { Alert, Conversation, DeliveryJob, RiderProfile, Settlement } from '../types';

export interface Db {
  rider: RiderProfile | null;
  jobs: DeliveryJob[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
}

const EMPTY: Db = { rider: null, jobs: [], alerts: [], conversations: [], settlements: [] };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

let db: Db = clone(EMPTY);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getDb(): Db {
  return db;
}

/** Load a rider. A new (just registered) rider starts with no jobs. */
export function loadRider(r: RiderProfile | null, fresh = false) {
  if (!r) db = clone(EMPTY);
  else if (fresh) db = { ...clone(EMPTY), rider: clone(r), ...clone(buildRiderData({ ...r, verification: 'Pending' })), jobs: [], settlements: [] };
  else db = { rider: clone(r), ...clone(buildRiderData(r)) };
  emit();
}

/** Apply a change and notify screens. Each call makes a new snapshot. */
export function mutate(fn: (draft: Db) => void) {
  const next = clone(db);
  fn(next);
  db = next;
  emit();
}

export function useDb(): Db {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => db,
  );
}
