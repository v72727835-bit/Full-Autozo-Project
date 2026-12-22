/**
 * In-memory demo database for the logged-in business. Changes made in the
 * panel (send a quote, move an order, edit stock...) live here until reload.
 */
import { useSyncExternalStore } from 'react';
import { buildPartnerData } from '../mocks/data';
import type { Alert, CatalogItem, Complaint, Conversation, Lead, Order, PartnerProfile, Settlement } from '../types';

export interface Db {
  partner: PartnerProfile | null;
  leads: Lead[];
  orders: Order[];
  catalog: CatalogItem[];
  complaints: Complaint[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
}

const EMPTY: Db = { partner: null, leads: [], orders: [], catalog: [], complaints: [], alerts: [], conversations: [], settlements: [] };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

let db: Db = clone(EMPTY);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getDb(): Db {
  return db;
}

/** Load a business. A new (just registered) business starts with no data. */
export function loadPartner(p: PartnerProfile | null, fresh = false) {
  if (!p) db = clone(EMPTY);
  else if (fresh) db = { ...clone(EMPTY), partner: clone(p), alerts: [] };
  else db = { partner: clone(p), ...clone(buildPartnerData(p)) };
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
