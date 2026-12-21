/**
 * Demo database for the storefront. It is kept in the browser
 * (localStorage), so a change the owner makes (logo, gateway, radius...)
 * shows on the customer store in another tab too. "Reset demo" on the
 * first page puts the demo data back.
 */
import { useSyncExternalStore } from 'react';
import * as M from '../mocks/data';
import type { CatalogItem, Customer, Order, Store } from '../types';

export interface CartLine {
  itemId: string;
  qty: number;
  exchange?: boolean;
}

/** What one customer has on one store: login, location, vehicle, cart. */
export interface Visit {
  customer?: Customer;
  pincode?: string;
  vehicleKey?: string;
  plate?: string;
  cart: CartLine[];
}

export interface Db {
  version: number;
  stores: Store[];
  catalog: CatalogItem[];
  orders: Order[];
  customers: Customer[];
  visits: Record<string, Visit>;
  /** Store ids whose owner is logged in on this device. */
  owners: string[];
}

const VERSION = 1;
const KEY = 'azwl_db';
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const fresh = (): Db => ({
  version: VERSION,
  stores: clone(M.STORES),
  catalog: clone(M.CATALOG),
  orders: clone(M.ORDERS),
  customers: clone(M.CUSTOMERS),
  visits: {},
  owners: [],
});

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Db;
      if (d.version === VERSION) return d;
    }
  } catch {
    // ignore broken demo data
  }
  return fresh();
}

let db: Db = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // storage full or blocked: keep working in memory
  }
};

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    db = load();
    emit();
  }
});

export const getDb = () => db;

/** Apply a change and notify screens. Each call makes a new snapshot. */
export function mutate(fn: (draft: Db) => void) {
  const next = clone(db);
  fn(next);
  db = next;
  save();
  emit();
}

export function resetDemo() {
  db = fresh();
  save();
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
