/**
 * In-memory demo database. Changes made in the panel (approve a partner,
 * change an order status, settle a payout...) live here for the session.
 */
import { useSyncExternalStore } from 'react';
import * as M from '../mocks/data';
import type {
  Category, Complaint, Customer, InboxMessage, Inquiry, MasterModel, Order,
  Partner, Payment, Rider, SentNotification, Settlement, WhiteLabelBusiness,
} from '../types';

export interface Db {
  categories: Category[];
  vehicleMaster: MasterModel[];
  customers: Customer[];
  partners: Partner[];
  riders: Rider[];
  orders: Order[];
  payments: Payment[];
  settlements: Settlement[];
  inquiries: Inquiry[];
  complaints: Complaint[];
  sent: SentNotification[];
  inbox: InboxMessage[];
  whiteLabels: WhiteLabelBusiness[];
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

let db: Db = clone({
  categories: M.CATEGORIES,
  vehicleMaster: M.VEHICLE_MASTER,
  customers: M.CUSTOMERS,
  partners: M.PARTNERS,
  riders: M.RIDERS,
  orders: M.ORDERS,
  payments: M.PAYMENTS,
  settlements: M.SETTLEMENTS,
  inquiries: M.INQUIRIES,
  complaints: M.COMPLAINTS,
  sent: M.SENT_NOTIFICATIONS,
  inbox: M.INBOX,
  whiteLabels: M.WHITE_LABELS,
});

const listeners = new Set<() => void>();

export function getDb(): Db {
  return db;
}

/** Apply a change and notify screens. Each call makes a new snapshot. */
export function mutate(fn: (draft: Db) => void) {
  const next = clone(db);
  fn(next);
  db = next;
  listeners.forEach((l) => l());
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
