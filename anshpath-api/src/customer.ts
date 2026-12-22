import { z } from 'zod';
import { act, actAsync, Actions, id, opt, pincode, point, text, vehicle } from './actions';
import { App, AUTOZO, Ctx } from './app';
import { rating, readAlerts, sendChat, showAlerts, showChats } from './common';
import { AppError, inMins, nowIso } from './db';
import { km } from './geo';
import { digits } from './secure';
import { livePoint } from './rider';
import { placeInput, placeStoreOrder, publicStore, showStoreOrder, storeChat, storeItems } from './store';
import { lookupVehicle } from './vehicle';
import type * as T from './types';

const showCustomer = (c: T.Customer) => ({ id: c.id, phone: c.phone, name: c.name, email: c.email, address: c.address, pincode: c.pincode });
const showComplaint = (app: App, x: T.Complaint) => ({ id: x.id, orderId: x.orderId, categoryId: x.categoryId, businessName: x.partnerName, reason: x.reason, details: x.details, photoUri: app.fileUrl(x.photoId), status: x.status, createdAt: x.createdAt, updates: x.updates.map(({ fileId, ...u }) => ({ ...u, url: app.fileUrl(fileId) })) });

function business(app: App, partnerId: string, distanceKm: number) {
  const p = app.partners.need(partnerId);
  return { id: p.id, name: p.name, type: p.type, rating: rating(p), reviews: p.ratingCount, distanceKm, verified: p.verification === 'Verified', specialist: p.specialist };
}

/* ------------------------------ marketplace app ------------------------------ */

export function customerState(app: App, c: Ctx) {
  const me = app.customers.need(c.id, 'Account'); const s = app.settings;
  const inquiries = app.inquiries.find({ customerId: me.id }, { limit: 200 });
  const orders = app.orders.find({ customerId: me.id }, { limit: 300 });
  return {
    user: { ...showCustomer(me), vehicles: me.vehicles, quiet: !!me.quiet }, supportPhone: s.supportPhone, supportEmail: s.supportEmail, onlinePayment: !!app.integrations.gatewaySealed, gst: s.defaultGst,
    inquiries: inquiries.map((q) => {
      const leads = app.leads.find({ inquiryId: q.id });
      return {
        id: q.id, categoryId: q.categoryId, vehicle: q.vehicle, items: q.items, note: q.note, fulfilment: q.fulfilment, status: q.status, createdAt: q.createdAt, expiresAt: q.expiresAt, askedCount: leads.length,
        quotes: leads.filter((l) => l.quote && ['Quoted', 'Won', 'Lost'].includes(l.status)).map((l) => ({ ...l.quote!, id: l.id, inquiryId: q.id, business: business(app, l.partnerId, l.distanceKm) })),
      };
    }).map((q) => ({ ...q, quoteCount: q.quotes.length })),
    orders: orders.map((o) => {
      const { otpTries: _t, customerId: _c, partnerId, partnerName: _n, commission: _m, ...rest } = o;
      const job = app.jobs.get(o.jobId); const rider = job && job.status !== 'Offered' ? app.riders.get(job.riderId) : undefined; const p = app.partners.need(partnerId);
      const refund = app.refunds.one({ orderId: o.id });
      return {
        ...rest, deliveryOtp: ['Received', 'Cancelled'].includes(o.status) ? '' : o.deliveryOtp, business: business(app, partnerId, o.distanceKm), businessPhone: o.paid || o.status === 'OutForDelivery' ? p.phone : undefined, businessAddress: p.address, gstin: p.gstin, rated: o.rating,
        rider: rider && { name: rider.name, phone: rider.phone, vehicle: rider.vehicle.plate, rating: rating(rider), at: ['PickedUp', 'AtDrop'].includes(job!.status) ? livePoint(rider) : undefined },
        proofs: o.proofs.map(({ fileId, ...x }) => ({ ...x, url: app.fileUrl(fileId) })), refund: refund && { status: refund.status, amount: refund.amount, note: refund.note, reference: refund.reference },
      };
    }),
    notifications: showAlerts(app, c.address), complaints: app.complaints.find({ customerId: me.id }).map((x) => showComplaint(app, x)), conversations: showChats(app, c.address),
  };
}

const item = z.object({ id: z.string().max(80), name: text(150), partNumber: opt(60), priceFrom: z.number().min(0).default(0), priceTo: z.number().min(0).default(0), group: z.string().max(80).default(''), categoryId: id });

export function customerActions(app: App): Actions {
  const me = (c: Ctx) => app.customers.need(c.id, 'Account');
  const order = (c: Ctx, x: string) => { const o = app.orders.need(x, 'Booking'); if (o.customerId !== c.id) throw new AppError('Booking not found', 404); return o; };
  const named = (c: Ctx) => { const u = me(c); if (!u.name) throw new AppError('Add your name in your profile first'); return u; };

  return {
    updateProfile: act(z.object({ name: opt(80), email: z.string().trim().email().or(z.literal('')).optional(), quiet: z.boolean().optional() }), (c, i) => { const u = me(c); if (i.quiet !== undefined) u.quiet = i.quiet; if (i.name) u.name = i.name; if (i.email !== undefined) u.email = i.email || undefined; app.customers.save(u); }),
    setVehicles: act(z.object({ vehicles: z.array(vehicle).max(30) }), (c, i) => { const u = me(c); u.vehicles = i.vehicles; app.customers.save(u); }),
    lookupVehicle: actAsync(z.object({ plate: opt(20), vin: opt(20) }), (_c, i) => lookupVehicle(app, i)),

    createInquiry: act(z.object({ categoryId: id, vehicle, items: z.array(item).max(30), note: opt(500), fulfilment: z.enum(['delivery', 'pickup', 'at_location', 'visit']), pincode, at: point.optional() }), (c, i) => {
      const u = named(c); const cat = app.category(i.categoryId); if (!cat.enabled) throw new AppError('This service is not open right now');
      if (app.inquiries.find({ customerId: u.id }, { limit: 20 }).filter((q) => q.createdAt > inMins(-60)).length >= 10) throw new AppError('Too many requests in one hour. Try again later.', 429);
      const place = app.place(i.pincode); const pt = i.at ?? place;
      const q = app.inquiries.insert({
        id: app.sql.nextId('IN', 20001), customerId: u.id, customerName: u.name, categoryId: i.categoryId, vehicle: i.vehicle, items: i.items, note: i.note, fulfilment: i.fulfilment, pincode: i.pincode, area: place.city, lat: pt.lat, lng: pt.lng, status: 'Sent', createdAt: nowIso(),
        expiresAt: inMins(cat.kind === 'emergency' ? 60 : app.settings.quoteExpiryHours * 60),
      });
      u.pincode = i.pincode; u.city = place.city; app.customers.save(u);
      const near = app.partners.find({ verification: 'Verified' }).filter((p) => p.status === 'Active' && p.online && p.categories.includes(i.categoryId)).map((p) => ({ p, d: km(p, pt) })).filter((x) => x.d <= x.p.serviceRadiusKm).sort((a, b) => a.d - b.d).slice(0, 40);
      for (const { p, d } of near) {
        const l = app.leads.insert({ id: app.sql.nextId('RQ', 3001), inquiryId: q.id, partnerId: p.id, distanceKm: d, status: 'New', createdAt: q.createdAt });
        app.notify(`partner:${p.id}`, { type: 'request', categoryId: q.categoryId, title: cat.kind === 'emergency' ? 'Urgent help needed nearby' : 'New request nearby', body: `${i.items[0]?.name ?? cat.name}, ${i.vehicle.brand} ${i.vehicle.model}, ${d} km`, link: `/requests?open=${l.id}` }, p.phone);
      }
      if (!near.length) app.notifyAdmin({ type: 'request', title: 'No partner nearby', body: `${cat.name} near ${place.city} ${i.pincode}`, link: '/inquiries' });
      return { id: q.id, asked: near.length };
    }),
    cancelInquiry: act(z.object({ id }), (c, i) => {
      const q = app.inquiries.need(i.id, 'Request'); if (q.customerId !== c.id) throw new AppError('Request not found', 404); if (!['Sent', 'Quoted'].includes(q.status)) return;
      q.status = 'Cancelled'; app.inquiries.save(q); for (const l of app.leads.find({ inquiryId: q.id, status: ['New', 'Quoted'] })) { l.status = 'Lost'; app.leads.save(l); }
    }),
    markAbandoned: act(z.object({ id }), (c, i) => { const q = app.inquiries.need(i.id, 'Request'); if (q.customerId !== c.id) throw new AppError('Request not found', 404); if (q.status === 'Quoted') app.markAbandoned(q); }),

    bookQuote: act(z.object({ quoteId: id, address: text(300, 5), slot: opt(60), quantity: z.number().int().min(1).max(20).default(1) }), (c, i) => {
      const u = named(c); const l = app.leads.need(i.quoteId, 'Quote'); const q = app.inquiries.need(l.inquiryId, 'Quote');
      if (q.customerId !== u.id) throw new AppError('Quote not found', 404);
      if (q.status === 'Booked') throw new AppError('You already booked this request');
      if (l.status !== 'Quoted' || !l.quote || q.expiresAt <= nowIso()) throw new AppError('This quote has expired. Send the request again.');
      const p = app.partners.need(l.partnerId); if (p.status !== 'Active') throw new AppError('This business is not taking orders now');
      const quote = l.quote; const emergency = app.category(q.categoryId).kind === 'emergency';
      const names = q.items.length ? q.items : [{ name: app.category(q.categoryId).name, partNumber: undefined }];
      const each = Math.floor(quote.price / names.length);
      const subtotal = quote.price; const gst = Math.round((subtotal * app.settings.defaultGst) / 100);
      const o = app.orders.insert({
        id: app.sql.nextId('AZ', 100001), inquiryId: q.id, leadId: l.id, customerId: u.id, customerName: u.name, customerPhone: u.phone, partnerId: p.id, partnerName: p.name, categoryId: q.categoryId, vehicle: q.vehicle,
        items: names.map((x, n) => ({ name: x.name, qty: 1, price: n ? each : subtotal - each * (names.length - 1), partNumber: n ? x.partNumber : quote.partNumber ?? x.partNumber, partBrand: quote.partBrand, partSource: quote.partSource })),
        subtotal, deliveryFee: quote.deliveryFee, gst, total: subtotal + gst + quote.deliveryFee, status: 'Received', timeline: [], paymentMethod: emergency ? 'cod' : 'upi', paid: false, deliveryOtp: digits(4), otpTries: 0, otpChecked: false,
        address: i.address, area: q.area, pincode: q.pincode, lat: q.lat, lng: q.lng, distanceKm: l.distanceKm, slot: i.slot, proofs: [], createdAt: nowIso(), commission: app.commissionFor(q.categoryId, subtotal),
      });
      q.status = 'Booked'; app.inquiries.save(q); l.status = 'Won'; l.orderId = o.id; app.leads.save(l);
      for (const x of app.leads.find({ inquiryId: q.id, status: ['New', 'Quoted'] })) { x.status = 'Lost'; app.leads.save(x); app.notify(`partner:${x.partnerId}`, { type: 'request', categoryId: q.categoryId, title: 'Customer chose another shop', body: q.items[0]?.name ?? '', link: '/requests' }); }
      u.address = i.address; app.customers.save(u);
      app.chat(`order:${o.id}`, { [c.address]: u.name, [`partner:${p.id}`]: p.name }, { orderId: o.id });
      app.moveOrder(o, 'Received', 'customer');
      return { id: o.id };
    }),
    /** Cash is chosen here; for online the customer goes to the gateway page through startPayment. */
    choosePayment: act(z.object({ orderId: id, method: z.enum(['upi', 'card', 'netbanking', 'cod']) }), (c, i) => {
      const o = order(c, i.orderId); if (!['Received', 'PaymentPending'].includes(o.status)) throw new AppError('This booking is not waiting for payment');
      if (app.category(o.categoryId).kind === 'emergency' && i.method !== 'cod') throw new AppError('Pay the helper after the work');
      o.paymentMethod = i.method; app.orders.save(o);
      if (i.method === 'cod' && o.status === 'PaymentPending') app.moveOrder(o, 'Paid', 'customer', 'Customer pays on delivery');
    }),
    startPayment: actAsync(z.object({ orderId: id }), async (c, i) => { order(c, i.orderId); return { url: await app.startPayment('market', i.orderId, `${app.cfg.publicUrl}/api/paid`) }; }),
    checkPayment: actAsync(z.object({ orderId: id }), async (c, i) => { order(c, i.orderId); return { paid: await app.checkPayment(i.orderId) }; }),
    cancelOrder: act(z.object({ orderId: id, reason: z.string().trim().max(200).default('') }), (c, i) => app.cancelOrder(order(c, i.orderId), 'customer', i.reason || 'Customer changed their mind')),
    rateOrder: act(z.object({ orderId: id, stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default(''), riderStars: z.number().int().min(1).max(5).optional() }), (c, i) => {
      const o = order(c, i.orderId); if (!['Completed', 'Closed'].includes(o.status)) throw new AppError('You can rate after the work is done'); if (o.rating) throw new AppError('You already rated this booking');
      o.rating = i.stars; o.review = i.comment || undefined;
      const p = app.partners.need(o.partnerId); p.ratingSum += i.stars; p.ratingCount++; app.partners.save(p);
      if (i.riderStars && o.riderId) { const r = app.riders.need(o.riderId); r.ratingSum += i.riderStars; r.ratingCount++; app.riders.save(r); const j = app.jobs.get(o.jobId); if (j) { j.rating = i.riderStars; app.jobs.save(j); } }
      if (o.status === 'Completed') app.moveOrder(o, 'Closed', 'customer', `Rated ${i.stars} of 5`); else app.orders.save(o);
    }),
    raiseComplaint: act(z.object({ orderId: id, reason: text(80), details: text(1500), photoId: z.string().max(80).optional() }), (c, i) => {
      const o = order(c, i.orderId); if (i.photoId) app.ownFile(i.photoId, c.address);
      const x = newComplaint(app, c, { source: 'market', tenant: AUTOZO, orderId: o.id, partnerId: o.partnerId, partnerName: o.partnerName, categoryId: o.categoryId }, i);
      app.notify(`partner:${o.partnerId}`, { type: 'complaint', title: 'Customer complaint', body: `Order ${o.id}: ${i.reason}`, link: '/complaints', orderId: o.id }, app.partners.get(o.partnerId)?.phone);
      return { id: x.id };
    }),
    openChat: act(z.object({ orderId: id.optional() }), (c, i) => {
      if (!i.orderId) return { id: app.supportChat(c.address, me(c).name || me(c).phone).id };
      const o = order(c, i.orderId); return { id: app.chat(`order:${o.id}`, { [c.address]: o.customerName, [`partner:${o.partnerId}`]: o.partnerName }, { orderId: o.id }).id };
    }),
    sendMessage: act(z.object({ id, text: text(2000) }), (c, i) => sendChat(app, c, i.id, i.text)),
    markConversationRead: act(z.object({ id }), (c, i) => app.readChat(i.id, c.address)),
    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (c, i) => readAlerts(app, c.address, i.id)),
    deleteAccount: act(z.object({}), (c) => {
      const u = me(c);
      if (app.orders.find({ customerId: u.id }).some((o) => !['Completed', 'Closed', 'Cancelled'].includes(o.status))) throw new AppError('Finish or cancel your running bookings first');
      Object.assign(u, { name: 'Deleted user', phone: `deleted-${u.id}`, email: undefined, address: '', vehicles: [], status: 'Blocked' }); app.customers.save(u);
      for (const s of app.sessions.find({ subject: u.id })) app.sessions.remove(s.id);
    }),
  };
}

/** Real parts and services that verified shops near this point sell, one line per part number (or name). */
export function searchParts(app: App, f: { q?: string; category?: string; lat?: number; lng?: number }) {
  const tidy = (x = '') => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); const q = tidy(f.q); const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const at = f.lat !== undefined && f.lng !== undefined ? { lat: f.lat, lng: f.lng } : undefined;
  const found = new Map<string, { id: string; categoryId: string; name: string; group: string; partNumber?: string; brand?: string; source?: string; priceFrom: number; priceTo: number; durationMins?: number; shops: Set<string>; fits?: string }>();
  for (const p of app.partners.find({ verification: 'Verified' })) {
    if (p.status !== 'Active' || (at && km(p, at) > p.serviceRadiusKm)) continue;
    for (const i of app.items.find({ owner: `partner:${p.id}` })) {
      if (!i.active || i.stock === 0 || (f.category && i.category !== f.category)) continue;
      const hay = `${i.name} ${i.brand ?? ''} ${i.partNumber ?? ''}`.toLowerCase();
      if (q && !(tidy(i.partNumber).includes(q) || words.every((w) => hay.includes(w)))) continue;
      const key = `${i.category}:${tidy(i.partNumber) || tidy(i.name)}`; const x = found.get(key);
      if (x) { x.priceFrom = Math.min(x.priceFrom, i.price); x.priceTo = Math.max(x.priceTo, i.price); x.shops.add(p.id); }
      else found.set(key, { id: i.id, categoryId: i.category, name: i.name, group: i.kind === 'product' ? 'In shops near you' : 'Offered near you', partNumber: i.partNumber, brand: i.brand, source: i.source, priceFrom: i.price, priceTo: i.price, durationMins: i.durationMins, shops: new Set([p.id]), fits: i.fitsText });
    }
  }
  return [...found.values()].sort((a, b) => b.shops.size - a.shops.size || a.priceFrom - b.priceFrom).slice(0, 60).map((x) => ({ ...x, shops: x.shops.size }));
}

function newComplaint(app: App, c: Ctx, o: Pick<T.Complaint, 'source' | 'tenant' | 'orderId' | 'partnerId' | 'partnerName' | 'categoryId'>, i: { reason: string; details: string; photoId?: string }) {
  if (app.complaints.find({ customerId: c.id }).some((x) => x.orderId === o.orderId && x.status !== 'Resolved')) throw new AppError('You already have an open complaint on this order');
  const at = nowIso();
  const x = app.complaints.insert({ ...o, id: app.sql.nextId('CMP', 10001), customerId: c.id, customerName: c.name, reason: i.reason, details: i.details, photoId: i.photoId, status: 'Open', createdAt: at, updates: [{ status: 'Open', at, note: 'Complaint received', by: 'system' }] });
  app.notify(c.address, { type: 'complaint', categoryId: o.categoryId, title: 'Complaint received', body: `${x.id} for order ${o.orderId}`, orderId: o.orderId, status: 'Reminder' });
  if (o.tenant === AUTOZO) app.notifyAdmin({ type: 'complaint', title: 'New complaint', body: `${o.partnerName}: ${i.reason}`, orderId: o.orderId, link: '/complaints' });
  return x;
}

/* ------------------------------ customer of one white label store ------------------------------ */

export function shopState(app: App, c: Ctx) {
  const s = app.stores.need(c.storeId, 'Store'); const me = app.customers.need(c.id, 'Account');
  return {
    store: publicStore(app, s), catalog: storeItems(app, s.id), customer: showCustomer(me), orders: app.storeOrders.find({ customerId: me.id }, { limit: 200 }).map((o) => showStoreOrder(app, o, true)),
    complaints: app.complaints.find({ customerId: me.id }).map((x) => showComplaint(app, x)), conversations: showChats(app, c.address), alerts: showAlerts(app, c.address),
  };
}

export function shopActions(app: App): Actions {
  const order = (c: Ctx, x: string) => { const o = app.storeOrders.need(x, 'Order'); if (o.customerId !== c.id || o.storeId !== c.storeId) throw new AppError('Order not found', 404); return o; };
  const store = (c: Ctx) => app.stores.need(c.storeId, 'Store');
  /** Back to the address the shopper came from, because the login lives there. Only our own addresses and the store's own domain count. */
  const page = (c: Ctx, o: string, origin = '') => {
    const s = store(c); const base = app.cfg.baseDomain; let host = '';
    try { const u = new URL(origin); if (u.protocol === 'https:' && !u.port) host = u.hostname; } catch { /* use the usual address */ }
    const own = s.domainStatus === 'Live' ? s.domain : undefined;
    if (!host || !(host === base || host === `www.${base}` || host === `${s.slug}.${base}` || host === own)) host = own ?? `${s.slug}.${base}`;
    return `https://${host}/#/s/${s.slug}/orders/${o}`;
  };
  return {
    updateProfile: act(z.object({ name: text(80) }), (c, i) => { const u = app.customers.need(c.id); u.name = i.name; app.customers.save(u); }),
    placeOrder: act(placeInput, (c, i) => { const u = app.customers.need(c.id); if (!u.name) throw new AppError('Enter your name'); return { id: placeStoreOrder(app, store(c), u, i).id }; }),
    startPayment: actAsync(z.object({ orderId: id, origin: z.string().max(200).optional() }), async (c, i) => { order(c, i.orderId); return { url: await app.startPayment('store', i.orderId, page(c, i.orderId, i.origin)) }; }),
    checkPayment: actAsync(z.object({ orderId: id }), async (c, i) => { order(c, i.orderId); return { paid: await app.checkPayment(i.orderId) }; }),
    uploadDoc: act(z.object({ orderId: id, name: text(120), fileId: id }), (c, i) => {
      const o = order(c, i.orderId); const d = o.docs.find((x) => x.name === i.name); if (!d || d.status === 'Verified' || o.cancelled) throw new AppError('Document not found', 404);
      const f = app.ownFile(i.fileId, c.address); Object.assign(d, { file: f.name, fileId: f.id, status: 'Uploaded' }); app.storeOrders.save(o);
      app.notify(`store:${o.storeId}`, { type: 'order', title: 'Document uploaded', body: `Order #${o.id}: ${i.name}`, link: `/orders?open=${o.id}`, orderId: o.id });
    }),
    cancelOrder: act(z.object({ orderId: id, reason: z.string().trim().max(200).default('') }), (c, i) => app.cancelStoreOrder(order(c, i.orderId), i.reason || 'Customer cancelled', 'customer')),
    rateOrder: act(z.object({ orderId: id, stars: z.number().int().min(1).max(5) }), (c, i) => { const o = order(c, i.orderId); if (o.cancelled || o.step < app.STEPS[o.flow].length - 1) throw new AppError('You can rate after the order is done'); o.rating = i.stars; app.storeOrders.save(o); }),
    raiseComplaint: act(z.object({ orderId: id, reason: text(80), details: text(1500), photoId: z.string().max(80).optional() }), (c, i) => {
      const o = order(c, i.orderId); const s = store(c); if (i.photoId) app.ownFile(i.photoId, c.address);
      newComplaint(app, c, { source: 'store', tenant: s.id, orderId: o.id, partnerId: s.id, partnerName: s.name, categoryId: s.categories[0] }, i);
      app.notifyStore(s, { type: 'complaint', title: 'Customer complaint', body: `Order #${o.id}: ${i.reason}`, link: `/orders?open=${o.id}`, orderId: o.id });
    }),
    openChat: act(z.object({ orderId: id }), (c, i) => ({ id: storeChat(app, order(c, i.orderId)).id })),
    sendMessage: act(z.object({ id, text: text(2000) }), (c, i) => sendChat(app, c, i.id, i.text)),
    markConversationRead: act(z.object({ id }), (c, i) => app.readChat(i.id, c.address)),
    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (c, i) => readAlerts(app, c.address, i.id)),
  };
}
