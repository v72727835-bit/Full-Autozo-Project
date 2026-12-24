import { z } from 'zod';
import { act, actAsync, Actions, bankInput, gstin, id, money, opt, pan, phone, pincode, point, text } from './actions';
import { App, Ctx } from './app';
import { emptyBank, newBank, putDoc, readAlerts, sendChat, showAlerts, showBank, showChats, showDocs, STORE_DOCS } from './common';
import { AppError, nowIso } from './db';
import { km, Point } from './geo';
import { checkKeys, GATEWAYS } from './gateways';
import { digits } from './secure';
import { insertRider, livePoint, showRider } from './rider';
import type * as T from './types';

export const STAFF_PERMS: Record<T.StoreStaff['role'], Ctx['perms']> = {
  owner: { orders: 'edit', items: 'edit', brand: 'edit', money: 'edit', riders: 'edit', staff: 'edit', setup: 'edit' },
  manager: { orders: 'edit', items: 'edit', brand: 'edit', riders: 'edit', money: 'view' },
  orders: { orders: 'edit' },
  accounts: { orders: 'view', money: 'edit' },
};

/** What anyone may see about a store. */
export function publicStore(app: App, s: T.Store) {
  return {
    id: s.id, slug: s.slug, domain: s.domainStatus === 'Live' ? s.domain : undefined, name: s.name, tagline: s.tagline, owner: '', ownerPhone: '', carePhone: s.carePhone, careEmail: s.careEmail, address: s.address, city: s.city, pincode: s.pincode, lat: s.lat, lng: s.lng,
    logoText: s.logoText, logoColor: s.logoColor, logoFile: s.logoFile, logoUrl: app.fileUrl(s.logoFileId), photoUrl: app.fileUrl(s.photoFileId), categories: s.categories, specialist: s.specialist, serviceRadiusKm: s.serviceRadiusKm,
    gateway: s.gatewayMode === 'autozo' ? app.integrations.gateway : s.gateway, gatewayMode: s.gatewayMode, gatewayKeyId: '', gatewayConnected: canPayOnline(app, s), codEnabled: s.codEnabled, gstin: s.gstin, taxPercent: s.taxPercent, riderPayment: s.riderPayment,
    deliveryBase: s.deliveryBase, deliveryPerKm: s.deliveryPerKm, washProof: s.washProof, bank: emptyBank(), status: s.status, branches: s.branches.filter((b) => b.active).map(({ active: _a, ...b }) => b),
  };
}
export const canPayOnline = (app: App, s: T.Store) => (s.gatewayMode === 'autozo' ? s.sharedAllowed && !!app.integrations.gatewaySealed : s.gatewayConnected);

/** The owner's copy: everything except the gateway secret and the sealed bank number. */
export function ownStore(app: App, s: T.Store, c: Ctx) {
  const { gatewaySealed: _g, bank, documents, logoFileId, photoFileId, ...rest } = s;
  const money = !!c.perms.money;
  return { ...rest, webAddress: `${s.slug}.${app.cfg.baseDomain}`, logoUrl: app.fileUrl(logoFileId), photoUrl: app.fileUrl(photoFileId), bank: money ? showBank(bank) : emptyBank(), documents: c.perms.setup ? showDocs(app, documents) : [], onlineReady: canPayOnline(app, s), checklist: checklist(app, s), sharedGateway: app.integrations.gatewaySealed ? app.integrations.gateway : '' };
}

export function checklist(app: App, s: T.Store) {
  return [
    { key: 'profile', label: 'Store name, address and contact', ok: !!(s.name && s.address && s.carePhone) },
    { key: 'items', label: 'At least one item or service', ok: app.items.count({ owner: `store:${s.id}` }) > 0 },
    { key: 'tax', label: 'GSTIN and PAN', ok: !!(s.gstin && s.pan) },
    { key: 'kyc', label: 'KYC documents', ok: s.documents.filter((d) => d.required).every((d) => ['Uploaded', 'Verified'].includes(d.status)) },
    { key: 'bank', label: 'Bank account', ok: !!s.bank.accountLast4 },
    { key: 'payment', label: 'Payment gateway, or pay on delivery', ok: canPayOnline(app, s) || s.codEnabled },
  ];
}

const showItem = (app: App, i: T.Item) => ({ id: i.id, storeId: i.owner.slice(6), category: i.category, kind: i.kind, name: i.name, description: i.description, price: i.price, mrp: i.mrp, partNumber: i.partNumber, brand: i.brand, source: i.source, stock: i.stock, fits: i.fits, durationMins: i.durationMins, includes: i.includes, oldBatteryExchange: i.oldBatteryExchange, needsDocs: i.needsDocs, doorstep: i.doorstep, active: i.active, photoUrl: app.fileUrl(i.photoId) });
export const storeItems = (app: App, storeId: string, all = false) => app.items.find({ owner: `store:${storeId}` }).filter((i) => all || i.active).map((i) => showItem(app, i));

/** forCustomer adds the delivery OTP and the pay link; the store's copy never holds the OTP. */
export function showStoreOrder(app: App, o: T.StoreOrder, forCustomer: boolean) {
  const { otpTries: _t, customerId: _c, lat: _a, lng: _b, deliveryOtp, ...rest } = o;
  const job = app.jobs.get(o.jobId);
  const pay = app.payments.one({ orderId: o.id, status: 'Pending' });
  const refund = app.refunds.one({ orderId: o.id });
  return {
    ...rest, deliveryOtp: forCustomer ? deliveryOtp : undefined, payUrl: forCustomer && !o.paid && !o.cancelled ? pay?.url : undefined,
    job: job && { id: job.id, status: job.status, own: !!job.onlyRiderId }, riderAt: job?.status === 'PickedUp' || job?.status === 'AtDrop' ? livePoint(app.riders.get(job.riderId)) : undefined,
    refund: refund && { status: refund.status, amount: refund.amount, note: refund.note, reference: refund.reference },
    proofs: o.proofs.map(({ fileId, ...p }) => ({ ...p, url: app.fileUrl(fileId) })), docs: o.docs.map(({ fileId, ...d }) => ({ ...d, url: app.fileUrl(fileId) })),
  };
}

export function storeState(app: App, c: Ctx) {
  const s = app.stores.need(c.storeId, 'Store');
  const p = c.perms; const branch = app.staff.get(c.id)?.branchId;
  const orders = p.orders ? app.storeOrders.find({ storeId: s.id }, { limit: 2000 }).filter((o) => !branch || o.branchId === branch) : [];
  const complaints = p.orders ? app.complaints.find({ tenant: s.id }) : [];
  return {
    me: { id: c.id, name: c.name, role: c.storeRole, perms: p }, stores: app.staff.find({ phone: app.staff.need(c.id).phone, active: true }).map((x) => app.stores.need(x.storeId)).map((x) => ({ slug: x.slug, name: x.name })), store: ownStore(app, s, c), catalog: storeItems(app, s.id, true), orders: orders.map((o) => showStoreOrder(app, o, false)),
    staff: p.staff ? app.staff.find({ storeId: s.id }) : [], riders: p.riders || p.orders ? app.riders.find({ tenant: s.id }).map((r) => showRider(app, r)) : [],
    alerts: showAlerts(app, c.address), conversations: p.orders ? showChats(app, c.address) : [],
    refunds: p.money ? app.refunds.find({ tenant: s.id }) : [], payments: p.money ? app.payments.find({ tenant: s.id }).map(({ url: _u, linkId: _l, ...x }) => x) : [],
    settlements: p.money ? app.settlements.find({ payeeId: s.id }).map(({ settledBy: _r, ...x }) => x) : [], riderPayouts: p.money ? app.settlements.find({ payer: s.id }) : [],
    dues: p.money ? app.dues.find({ storeId: s.id }) : [], plans: app.plans.find({ active: true }, { order: 'asc' }), subscription: s.subscription,
    complaints: complaints.map(({ customerId: _c, photoId, ...x }) => ({ ...x, photoUrl: app.fileUrl(photoId), updates: x.updates.map(({ fileId, ...u }) => ({ ...u, url: app.fileUrl(fileId) })) })),
    accessLog: p.setup ? app.audit.find({ target: `store:${s.id}` }, { limit: 50 }) : [], categories: app.categories.find({ enabled: true }, { order: 'asc' }),
  };
}

/* ------------------------------ create ------------------------------ */

const slugOf = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'store';
const RESERVED = ['www', 'admin', 'partner', 'rider', 'app', 'api', 'mail', 'ftp', 'store', 'stores', 'cpanel', 'webmail', 'login', 'new', 'owner'];
export function freeSlug(app: App, name: string) {
  const base = slugOf(name); let slug = base; let n = 1;
  while (RESERVED.includes(slug) || app.stores.one({ slug })) slug = `${base}-${++n}`;
  return slug;
}

export const storeApply = z.object({ name: text(80, 3), owner: text(80, 3), categories: z.array(id).min(1).max(14), address: text(200, 6), city: z.string().trim().max(60).default(''), pincode, serviceRadiusKm: z.number(), at: point.optional() });

export function createStore(app: App, mobile: string, f: z.output<typeof storeApply>): T.Store {
  const cats = f.categories.filter((x) => app.category(x).enabled); if (!cats.length) throw new AppError('Pick at least one category');
  const place = app.place(f.pincode);
  const s = app.stores.insert({
    id: app.sql.nextId('WL'), slug: freeSlug(app, f.name), name: f.name, tagline: '', owner: f.owner, ownerPhone: mobile, carePhone: `+91 ${mobile}`, address: f.address, city: f.city || place.city, pincode: f.pincode, lat: f.at?.lat ?? place.lat, lng: f.at?.lng ?? place.lng,
    logoText: f.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), logoColor: '#1F6F54', categories: cats, serviceRadiusKm: app.radius(f.serviceRadiusKm), gatewayMode: 'own', gateway: 'Razorpay', gatewayKeyId: '', gatewayConnected: false, sharedAllowed: true,
    codEnabled: true, gstin: '', taxPercent: app.settings.defaultGst, riderPayment: 'autozo', deliveryBase: app.settings.deliveryFee, deliveryPerKm: 5, washProof: cats.includes('washing') ? 'photo_video' : undefined,
    bank: emptyBank(f.owner), documents: STORE_DOCS(), branches: [], status: 'Setup', subscription: { status: 'None' }, apiEnabled: true, createdAt: nowIso(),
  });
  app.staff.insert({ id: app.sql.nextId('SF'), storeId: s.id, phone: mobile, name: f.owner, role: 'owner', active: true });
  app.supportChat(`store:${s.id}`, s.name);
  app.notifyAdmin({ type: 'approval', title: 'New white label store', body: `${s.name}, ${s.city}`, link: '/white-label' });
  return s;
}

/* ------------------------------ orders ------------------------------ */

/** Nearest open branch (or the main shop) that covers this point. */
export function nearestBranch(s: T.Store, p: Point) {
  const all = [{ id: undefined as string | undefined, lat: s.lat, lng: s.lng }, ...s.branches.filter((b) => b.active)];
  return all.map((b) => ({ id: b.id, d: km(b, p) })).sort((a, b) => a.d - b.d)[0];
}

export const placeInput = z.object({
  lines: z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(50), exchange: z.boolean().optional() })).min(1).max(40), payment: z.enum(['online', 'cod']), address: z.string().trim().max(300).default(''), pincode, at: point.optional(),
  slot: opt(60), vehicle: z.object({ plate: opt(20), label: text(120) }).optional(),
});

/** Prices, tax, distance and stock are all worked out here again. The browser's numbers are never used. */
export function placeStoreOrder(app: App, s: T.Store, c: T.Customer, f: z.output<typeof placeInput>): T.StoreOrder {
  if (s.status !== 'Live') throw new AppError('This store is not taking orders yet');
  const lines = f.lines.map((l) => ({ l, item: app.items.get(l.itemId) }));
  if (lines.some((x) => !x.item || x.item.owner !== `store:${s.id}` || !x.item.active)) throw new AppError('An item in your cart is no longer sold. Remove it and try again.');
  const items = lines as { l: (typeof f.lines)[number]; item: T.Item }[];
  for (const { l, item } of items) if (item.stock !== undefined && item.stock < l.qty) throw new AppError(item.stock ? `Only ${item.stock} left of ${item.name}` : `${item.name} is out of stock`);
  const flow: T.Flow = items.some((x) => x.item.kind === 'document') ? 'rto' : items.some((x) => x.item.kind === 'service' || x.item.doorstep) ? 'service' : 'delivery';
  const place = app.place(f.pincode); const pt = f.at ?? place;
  const near = nearestBranch(s, pt);
  if (near.d > s.serviceRadiusKm) throw new AppError(`You are ${near.d} km away. ${s.name} serves up to ${s.serviceRadiusKm} km.`);
  if (f.payment === 'online' && !canPayOnline(app, s)) throw new AppError('Online payment is not set up for this store');
  if (f.payment === 'cod' && !s.codEnabled) throw new AppError('This store takes online payment only');
  const trip = flow === 'delivery' || items.some((x) => x.item.doorstep);
  if (trip && f.address.length < 5) throw new AppError('Enter your address');
  if (flow === 'service' && !f.slot) throw new AppError('Pick a time slot');
  const out: T.StoreOrder['lines'] = []; let subtotal = 0; let discount = 0;
  for (const { l, item } of items) {
    out.push({ itemId: item.id, name: item.brand && item.kind === 'product' ? `${item.name}, ${item.brand}` : item.name, qty: l.qty, price: item.price }); subtotal += item.price * l.qty;
    if (l.exchange && item.oldBatteryExchange) { out.push({ itemId: `${item.id}x`, name: 'Old battery exchange', qty: l.qty, price: -item.oldBatteryExchange, exchange: true }); discount += item.oldBatteryExchange * l.qty; }
    if (item.stock !== undefined) { item.stock -= l.qty; app.items.save(item); }
  }
  const tax = Math.round(((subtotal - discount) * s.taxPercent) / 100);
  const fee = trip ? Math.round(s.deliveryBase + s.deliveryPerKm * near.d) : 0;
  const plan = app.plans.get(s.subscription.planId); const pct = s.commissionPercent ?? plan?.commissionPercent ?? app.settings.commissionPercent;
  const o = app.storeOrders.insert({
    id: app.sql.nextId(s.logoText.replace(/[^A-Z]/gi, '').toUpperCase().slice(0, 2) || 'OR', 50001), storeId: s.id, branchId: near.id, customerId: c.id, flow, step: 0,
    customer: { phone: c.phone, name: c.name, address: f.address || c.address, pincode: f.pincode }, area: place.area || place.city, lat: pt.lat, lng: pt.lng, distanceKm: near.d, vehicle: f.vehicle, slot: f.slot, lines: out, subtotal, discount, tax, taxPercent: s.taxPercent, deliveryFee: fee, total: subtotal - discount + tax + fee,
    payment: f.payment, paid: false, gateway: f.payment === 'online' ? (s.gatewayMode === 'autozo' ? app.integrations.gateway : s.gateway) : undefined, gatewayMode: s.gatewayMode, paidTo: f.payment === 'online' ? s.name : flow === 'delivery' ? 'Cash to rider' : 'Pay at the store',
    deliveryOtp: flow === 'delivery' ? digits(4) : undefined, otpTries: 0, proofs: [], docs: items.flatMap((x) => (x.item.needsDocs ?? []).map((name) => ({ name, status: 'Missing' as const }))), timeline: [{ step: 0, at: nowIso() }], createdAt: nowIso(), commission: Math.round(((subtotal - discount) * pct) / 100),
  });
  c.address = o.customer.address; c.pincode = f.pincode; app.customers.save(c);
  if (f.payment === 'cod') app.notifyStore(s, { type: 'order', title: `New order #${o.id}`, body: `${c.name}, ₹${o.total}`, link: `/orders?open=${o.id}`, orderId: o.id });
  return o;
}

export function storeBlockers(s: T.Store, o: T.StoreOrder): string[] {
  const out: string[] = [];
  if (o.payment === 'online' && !o.paid) return ['Waiting for the customer to pay online'];
  const has = (stage: string, type: string) => o.proofs.some((p) => p.stage === stage && p.type === type);
  if (o.flow === 'service' && s.categories.includes('washing')) {
    const stage = o.step === 1 ? 'before' : o.step === 2 ? 'after' : '';
    if (stage && !has(stage, 'photo')) out.push(`Upload a ${stage} photo`);
    if (stage && s.washProof === 'photo_video' && !has(stage, 'video')) out.push(`Upload a ${stage} video`);
  }
  if (o.flow === 'rto' && o.step === 0) { const m = o.docs.filter((d) => d.status === 'Missing').map((d) => d.name); if (m.length) out.push(`Customer still has to upload: ${m.join(', ')}`); }
  return out;
}

const itemInput = z.object({
  id: z.string().max(80), category: id, kind: z.enum(['product', 'service', 'document']), name: text(120), description: z.string().trim().max(500).default(''), price: money, mrp: money.optional(), partNumber: opt(60), brand: opt(60), source: opt(20), stock: z.number().int().min(0).optional(),
  fits: z.array(z.string().max(80)).max(200).optional(), durationMins: z.number().int().min(0).optional(), includes: z.array(z.string().max(120)).max(30).optional(), oldBatteryExchange: money.optional(), needsDocs: z.array(z.string().max(120)).max(20).optional(), doorstep: z.boolean().optional(), active: z.boolean().default(true), photoId: z.string().max(80).optional(),
});

export function storeActions(app: App): Actions {
  const my = (c: Ctx) => app.stores.need(c.storeId, 'Store');
  const order = (c: Ctx, x: string) => {
    const o = app.storeOrders.need(x, 'Order'); const b = app.staff.get(c.id)?.branchId;
    if (o.storeId !== c.storeId || (b && o.branchId !== b)) throw new AppError('Order not found', 404); return o;
  };
  /** Legal details of a live store are checked again by Autozo when they change. */
  const recheck = (s: T.Store, what: string) => { if (s.status === 'Live') app.notifyAdmin({ type: 'approval', title: `${what} changed`, body: `${s.name}: please check again`, link: '/white-label' }); };

  return {
    updateStore: act(z.object({ name: opt(80), tagline: z.string().trim().max(160).optional(), specialist: z.string().trim().max(120).nullish(), logoText: opt(3), logoColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(), logoFileId: z.string().max(80).nullish(), photoFileId: z.string().max(80).nullish(), carePhone: opt(20), careEmail: z.string().email().or(z.literal('')).optional(), address: opt(200), city: opt(60), owner: opt(80), at: point.optional() }), (c, i) => {
      const s = my(c); const { logoFileId, photoFileId, at, specialist, ...rest } = i;
      for (const [k, v] of Object.entries(rest)) if (v !== undefined && (v !== '' || ['tagline', 'careEmail'].includes(k))) (s as any)[k] = v;
      if (specialist !== undefined) s.specialist = specialist || undefined;
      if (logoFileId !== undefined) { s.logoFileId = logoFileId ? app.makePublic(logoFileId, c.address).id : undefined; s.logoFile = logoFileId ? app.files.need(logoFileId).name : undefined; }
      if (photoFileId !== undefined) s.photoFileId = photoFileId ? app.makePublic(photoFileId, c.address).id : undefined;
      if (at) { s.lat = at.lat; s.lng = at.lng; }
      app.stores.save(s);
    }, 'brand'),
    updateDelivery: act(z.object({ serviceRadiusKm: z.number().optional(), riderPayment: z.enum(['business', 'autozo']).optional(), deliveryBase: money.optional(), deliveryPerKm: money.optional(), washProof: z.enum(['photo', 'photo_video']).optional() }), (c, i) => {
      const s = my(c); Object.assign(s, Object.fromEntries(Object.entries(i).filter(([, v]) => v !== undefined))); s.serviceRadiusKm = app.radius(s.serviceRadiusKm); app.stores.save(s);
    }, 'riders'),
    setCod: act(z.object({ on: z.boolean() }), (c, i) => { const s = my(c); s.codEnabled = i.on; app.stores.save(s); }, 'money'),
    setGatewayMode: act(z.object({ mode: z.enum(['own', 'autozo']) }), (c, i) => {
      const s = my(c); if (i.mode === 'autozo' && (!s.sharedAllowed || !app.integrations.gatewaySealed)) throw new AppError('The shared gateway is not open for this store');
      s.gatewayMode = i.mode; app.stores.save(s); app.log(c, 'gateway.mode', c.address, i.mode);
    }, 'money'),
    connectGateway: actAsync(z.object({ gateway: z.enum(GATEWAYS), keyId: text(100, 8), secret: text(200, 8) }), async (c, i) => {
      await checkKeys(app.fetch, i);
      app.sql.tx(() => {
        const s = my(c); Object.assign(s, { gateway: i.gateway, gatewayMode: 'own', gatewayKeyId: i.keyId, gatewaySealed: app.box.seal(i.secret), gatewayConnected: true }); app.stores.save(s); app.log(c, 'gateway.connect', c.address, i.gateway);
      });
    }, 'money'),
    saveTax: act(z.object({ gstin: gstin.or(z.literal('')), pan: pan.or(z.literal('')).optional(), taxPercent: z.number().refine((n) => [0, 5, 12, 18, 28, 40].includes(n), 'Pick a GST rate') }), (c, i) => { const s = my(c); const changed = s.gstin !== i.gstin; s.gstin = i.gstin; s.taxPercent = i.taxPercent; if (i.pan !== undefined) s.pan = i.pan || undefined; app.stores.save(s); if (changed) recheck(s, 'GSTIN'); }, 'money'),
    saveBank: act(bankInput, (c, i) => { const s = my(c); s.bank = newBank(app, i); app.stores.save(s); app.log(c, 'bank.change', c.address); recheck(s, 'Bank account'); app.notifyStore(s, { type: 'payout', title: 'Bank account changed', body: `${i.bank} ••${i.account.slice(-4)}. If this was not you, contact support now.`, link: '/bank' }); }, 'money'),
    uploadDocument: act(z.object({ docId: id, fileId: id }), (c, i) => { const s = my(c); putDoc(app, s.documents, i.docId, i.fileId, c.address); app.stores.save(s); recheck(s, 'KYC document'); }, 'setup'),
    submitForApproval: act(z.object({}), (c) => {
      const s = my(c); if (s.status !== 'Setup') throw new AppError('Already sent');
      const left = checklist(app, s).filter((x) => !x.ok).map((x) => x.label); if (left.length) throw new AppError(`Still needed: ${left.join(', ')}`);
      s.status = 'Review'; s.reviewNote = undefined; app.stores.save(s); app.log(c, 'store.submit', c.address);
      app.notifyAdmin({ type: 'approval', title: 'Store ready to approve', body: s.name, link: '/white-label' });
    }, 'setup'),
    setPaused: act(z.object({ on: z.boolean() }), (c, i) => { const s = my(c); if (i.on ? s.status !== 'Live' : s.status !== 'Paused') throw new AppError('Not possible now'); if (!i.on && s.reviewNote) throw new AppError('We paused this store. Contact support.'); s.status = i.on ? 'Paused' : 'Live'; app.stores.save(s); }, 'setup'),
    setDomain: act(z.object({ domain: z.string().trim().toLowerCase().regex(/^(?=.{4,100}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, 'Write it like www.mystore.com').or(z.literal('')) }), (c, i) => {
      const s = my(c); if (i.domain && (i.domain === app.cfg.baseDomain || i.domain.endsWith(`.${app.cfg.baseDomain}`) || i.domain.endsWith('autozo.org'))) throw new AppError('Use a domain that you own');
      if (i.domain && app.stores.find({ domain: i.domain }).some((x) => x.id !== s.id)) throw new AppError('This domain is already used by another store');
      s.domain = i.domain || undefined; s.domainStatus = i.domain ? 'Waiting' : undefined; app.stores.save(s); app.log(c, 'domain.set', c.address, i.domain);
    }, 'setup'),
    saveCategories: act(z.object({ categories: z.array(id).min(1).max(14) }), (c, i) => { const s = my(c); s.categories = i.categories.filter((x) => app.category(x).enabled || s.categories.includes(x)); if (!s.categories.length) throw new AppError('Pick at least one category'); if (s.categories.includes('washing') && !s.washProof) s.washProof = 'photo_video'; app.stores.save(s); }, 'brand'),

    saveItem: act(itemInput, (c, i) => {
      const s = my(c); if (!s.categories.includes(i.category)) throw new AppError('Add this category to your store first');
      if (i.mrp && i.mrp < i.price) throw new AppError('The price cannot be more than the MRP');
      const { id: itemId, photoId, ...data } = i; const old = app.items.get(itemId);
      if (old && old.owner !== c.address) throw new AppError('Item not found', 404);
      const photo = photoId && photoId !== old?.photoId ? app.makePublic(photoId, c.address).id : photoId ?? old?.photoId;
      const doc = { ...data, stock: i.kind === 'product' ? i.stock ?? 0 : undefined, owner: c.address, photoId: photo };
      if (old) app.items.save({ ...doc, id: old.id }); else app.items.insert({ ...doc, id: app.sql.nextId('IT') });
    }, 'items'),
    removeItem: act(z.object({ id }), (c, i) => { const x = app.items.need(i.id, 'Item'); if (x.owner !== c.address) throw new AppError('Item not found', 404); app.items.remove(x.id); }, 'items'),

    advance: act(z.object({ orderId: id, otp: z.string().max(10).optional(), riderId: z.string().max(80).optional(), self: z.boolean().optional() }), (c, i) => {
      const o = order(c, i.orderId); const s = my(c); const last = app.STEPS[o.flow].length - 1;
      if (o.cancelled || o.step >= last) throw new AppError('This order is already closed');
      const b = storeBlockers(s, o); if (b.length) throw new AppError(b.join('. '));
      if (o.flow === 'delivery' && o.step === 2) return handOver(app, c, s, o, i.riderId, !!i.self);
      if (o.flow === 'delivery' && o.step === 3) {
        if (o.jobId) throw new AppError('The rider completes this delivery with the OTP');
        // Returned, not thrown: a throw would undo the count of wrong tries.
        const { ok, left } = app.checkOtp('store', o.id, i.otp ?? '');
        if (!ok) return { error: left ? `OTP does not match. ${left} ${left === 1 ? 'try' : 'tries'} left. Ask the customer for the 4 digit OTP.` : 'OTP does not match. The order is now locked. Contact support to open it.' };
        return app.completeStoreOrder(app.storeOrders.need(o.id), 'OTP matched');
      }
      if (o.flow === 'rto' && o.step === 0) o.docs.forEach((d) => { if (d.status === 'Uploaded') d.status = 'Verified'; });
      if (o.step + 1 === last) app.completeStoreOrder(o); else app.moveStoreOrder(o, o.step + 1);
    }, 'orders'),
    rejectDoc: act(z.object({ orderId: id, name: text(120), note: text(200) }), (c, i) => { const o = order(c, i.orderId); const d = o.docs.find((x) => x.name === i.name); if (!d || o.step > 0) throw new AppError('Document not found', 404); d.status = 'Missing'; d.file = d.fileId = undefined; app.storeOrders.save(o); app.notify(`customer:${o.customerId}`, { type: 'order', title: `Upload ${i.name} again`, body: i.note, orderId: o.id }, o.customer.phone); }, 'orders'),
    cancelOrder: act(z.object({ orderId: id, reason: text(200) }), (c, i) => app.cancelStoreOrder(order(c, i.orderId), i.reason, 'store'), 'orders'),
    addProof: act(z.object({ orderId: id, stage: z.enum(['before', 'after']), type: z.enum(['photo', 'video']), fileId: id }), (c, i) => {
      const o = order(c, i.orderId); const f = app.ownFile(i.fileId, c.address); if (o.cancelled) throw new AppError('This order is closed');
      if (!f.mime.startsWith(i.type === 'photo' ? 'image/' : 'video/')) throw new AppError(`Pick a ${i.type}`);
      o.proofs.push({ stage: i.stage, type: i.type, file: f.name, fileId: f.id, at: nowIso() }); app.storeOrders.save(o);
    }, 'orders'),
    openChat: act(z.object({ orderId: id }), (c, i) => { const o = order(c, i.orderId); return { id: storeChat(app, o).id }; }, 'orders'),
    replyComplaint: act(z.object({ id, note: text(1000), status: z.enum(['InReview', 'Resolved']).default('InReview') }), (c, i) => {
      const x = app.complaints.need(i.id, 'Complaint'); if (x.tenant !== c.storeId) throw new AppError('Complaint not found', 404);
      x.status = i.status; x.updates.push({ status: i.status, at: nowIso(), note: i.note, by: 'partner' }); app.complaints.save(x);
      app.notify(`customer:${x.customerId}`, { type: 'complaint', title: 'Reply on your complaint', body: `${x.partnerName}: ${i.note.slice(0, 100)}`, orderId: x.orderId });
    }, 'orders'),
    decideRefund: actAsync(z.object({ id, approve: z.boolean(), note: z.string().trim().max(300).default('') }), (c, i) => app.decideRefund(c, i.id, i.approve, i.note, (_r, p) => p.account === c.storeId), 'money'),

    saveBranch: act(z.object({ id: z.string().max(80).optional(), name: text(80), kind: z.enum(['Shop', 'Warehouse', 'Service centre']), address: text(200, 5), pincode, phone, active: z.boolean().default(true), at: point.optional() }), (c, i) => {
      const s = my(c); const place = app.place(i.pincode); const old = s.branches.find((b) => b.id === i.id);
      if (i.id && !old) throw new AppError('Branch not found', 404);
      const keep = old && old.pincode === i.pincode ? old : place; const pt = i.at ?? { lat: keep.lat, lng: keep.lng };
      const b: T.Branch = { id: old?.id ?? app.sql.nextId('BR'), name: i.name, kind: i.kind, address: i.address, pincode: i.pincode, city: place.city, phone: i.phone, lat: pt.lat, lng: pt.lng, active: i.active };
      s.branches = old ? s.branches.map((x) => (x.id === b.id ? b : x)) : [...s.branches, b]; app.stores.save(s);
    }, 'setup'),
    saveStaff: act(z.object({ id: z.string().max(80).optional(), name: text(80), phone, role: z.enum(['manager', 'orders', 'accounts']), branchId: z.string().max(80).optional(), active: z.boolean().default(true) }), (c, i) => {
      const s = my(c); if (i.branchId && !s.branches.some((b) => b.id === i.branchId)) throw new AppError('Branch not found');
      const old = app.staff.get(i.id); if (i.id && old?.storeId !== c.storeId) throw new AppError('Staff not found', 404);
      if (old?.role === 'owner') throw new AppError("The owner's login cannot be changed here");
      if (app.staff.find({ storeId: s.id, phone: i.phone }).some((x) => x.id !== i.id)) throw new AppError('This number is already on your staff list');
      const doc = { storeId: s.id, name: i.name, phone: i.phone, role: i.role, branchId: i.branchId || undefined, active: i.active };
      if (old) { app.staff.save({ ...doc, id: old.id }); if (!i.active || old.phone !== i.phone) for (const x of app.sessions.find({ subject: old.id })) app.sessions.remove(x.id); } else app.staff.insert({ ...doc, id: app.sql.nextId('SF') });
      app.log(c, old ? 'staff.change' : 'staff.add', c.address, `${i.name}, ${i.role}`);
    }, 'staff'),
    addRider: act(z.object({ name: text(80, 3), phone, vehicleType: text(30), vehicleModel: text(60), plate: text(20, 4), pincode }), (c, i) => { insertRider(app, c.storeId, { name: i.name, phone: i.phone, vehicle: { type: i.vehicleType, model: i.vehicleModel, plate: i.plate.toUpperCase() }, pincode: i.pincode, km: app.settings.maxRadiusKm }, 'Verified'); }, 'riders'),
    setRiderActive: act(z.object({ id, active: z.boolean() }), (c, i) => { const r = app.riders.need(i.id, 'Rider'); if (r.tenant !== c.storeId) throw new AppError('Rider not found', 404); r.status = i.active ? 'Active' : 'Blocked'; if (!i.active) r.online = false; app.riders.save(r); }, 'riders'),
    takeCash: act(z.object({ id, amount: money.refine((n) => n > 0) }), (c, i) => { const r = app.riders.need(i.id, 'Rider'); if (r.tenant !== c.storeId) throw new AppError('Rider not found', 404); if (i.amount > r.cashInHand) throw new AppError(`The rider holds only ₹${r.cashInHand}`); r.cashInHand -= i.amount; app.riders.save(r); app.log(c, 'rider.cash', `rider:${r.id}`, `₹${i.amount}`); }, 'money'),
    settleRider: act(z.object({ id, reference: text(40) }), (c, i) => app.settle(c, i.id, i.reference, c.storeId), 'money'),
    choosePlan: act(z.object({ planId: id }), (c, i) => {
      const s = my(c); const p = app.plans.need(i.planId, 'Plan'); if (!p.active) throw new AppError('Plan not found', 404); if (s.subscription.planId === p.id) return;
      const first = !s.subscription.planId; const next = new Date(); next.setMonth(next.getMonth() + p.months);
      if (first && p.registrationFee) app.addDue(s.id, 'registration', p.registrationFee, 'Registration fee');
      app.addDue(s.id, 'subscription', p.price, `${p.name}, ${p.months} month${p.months > 1 ? 's' : ''}`);
      s.subscription = { planId: p.id, renewsAt: next.toISOString(), status: p.price ? 'Due' : 'Active' }; app.stores.save(s);
      app.notifyAdmin({ type: 'payout', title: 'Plan chosen', body: `${s.name}: ${p.name}`, link: '/plans' });
    }, 'money'),

    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (c, i) => readAlerts(app, c.address, i.id)),
    sendMessage: act(z.object({ id, text: text(2000) }), (c, i) => sendChat(app, c, i.id, i.text), 'orders'),
    markConversationRead: act(z.object({ id }), (c, i) => app.readChat(i.id, c.address), 'orders'),
  };
}

export const storeChat = (app: App, o: T.StoreOrder) => app.chat(`order:${o.id}`, { [`customer:${o.customerId}`]: o.customer.name, [`store:${o.storeId}`]: app.stores.need(o.storeId).name }, { orderId: o.id, tenant: o.storeId });

function handOver(app: App, c: Ctx, s: T.Store, o: T.StoreOrder, riderId: string | undefined, self: boolean) {
  const old = app.jobs.get(o.jobId);
  if (old && ['Offered', 'Accepted', 'AtPickup'].includes(old.status)) {
    if (!self && !riderId) throw new AppError(old.status === 'Offered' ? 'We are finding a rider' : 'The rider is on the way to you');
    if (old.status !== 'Offered') throw new AppError('A rider already accepted this delivery');
    app.cancelJob(old.id, 'The store changed the rider');
  }
  if (self) {
    o.jobId = undefined; o.rider = { name: `${c.name || s.name} (store)`, phone: s.ownerPhone, paidBy: 'business', fee: 0 };
    return app.moveStoreOrder(o, 3, `${s.name} brings it`);
  }
  const branch = s.branches.find((b) => b.id === o.branchId);
  const from = branch ?? { name: s.name, phone: s.ownerPhone, address: s.address, city: s.city, pincode: s.pincode, lat: s.lat, lng: s.lng };
  let own: { riderId: string; fee: number } | undefined;
  if (riderId) { const r = app.riders.need(riderId, 'Rider'); if (r.tenant !== s.id || r.status !== 'Active') throw new AppError('Rider not found', 404); own = { riderId, fee: o.deliveryFee }; }
  else if (s.riderPayment === 'business') throw new AppError('Pick your rider, or choose to deliver it yourself');
  const job = app.createJob({
    source: 'store', orderId: o.id, tenant: s.id, ownerId: s.id, categoryId: app.items.get(o.lines[0].itemId)?.category ?? s.categories[0], items: o.lines.filter((l) => !l.exchange).map((l) => ({ name: l.name, qty: l.qty })), forVehicle: o.vehicle?.label ?? '',
    pickup: { name: branch ? `${s.name}, ${branch.name}` : s.name, phone: from.phone, address: from.address, area: from.city, pincode: from.pincode, lat: from.lat, lng: from.lng }, drop: { name: o.customer.name, phone: o.customer.phone, address: o.customer.address, area: o.area, pincode: o.customer.pincode, lat: o.lat, lng: o.lng },
    tripKm: o.distanceKm, paymentMethod: o.payment === 'cod' ? 'cod' : 'upi', codAmount: o.payment === 'cod' ? o.total : 0, oldBatteryPickup: o.lines.some((l) => l.exchange),
  }, own);
  o.jobId = job.id; o.timeline.push({ step: 2, at: nowIso(), note: own ? 'Given to our rider' : 'Finding a rider' }); app.storeOrders.save(o);
}
