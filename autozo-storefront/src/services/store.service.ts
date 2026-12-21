/**
 * Everything the screens do goes through here. On demo data it changes
 * the local demo database; with VITE_API_BASE_URL set these become calls
 * to the ENDPOINTS in api.ts.
 */
import { DEMO_OTP, PLACES, PLATES, VEHICLES } from '../mocks/data';
import { deliveryFee, FLOW_STEPS, km, now, placeFor } from '../lib';
import { getDb, mutate, Db, Visit } from './db';
import type { BankAccount, CatalogItem, FlowKind, Gateway, Order, OrderLine, Store } from '../types';

export const RADIUS_MIN = 5;
export const RADIUS_MAX = 50;
export const TAX_RATES = [0, 5, 12, 18, 28];
export const GATEWAYS: Gateway[] = ['Razorpay', 'Cashfree', 'PayU', 'PhonePe', 'Paytm'];

export const storeBySlug = (db: Db, slug?: string) => db.stores.find((s) => s.slug === slug);
export const itemsFor = (db: Db, storeId: string) => db.catalog.filter((i) => i.storeId === storeId);
export const visitOf = (db: Db, storeId: string): Visit => db.visits[storeId] ?? { cart: [] };

const editVisit = (storeId: string, fn: (v: Visit) => void) =>
  mutate((d) => {
    const v = d.visits[storeId] ?? { cart: [] };
    fn(v);
    d.visits[storeId] = v;
  });

/** Can the store serve this pincode? Uses the store's own 5-50 km area. */
export function serviceCheck(store: Store, pincode?: string) {
  const place = pincode ? placeFor(pincode) : undefined;
  if (!place) return { place, distanceKm: 0, ok: false, known: false };
  const distanceKm = km(store, place);
  return { place, distanceKm, ok: distanceKm <= store.serviceRadiusKm, known: true };
}

export const setPincode = (storeId: string, pincode: string) => editVisit(storeId, (v) => { v.pincode = pincode; });

/** Demo GPS: picks the nearest known area to the store that is not the store's own pincode. */
export function locateByGps(store: Store) {
  const v = visitOf(getDb(), store.id);
  const own = v.customer?.pincode;
  const pick = own ?? [...PLACES].filter((p) => p.pincode !== store.pincode).sort((a, b) => km(store, a) - km(store, b))[0].pincode;
  setPincode(store.id, pick);
  return pick;
}

export const vehicleByKey = (key?: string) => VEHICLES.find((v) => v.key === key);
export const vehicleLabel = (key?: string) => {
  const v = vehicleByKey(key);
  return v ? `${v.brand} ${v.model} ${v.years} ${v.fuel}` : '';
};

/** Number plate lookup. The real app asks the licensed vehicle data provider. */
export const findPlate = (plate: string) => PLATES[plate.toUpperCase().replace(/[^A-Z0-9]/g, '')];

export const setVehicle = (storeId: string, key?: string, plate?: string) =>
  editVisit(storeId, (v) => { v.vehicleKey = key; v.plate = plate; });

export const fitsVehicle = (i: CatalogItem, key?: string) => !key || !i.fits || i.fits.length === 0 || i.fits.includes(key);

// ---------- Cart ----------

export function addToCart(storeId: string, itemId: string) {
  editVisit(storeId, (v) => {
    const l = v.cart.find((x) => x.itemId === itemId);
    if (l) l.qty += 1;
    else v.cart.push({ itemId, qty: 1 });
  });
}

export function setQty(storeId: string, itemId: string, qty: number) {
  editVisit(storeId, (v) => {
    v.cart = qty <= 0 ? v.cart.filter((x) => x.itemId !== itemId) : v.cart.map((x) => (x.itemId === itemId ? { ...x, qty } : x));
  });
}

export const setExchange = (storeId: string, itemId: string, on: boolean) =>
  editVisit(storeId, (v) => { v.cart = v.cart.map((x) => (x.itemId === itemId ? { ...x, exchange: on } : x)); });

export function flowFor(store: Store, items: CatalogItem[]): FlowKind {
  if (store.categories.includes('rto') || items.some((i) => i.kind === 'document')) return 'rto';
  if (items.some((i) => i.kind === 'service' || i.doorstep)) return 'service';
  return 'delivery';
}

/** Bill for what is in the cart: the store's own tax and its rider charge. */
export function cartBill(db: Db, store: Store) {
  const v = visitOf(db, store.id);
  const lines = v.cart
    .map((c) => ({ c, item: db.catalog.find((i) => i.id === c.itemId)! }))
    .filter((x) => x.item);
  const subtotal = lines.reduce((s, x) => s + x.item.price * x.c.qty, 0);
  const discount = lines.reduce((s, x) => s + (x.c.exchange && x.item.oldBatteryExchange ? x.item.oldBatteryExchange * x.c.qty : 0), 0);
  const tax = Math.round(((subtotal - discount) * store.taxPercent) / 100);
  const check = serviceCheck(store, v.pincode);
  const flow = flowFor(store, lines.map((x) => x.item));
  const needsTrip = flow === 'delivery' || lines.some((x) => x.item.doorstep);
  const fee = needsTrip && check.known ? deliveryFee(store, check.distanceKm) : 0;
  return { lines, subtotal, discount, tax, fee, total: subtotal - discount + tax + fee, flow, needsTrip, check, count: lines.reduce((s, x) => s + x.c.qty, 0) };
}

// ---------- Customer login ----------

export const findCustomer = (phone: string) => getDb().customers.find((c) => c.phone === phone);

export function customerLogin(storeId: string, phone: string, otp: string, name?: string): string | null {
  if (!/^[6-9]\d{9}$/.test(phone)) return 'Enter a 10 digit mobile number';
  if (otp !== DEMO_OTP) return 'Wrong OTP. Demo OTP is 123456';
  const existing = findCustomer(phone);
  if (!existing && !name?.trim()) return 'Enter your name';
  mutate((d) => {
    let c = d.customers.find((x) => x.phone === phone);
    if (!c) {
      c = { phone, name: name!.trim(), address: '', pincode: d.visits[storeId]?.pincode ?? '' };
      d.customers.push(c);
    }
    const v = d.visits[storeId] ?? { cart: [] };
    v.customer = c;
    if (!v.pincode && c.pincode) v.pincode = c.pincode;
    d.visits[storeId] = v;
  });
  return null;
}

export const customerLogout = (storeId: string) => editVisit(storeId, (v) => { v.customer = undefined; });

// ---------- Orders ----------

let seq = 0;
const newId = (store: Store) => `${store.logoText.toUpperCase().slice(0, 2)}${String(50000 + Math.floor((now() / 1000) % 40000) + ++seq)}`;
const otp4 = () => String(1000 + Math.floor(Math.random() * 9000));

export interface PlaceOrderInput {
  payment: 'online' | 'cod';
  address: string;
  slot?: string;
}

export function placeOrder(store: Store, input: PlaceOrderInput): { id?: string; error?: string } {
  const db = getDb();
  const v = visitOf(db, store.id);
  const bill = cartBill(db, store);
  if (!v.customer) return { error: 'Log in with OTP first' };
  if (store.status !== 'Live') return { error: 'This store is not taking orders yet' };
  if (!bill.lines.length) return { error: 'Cart is empty' };
  if (!bill.check.known) return { error: 'Set your pincode first' };
  if (!bill.check.ok) return { error: `You are ${bill.check.distanceKm} km away. ${store.name} serves up to ${store.serviceRadiusKm} km.` };
  if (input.payment === 'online' && !store.gatewayConnected) return { error: 'Online payment is not set up for this store' };
  if (input.payment === 'cod' && !store.codEnabled) return { error: 'This store takes online payment only' };
  if (bill.needsTrip && !input.address.trim()) return { error: 'Enter your address' };
  if (bill.flow !== 'delivery' && bill.flow !== 'rto' && !input.slot) return { error: 'Pick a time slot' };

  const lines: OrderLine[] = [];
  for (const x of bill.lines) {
    lines.push({ itemId: x.item.id, name: x.item.brand && x.item.kind === 'product' ? `${x.item.name} · ${x.item.brand}` : x.item.name, qty: x.c.qty, price: x.item.price });
    if (x.c.exchange && x.item.oldBatteryExchange) lines.push({ itemId: `${x.item.id}x`, name: 'Old battery exchange', qty: x.c.qty, price: -x.item.oldBatteryExchange, exchange: true });
  }
  const docs = bill.lines.flatMap((x) => (x.item.needsDocs ?? []).map((name) => ({ name, status: 'Missing' as const })));
  const at = new Date(now()).toISOString();
  const id = newId(store);
  const order: Order = {
    id, storeId: store.id, flow: bill.flow, step: 0,
    customer: { ...v.customer, address: input.address || v.customer.address, pincode: v.pincode! },
    area: bill.check.place!.area, distanceKm: bill.check.distanceKm,
    vehicle: v.vehicleKey ? { plate: v.plate, label: vehicleLabel(v.vehicleKey) } : undefined,
    slot: input.slot, lines,
    subtotal: bill.subtotal, discount: bill.discount, tax: bill.tax, taxPercent: store.taxPercent,
    deliveryFee: bill.fee, total: bill.total, payment: input.payment,
    gateway: input.payment === 'online' ? store.gateway : undefined,
    paidTo: input.payment === 'online' ? `${store.name} (${store.gateway})` : bill.flow === 'delivery' ? 'Cash to rider' : 'Pay at the store',
    deliveryOtp: bill.flow === 'delivery' ? otp4() : undefined,
    proofs: [], docs, timeline: [{ step: 0, at }], createdAt: at,
  };
  mutate((d) => {
    d.orders.unshift(order);
    const c = d.customers.find((x) => x.phone === order.customer.phone);
    if (c) { c.address = order.customer.address; c.pincode = order.customer.pincode; }
    d.visits[store.id] = { ...d.visits[store.id], cart: [], customer: c ?? d.visits[store.id].customer };
  });
  return { id };
}

export function uploadDoc(orderId: string, name: string, file: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    const doc = o?.docs.find((x) => x.name === name);
    if (doc) { doc.file = file; doc.status = 'Uploaded'; }
  });
}

// ---------- Store owner ----------

export function ownerLogin(store: Store, phone: string, otp: string): string | null {
  if (phone !== store.ownerPhone) return `This number is not the owner of ${store.name}`;
  if (otp !== DEMO_OTP) return 'Wrong OTP. Demo OTP is 123456';
  mutate((d) => { if (!d.owners.includes(store.id)) d.owners.push(store.id); });
  return null;
}

export const ownerLogout = (storeId: string) => mutate((d) => { d.owners = d.owners.filter((x) => x !== storeId); });

export const ordersOf = (db: Db, storeId: string) => db.orders.filter((o) => o.storeId === storeId);

/** What still blocks the next step (washing proof, missing documents...). */
export function blockers(store: Store, o: Order): string[] {
  const out: string[] = [];
  const has = (stage: 'before' | 'after', type: 'photo' | 'video') => o.proofs.some((p) => p.stage === stage && p.type === type);
  if (o.flow === 'service' && store.categories.includes('washing')) {
    const stage = o.step === 1 ? 'before' : o.step === 2 ? 'after' : undefined;
    if (stage) {
      if (!has(stage, 'photo')) out.push(`Upload a ${stage} photo`);
      if (store.washProof === 'photo_video' && !has(stage, 'video')) out.push(`Upload a ${stage} video`);
    }
  }
  if (o.flow === 'rto' && o.step === 0) {
    const missing = o.docs.filter((d) => d.status === 'Missing').map((d) => d.name);
    if (missing.length) out.push(`Customer still has to upload: ${missing.join(', ')}`);
  }
  return out;
}

export function advance(orderId: string, otp?: string): string | null {
  const db = getDb();
  const o = db.orders.find((x) => x.id === orderId);
  const store = o && db.stores.find((s) => s.id === o.storeId);
  if (!o || !store) return 'Order not found';
  if (o.cancelled || o.step >= FLOW_STEPS[o.flow].length - 1) return 'Order is already closed';
  const block = blockers(store, o);
  if (block.length) return block.join('. ');
  if (o.flow === 'delivery' && o.step === 3 && otp !== o.deliveryOtp) return 'OTP does not match. Ask the customer for the 4 digit OTP.';
  mutate((d) => {
    const x = d.orders.find((y) => y.id === orderId)!;
    x.step += 1;
    const at = new Date(now()).toISOString();
    let note: string | undefined;
    if (x.flow === 'delivery' && x.step === 3) {
      x.rider = store.riderPayment === 'business'
        ? { name: 'Sonu (store rider)', phone: store.carePhone.replace('+91 ', ''), paidBy: 'business', fee: x.deliveryFee }
        : { name: 'Ravi Patel (Autozo rider)', phone: '9839011223', paidBy: 'autozo', fee: x.deliveryFee };
      note = `${x.rider.name} · rider paid by ${x.rider.paidBy === 'business' ? store.name : 'Autozo'}`;
    }
    if (x.flow === 'rto' && x.step === 1) x.docs.forEach((doc) => { if (doc.status === 'Uploaded') doc.status = 'Verified'; });
    if (x.flow === 'delivery' && x.step === 4) note = 'OTP matched';
    x.timeline.push({ step: x.step, at, note });
  });
  return null;
}

export function cancelOrder(orderId: string, reason: string) {
  mutate((d) => {
    const x = d.orders.find((y) => y.id === orderId);
    if (x) { x.cancelled = true; x.timeline.push({ step: x.step, at: new Date(now()).toISOString(), note: `Cancelled: ${reason}` }); }
  });
}

export function addProof(orderId: string, stage: 'before' | 'after', type: 'photo' | 'video', file: string) {
  mutate((d) => {
    const x = d.orders.find((y) => y.id === orderId);
    if (x) x.proofs.push({ stage, type, file, at: new Date(now()).toISOString() });
  });
}

export const updateStore = (storeId: string, patch: Partial<Store>) =>
  mutate((d) => {
    const s = d.stores.find((x) => x.id === storeId);
    if (s) Object.assign(s, patch);
  });

/** Own payment gateway. The real server checks the keys with the gateway and keeps the secret encrypted. */
export function connectGateway(store: Store, gateway: Gateway, keyId: string, secret: string): string | null {
  if (keyId.trim().length < 8) return 'Enter the key id from your gateway dashboard';
  if (secret.trim().length < 8) return 'Enter the key secret from your gateway dashboard';
  const masked = keyId.trim().slice(0, 8) + '••••' + keyId.trim().slice(-4);
  updateStore(store.id, { gateway, gatewayKeyId: masked, gatewayConnected: true, status: store.status === 'Setup' && store.gstin ? 'Live' : store.status });
  return null;
}

export function saveTax(store: Store, gstin: string, taxPercent: number): string | null {
  const g = gstin.trim().toUpperCase();
  if (g && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return 'GSTIN looks wrong. It has 15 characters, like 09ABCDE1234F1Z5.';
  updateStore(store.id, { gstin: g, taxPercent, status: store.status === 'Setup' && store.gatewayConnected && g ? 'Live' : store.status });
  return null;
}

export function saveBank(store: Store, bank: BankAccount): string | null {
  if (!bank.holder.trim()) return 'Enter the account holder name';
  if (!/^\d{4}$/.test(bank.accountLast4)) return 'Enter the account number';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc.toUpperCase())) return 'IFSC looks wrong, like HDFC0001234';
  updateStore(store.id, { bank: { ...bank, ifsc: bank.ifsc.toUpperCase(), updatedAt: new Date(now()).toISOString() } });
  return null;
}

export const saveItem = (item: CatalogItem) =>
  mutate((d) => {
    const i = d.catalog.findIndex((x) => x.id === item.id);
    if (i >= 0) d.catalog[i] = item;
    else d.catalog.unshift(item);
  });

export const newItemId = () => `IT${String(900 + getDb().catalog.length)}`;

/** Owner money view: online money lands in the store's own gateway; rider cost depends on rider payment. */
export function moneySummary(db: Db, store: Store) {
  const orders = ordersOf(db, store.id).filter((o) => !o.cancelled);
  const online = orders.filter((o) => o.payment === 'online').reduce((s, o) => s + o.total, 0);
  const cash = orders.filter((o) => o.payment === 'cod').reduce((s, o) => s + o.total, 0);
  const tax = orders.reduce((s, o) => s + o.tax, 0);
  const riderCost = orders.filter((o) => o.rider?.paidBy === 'business').reduce((s, o) => s + (o.rider?.fee ?? 0), 0);
  return { online, cash, tax, riderCost, count: orders.length, open: orders.filter((o) => o.step < FLOW_STEPS[o.flow].length - 1).length };
}

