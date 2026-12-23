/**
 * Customer side of one store. The store and its items are public; orders, chats and complaints come after the OTP login.
 * The cart, the place and the vehicle stay on this device until an order is placed. The server works out every price again.
 */
import { otpSession, phoneCheck } from '../../../anshpath-panels/ui/phone-check';
import { useSyncExternalStore } from 'react';
import { useParams } from 'react-router-dom';
import { deliveryFee, km, normPlate } from '../lib';
import { ApiError, call, createLive, gps, placeByPincode, placeByPoint, toast } from './live';
import type { PlaceFound, Sent } from './live';
import { modelName } from './master';
import type { Alert, CatalogItem, Complaint, Conversation, Customer, FlowKind, MasterModel, Order, Store } from '../types';

export interface CartLine { itemId: string; qty: number; exchange?: boolean }
export interface PickedVehicle { modelId?: string; label: string; plate?: string }
export interface Visit { place?: PlaceFound; byGps?: boolean; vehicle?: PickedVehicle; cart: CartLine[] }

export interface ShopDb { store: Store | null; catalog: CatalogItem[]; customer: Customer | null; orders: Order[]; complaints: Complaint[]; conversations: Conversation[]; alerts: Alert[] }
const EMPTY: ShopDb = { store: null, catalog: [], customer: null, orders: [], complaints: [], conversations: [], alerts: [] };
const NO_CART: Visit = { cart: [] };

function openShop(slug: string) {
  const live = createLive<ShopDb>('shop', EMPTY, `anshpath_shop_${slug}`);
  const visitKey = `anshpath_visit_${slug}`;
  let open: { store: Store; catalog: CatalogItem[] } | null = null;
  let state = 'loading';
  let visit: Visit = NO_CART;
  try { visit = { ...NO_CART, ...JSON.parse(localStorage.getItem(visitKey) ?? '{}') }; } catch { /* start with an empty cart */ }
  const listeners = new Set<() => void>(); const emit = () => listeners.forEach((l) => l());
  let timer: number | undefined;

  async function load() {
    try { open = await call(`/public/store?slug=${encodeURIComponent(slug)}`); state = ''; }
    catch (e) { if (!open) state = (e as ApiError).status === 404 ? 'none' : (e as Error).message; }
    emit();
  }
  const sub = (cb: () => void) => {
    listeners.add(cb);
    if (!timer) { void load(); timer = window.setInterval(() => { if (document.visibilityState === 'visible' && !live.token()) void load(); }, 60_000); }
    return () => { listeners.delete(cb); if (!listeners.size) { clearInterval(timer); timer = undefined; } };
  };
  const setVisit = (v: Visit) => { visit = v; try { localStorage.setItem(visitKey, JSON.stringify(v)); } catch { /* keep it in memory */ } emit(); };
  return { slug, live, sub, load, state: () => state, open: () => open, visit: () => visit, setVisit };
}
type Shop = ReturnType<typeof openShop>;
const shops = new Map<string, Shop>();
export const shopOf = (slug: string) => { let s = shops.get(slug); if (!s) shops.set(slug, (s = openShop(slug))); return s; };

/** The store in the address bar. `store` is always there inside StoreLayout. */
export function useShop() {
  const { slug = '' } = useParams();
  const shop = shopOf(slug);
  const mine = shop.live.useDb();
  const open = useSyncExternalStore(shop.sub, shop.open);
  const state = useSyncExternalStore(shop.sub, shop.state);
  const visit = useSyncExternalStore(shop.sub, shop.visit);
  const loggedIn = !!mine.store;
  return { shop, state, visit, store: (mine.store ?? open?.store) as Store, catalog: loggedIn ? mine.catalog : open?.catalog ?? [], customer: mine.customer, orders: mine.orders, complaints: mine.complaints, conversations: mine.conversations, alerts: mine.alerts };
}

/** Which store does this web address belong to? Empty on the main address. */
export async function slugOfHost(host: string): Promise<string> {
  if (import.meta.env.VITE_STORE_SLUG) return import.meta.env.VITE_STORE_SLUG;
  if (/^(localhost|[\d.]+|\[.*\])$/.test(host)) return '';
  try { return (await call<{ store: Store }>(`/public/store?host=${encodeURIComponent(host)}`)).store.slug; } catch (e) { if ((e as ApiError).status === 404) return ''; throw e; }
}

/* ---------- Place and vehicle ---------- */

/** Nearest open branch, or the main shop. The server uses the same rule. */
export function serviceCheck(store: Store, place?: PlaceFound) {
  if (!place) return { known: false, ok: false, distanceKm: 0 };
  const distanceKm = Math.min(...[store, ...store.branches].map((b) => km(b, place)));
  return { known: true, ok: distanceKm <= store.serviceRadiusKm, distanceKm };
}
export async function setPincode(shop: Shop, pincode: string) { const place = await placeByPincode(pincode); shop.setVisit({ ...shop.visit(), place, byGps: false }); }
export async function locate(shop: Shop) {
  const p = await gps(); if (!p) throw new Error('GPS is off or not allowed. Type your pincode.');
  shop.setVisit({ ...shop.visit(), place: await placeByPoint(p), byGps: true });
}
export const setVehicle = (shop: Shop, vehicle?: PickedVehicle) => shop.setVisit({ ...shop.visit(), vehicle });
export async function findPlate(shop: Shop, text: string, models: MasterModel[]) {
  const plate = normPlate(text);
  const f = await call<{ brand: string; model: string; year: number; fuel: string }>(`/public/vehicle?plate=${plate}`);
  const near = (a: string, b: string) => a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase());
  const m = models.find((x) => near(f.brand, x.brand) && near(f.model, x.model));
  setVehicle(shop, { modelId: m?.id, plate, label: `${m ? modelName(m) : `${f.brand} ${f.model}`} ${f.year} ${f.fuel}` });
}
/** A part with no list fits every vehicle. An unknown model never says "fits". */
export const fitsVehicle = (i: CatalogItem, v?: PickedVehicle) => !v?.modelId || !i.fits?.length || i.fits.includes(v.modelId);

/* ---------- Cart ---------- */

export function setQty(shop: Shop, itemId: string, qty: number) {
  const v = shop.visit(); const has = v.cart.some((x) => x.itemId === itemId);
  shop.setVisit({ ...v, cart: qty <= 0 ? v.cart.filter((x) => x.itemId !== itemId) : has ? v.cart.map((x) => (x.itemId === itemId ? { ...x, qty } : x)) : [...v.cart, { itemId, qty }] });
}
export const setExchange = (shop: Shop, itemId: string, exchange: boolean) => { const v = shop.visit(); shop.setVisit({ ...v, cart: v.cart.map((x) => (x.itemId === itemId ? { ...x, exchange } : x)) }); };

export function cartBill(store: Store, catalog: CatalogItem[], v: Visit) {
  const lines = v.cart.flatMap((c) => { const item = catalog.find((i) => i.id === c.itemId); return item ? [{ c, item }] : []; });
  const subtotal = lines.reduce((s, x) => s + x.item.price * x.c.qty, 0);
  const discount = lines.reduce((s, x) => s + (x.c.exchange && x.item.oldBatteryExchange ? x.item.oldBatteryExchange * x.c.qty : 0), 0);
  const tax = Math.round(((subtotal - discount) * store.taxPercent) / 100);
  const flow: FlowKind = lines.some((x) => x.item.kind === 'document') ? 'rto' : lines.some((x) => x.item.kind === 'service' || x.item.doorstep) ? 'service' : 'delivery';
  const needsTrip = flow === 'delivery' || lines.some((x) => x.item.doorstep);
  const check = serviceCheck(store, v.place);
  const fee = needsTrip && check.known ? deliveryFee(store, check.distanceKm) : 0;
  return { lines, subtotal, discount, tax, fee, total: subtotal - discount + tax + fee, flow, needsTrip, check, count: lines.reduce((s, x) => s + x.c.qty, 0) };
}

/* ---------- Login ---------- */

export const sendOtp = async (shop: Shop, phone: string) => phoneCheck(await call('/shop/auth/otp', { body: { phone, slug: shop.slug } }), phone);
/** Says true when the customer still has to give a name. */
export async function verifyOtp(shop: Shop, phone: string, code: string) {
  const r = await call<{ token: string; name?: string }>('/shop/auth/verify', { body: { phone, code, session: otpSession(), slug: shop.slug } });
  await shop.live.begin(r.token);
  const c = shop.live.getDb().customer;
  if (c?.pincode && !shop.visit().place) await setPincode(shop, c.pincode).catch(() => undefined);
}

/* ---------- Orders ---------- */

export interface PlaceOrder { payment: 'online' | 'cod'; address: string; slot?: string }
export async function placeOrder(shop: Shop, input: PlaceOrder): Promise<Sent<{ id: string }>> {
  const v = shop.visit(); const p = v.place!;
  const res = await shop.live.send<{ id: string }>('placeOrder', {
    ...input, lines: v.cart, pincode: p.pincode, at: v.byGps ? { lat: p.lat, lng: p.lng } : undefined, vehicle: v.vehicle ? { plate: v.vehicle.plate, label: v.vehicle.label } : undefined,
  }, undefined, true);
  if (res.ok) shop.setVisit({ ...shop.visit(), cart: [] });
  return res;
}
/** Opens the gateway's own payment page. It comes back to the order page. */
export async function payNow(shop: Shop, orderId: string) {
  const r = await shop.live.send<{ url: string }>('startPayment', { orderId, origin: window.location.origin });
  if (r.ok) window.location.assign(r.result.url);
  return r;
}
export async function uploadFor(shop: Shop, file: File) { return shop.live.upload(file); }
export async function uploadDoc(shop: Shop, orderId: string, name: string, file: File) {
  const f = await shop.live.upload(file); if (!f) return;
  if ((await shop.live.send('uploadDoc', { orderId, name, fileId: f.id })).ok) toast(`${name} is with the store now.`, 'ok');
}
