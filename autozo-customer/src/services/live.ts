import { create } from 'zustand';
import {
  AppNotification,
  Category,
  CategoryId,
  Complaint,
  Conversation,
  FuelType,
  Inquiry,
  Order,
  Quote,
  UserProfile,
  Vehicle,
  VehicleType,
} from '../types/models';
import { CATEGORIES } from '../data/catalog';
import { api, ApiError, fileUrl } from './api/client';

/** Everything the server knows about this customer, in one answer. */
export interface CustomerState {
  user: UserProfile & { vehicles: Vehicle[] };
  supportPhone: string;
  supportEmail: string;
  onlinePayment: boolean;
  gst: number;
  inquiries: (Inquiry & { quotes: Quote[] })[];
  orders: Order[];
  notifications: AppNotification[];
  complaints: Complaint[];
  conversations: Conversation[];
}

export interface Master {
  categories: { id: string; name: string; kind: Category['kind'] }[];
  models: {
    id: string;
    brand: string;
    model: string;
    type: VehicleType;
    yearFrom: number;
    yearTo: number;
    fuels: FuelType[];
    variants: string[];
    engine: string;
  }[];
  settings: { gst: number; supportPhone: string; supportEmail: string };
}

interface Live {
  state: CustomerState | null;
  master: Master | null;
  /** true while the last call could not reach the server; screens then show what we had. */
  offline: boolean;
}

export const useLive = create<Live>()(() => ({
  state: null,
  master: null,
  offline: false,
}));

/** Counts logins and logouts, so an answer that arrives late never shows to the next user. */
let round = 0;
let running: Promise<CustomerState> | null = null;
/** Goes up with every change, so an older answer never replaces a newer one. */
let changes = 0;

export const clearLive = () => {
  round++;
  running = null;
  useLive.setState({ state: null, offline: false });
};

const KNOWN = new Set<string>(CATEGORIES.map(c => c.id));
const known = (id: unknown) => typeof id === 'string' && KNOWN.has(id);

/** Drops rows of services this app version does not know, and makes file links complete. */
function tidy(s: CustomerState): CustomerState {
  return {
    ...s,
    inquiries: s.inquiries.filter(i => known(i.categoryId)),
    orders: s.orders
      .filter(o => known(o.categoryId))
      .map(o => ({
        ...o,
        proofs: o.proofs.map(p => ({ ...p, url: fileUrl(p.url) })),
      })),
    complaints: s.complaints.map(c => ({
      ...c,
      photoUri: fileUrl(c.photoUri),
      updates: c.updates.map(u => ({ ...u, url: fileUrl(u.url) })),
    })),
  };
}

function keep(s: CustomerState, mine: number) {
  const next = tidy(s);
  if (mine === round) useLive.setState({ state: next, offline: false });
  return next;
}

/** Newest state from the server. Without internet it gives the last one we had, and marks `offline`. */
export function refresh(): Promise<CustomerState> {
  if (running) return running;
  const mine = round;
  const before = changes;
  const job = api<CustomerState>('/customer/state')
    .then(s => {
      const newer = useLive.getState().state;
      return before !== changes && newer ? newer : keep(s, mine);
    })
    .catch((e: ApiError) => {
      const had = useLive.getState().state;
      if (mine !== round || !had || e.status) throw e;
      useLive.setState({ offline: true });
      return had;
    })
    .finally(() => {
      if (running === job) running = null;
    });
  running = job;
  return job;
}

/** Does one thing on the server and keeps the new state that comes back. */
export async function run<R = null>(
  action: string,
  input: object = {},
): Promise<{ result: R; state: CustomerState }> {
  const mine = round;
  const out = await api<{ result: R; state: CustomerState }>(
    `/customer/do/${action}`,
    { method: 'POST', body: input },
  );
  changes++;
  running = null;
  return { result: out.result, state: keep(out.state, mine) };
}

/** Vehicle list, open services and support contact. Loaded once per app start. */
export async function getMaster(): Promise<Master> {
  const had = useLive.getState().master;
  if (had) return had;
  const master = await api<Master>('/public/master');
  useLive.setState({ master });
  return master;
}

/** Services that are open right now, in the app's own order. */
export function useCategories(): Category[] {
  const master = useLive(s => s.master);
  if (!master) return CATEGORIES;
  const open = new Set(master.categories.map(c => c.id));
  return CATEGORIES.filter(c => open.has(c.id));
}

export const isCategory = (id?: string): id is CategoryId => known(id);
