import { z } from 'zod';
import { act, Actions, bankInput, gstin, id, money, opt, pan, phone, pincode, point, text } from './actions';
import { App, AUTOZO, Ctx, isPast } from './app';
import { importCatalog, importInput } from './catalog-import';
import { emptyBank, newBank, PARTNER_DOCS, putDoc, rating, readAlerts, sendChat, showAlerts, showBank, showChats, showDocs } from './common';
import { AppError, nowIso } from './db';
import type * as T from './types';

const GOODS = ['spare_parts', 'tyres', 'battery', 'accessories'];
/** Photos or papers the partner must upload before a job of this category can finish. */
const PROOFS: Record<string, [string, string][]> = {
  washing: [['before', 'before photo or video'], ['after', 'after photo or video']],
  garage: [['jobcard', 'job card'], ['bill', 'final bill']],
  rto: [['document', 'signed forms'], ['receipt', 'RTO receipt']],
  insurance: [['policy', 'policy PDF']],
  warranty: [['certificate', 'warranty certificate']],
};

export const kindOfOrder = (app: App, o: T.Order): 'product' | 'service' | 'towing' | 'document' => {
  const k = app.category(o.categoryId).kind;
  if (k === 'emergency') return 'towing';
  if (o.categoryId === 'battery') return o.items.some((i) => i.partNumber) ? 'product' : 'service';
  return k;
};
export const needsOtp = (app: App, o: T.Order) => kindOfOrder(app, o) !== 'document';

export function orderBlockers(app: App, o: T.Order): string[] {
  if (o.status !== 'OutForDelivery') return [];
  const out = (PROOFS[o.categoryId] ?? []).filter(([k]) => !o.proofs.some((p) => p.kind === k)).map(([, l]) => `Upload ${l}`);
  if (o.categoryId === 'battery' && kindOfOrder(app, o) === 'product' && !o.oldBatteryPicked) out.push('Note the old battery pickup');
  if (needsOtp(app, o) && !o.otpChecked) out.push("Enter the customer's delivery OTP");
  return out;
}

export function showPartner(app: App, p: T.Partner) {
  const { ratingSum: _a, lat: _b, lng: _c, ...rest } = p;
  return { ...rest, rating: rating(p), bank: showBank(p.bank), documents: showDocs(app, p.documents) };
}

/** Partner's copy of an order: the OTP stays out, and the phone number shows only after payment. */
function showOrder(app: App, o: T.Order) {
  const { otpTries: _t, customerId: _c, lat: _a, lng: _b, inquiryId: _i, ...rest } = o;
  const job = app.jobs.get(o.jobId);
  const rider = app.riders.get(job?.riderId);
  const open = isPast(o, 'Paid') || (app.category(o.categoryId).kind === 'emergency' && isPast(o, 'Accepted'));
  return {
    ...rest, deliveryOtp: '', customerPhone: open ? `+91 ${o.customerPhone}` : '', leadId: o.leadId,
    rider: rider && { name: rider.name, phone: rider.phone, vehicle: `${rider.vehicle.model}, ${rider.vehicle.plate}` },
    job: job && { id: job.id, status: job.status, fee: job.fee }, proofs: o.proofs.map((p) => ({ kind: p.kind, name: p.name, at: p.at, url: app.fileUrl(p.fileId) })),
  };
}

export function partnerState(app: App, c: Ctx) {
  const p = app.partners.need(c.id, 'Business');
  const leads = app.leads.find({ partnerId: p.id }, { limit: 300 }).map((l) => {
    const q = app.inquiries.need(l.inquiryId);
    return {
      id: l.id, customerName: q.customerName, categoryId: q.categoryId, vehicle: q.vehicle, items: q.items.map((i) => i.name), note: q.note, pincode: q.pincode, area: q.area, distanceKm: l.distanceKm,
      createdAt: l.createdAt, expiresAt: q.expiresAt, urgent: app.category(q.categoryId).kind === 'emergency', status: l.status, quote: l.quote, declineReason: l.declineReason, orderId: l.orderId,
      otherQuotes: app.leads.find({ inquiryId: q.id }).filter((x) => x.id !== l.id && x.quote).length, abandoned: !!q.abandonedAt,
    };
  });
  return {
    partner: showPartner(app, p), leads, orders: app.orders.find({ partnerId: p.id }, { limit: 1000 }).map((o) => showOrder(app, o)),
    catalog: app.items.find({ owner: `partner:${p.id}` }).map(partnerItem),
    complaints: app.complaints.find({ partnerId: p.id }).map(({ customerId: _c, photoId, ...x }) => ({ ...x, hasPhoto: !!photoId, photoUrl: app.fileUrl(photoId), updates: x.updates.map(({ fileId, ...u }) => ({ ...u, url: app.fileUrl(fileId) })) })),
    alerts: showAlerts(app, c.address), conversations: showChats(app, c.address),
    settlements: app.settlements.find({ payeeId: p.id }).map(({ payer: _p, payee: _q, settledBy: _r, ...s }) => s),
    categories: app.categories.find({ enabled: true }, { order: 'asc' }),
  };
}

const partnerItem = (i: T.Item) => ({ id: i.id, kind: i.kind === 'product' ? 'product' : 'service', categoryId: i.category, name: i.name, partNumber: i.partNumber, brand: i.brand, source: i.source, fits: i.fitsText ?? '', price: i.price, stockQty: i.stock, durationMins: i.durationMins, warrantyMonths: i.warrantyMonths ?? 0, active: i.active });

const docsInput = z.record(z.string().max(80)).default({});
export const partnerRegister = z.object({
  type: text(60), categories: z.array(id).min(1).max(12), specialist: z.string().trim().max(120).default(''), name: text(100, 3), owner: text(80, 3),
  gstin: z.string().default(''), pan, address: text(200, 6), city: z.string().trim().max(60).default(''), pincode, serviceRadiusKm: z.number(), documents: docsInput, bank: bankInput, at: point.optional(),
});

export function registerPartner(app: App, address: string, mobile: string, f: z.output<typeof partnerRegister>, by?: Ctx): T.Partner {
  if (app.partners.one({ phone: mobile })) throw new AppError('This mobile number already has a business account');
  const cats = f.categories.filter((x) => app.category(x).enabled);
  if (!cats.length) throw new AppError('Pick at least one category');
  const docs = PARTNER_DOCS(cats.some((x) => GOODS.includes(x)));
  for (const [k, fileId] of Object.entries(f.documents)) if (fileId) putDoc(app, docs, k, fileId, address);
  const gst = f.gstin ? gstin.parse(f.gstin) : undefined;
  if (!gst && docs.find((d) => d.id === 'gst')!.required) throw new AppError('GSTIN is needed for selling parts');
  const place = app.place(f.pincode);
  const p = app.partners.insert({
    id: app.sql.nextId('BP'), name: f.name, owner: f.owner, phone: mobile, type: f.type, categories: cats, pendingCategories: [], specialist: f.specialist || undefined, address: f.address, city: f.city || place.city, pincode: f.pincode,
    lat: f.at?.lat ?? place.lat, lng: f.at?.lng ?? place.lng, serviceRadiusKm: app.radius(f.serviceRadiusKm), verification: 'Pending', status: 'Active', online: false, gstin: gst, pan: f.pan, documents: docs,
    photoProofRequired: cats.includes('washing'), bank: newBank(app, f.bank), joinedAt: nowIso(), ratingSum: 0, ratingCount: 0,
  });
  app.notify(`partner:${p.id}`, { type: 'admin', title: 'Registration received', body: 'We are checking your documents. New requests start once you are verified.' });
  app.supportChat(`partner:${p.id}`, p.name);
  if (!by) app.notifyAdmin({ type: 'approval', title: 'New business to verify', body: `${p.name}, ${p.city}`, link: '/partners' });
  return p;
}

/** Admin adds a business by phone; its owner then logs in and uploads the papers. */
export const partnerByAdmin = z.object({ name: text(100, 3), owner: text(80, 3), phone, type: text(60), categories: z.array(id).min(1), city: text(60), pincode, serviceRadiusKm: z.number(), specialist: opt(120), gstin: opt(15) });
export function addPartnerByAdmin(app: App, f: z.output<typeof partnerByAdmin>) {
  if (app.partners.one({ phone: f.phone })) throw new AppError('This mobile number already has a business account');
  const place = app.place(f.pincode);
  return app.partners.insert({
    id: app.sql.nextId('BP'), name: f.name, owner: f.owner, phone: f.phone, type: f.type, categories: f.categories, pendingCategories: [], specialist: f.specialist || undefined, address: '', city: f.city, pincode: f.pincode, lat: place.lat, lng: place.lng,
    serviceRadiusKm: app.radius(f.serviceRadiusKm), verification: 'Pending', status: 'Active', online: false, gstin: f.gstin ? gstin.parse(f.gstin) : undefined, documents: PARTNER_DOCS(f.categories.some((x) => GOODS.includes(x))),
    photoProofRequired: f.categories.includes('washing'), bank: emptyBank(f.owner), joinedAt: nowIso(), ratingSum: 0, ratingCount: 0,
  });
}

const quote = z.object({
  price: money.refine((n) => n > 0, 'Enter your price'), deliveryFee: money.default(0), etaMins: z.number().int().min(1).max(100_000), partSource: opt(20), partNumber: opt(60), partBrand: opt(60),
  stock: z.enum(['in_stock', 'limited', 'out_of_stock']).optional(), stockQty: z.number().int().min(0).optional(), warrantyMonths: z.number().int().min(0).max(120).default(0), note: opt(300),
});

export function partnerActions(app: App): Actions {
  const me = (c: Ctx) => app.partners.need(c.id, 'Business');
  const verified = (c: Ctx) => { const p = me(c); if (p.verification !== 'Verified' || p.status !== 'Active') throw new AppError('Your business is not approved yet', 403); return p; };
  const lead = (c: Ctx, x: string) => { const l = app.leads.need(x, 'Request'); if (l.partnerId !== c.id) throw new AppError('Request not found', 404); return l; };
  const order = (c: Ctx, x: string) => { const o = app.orders.need(x, 'Order'); if (o.partnerId !== c.id) throw new AppError('Order not found', 404); return o; };
  const item = (c: Ctx, x: string) => { const i = app.items.need(x, 'Item'); if (i.owner !== c.address) throw new AppError('Item not found', 404); return i; };

  return {
    setOnline: act(z.object({ online: z.boolean() }), (c, i) => { const p = i.online ? verified(c) : me(c); p.online = i.online; app.partners.save(p); }),
    updateProfile: act(z.object({ serviceRadiusKm: z.number().optional(), specialist: opt(120), address: opt(200), at: point.optional() }), (c, i) => {
      const p = me(c);
      if (i.serviceRadiusKm !== undefined) p.serviceRadiusKm = app.radius(i.serviceRadiusKm);
      if (i.specialist !== undefined) p.specialist = i.specialist || undefined;
      if (i.address) p.address = i.address;
      if (i.at) { p.lat = i.at.lat; p.lng = i.at.lng; }
      app.partners.save(p);
    }),
    requestCategory: act(z.object({ id }), (c, i) => {
      const p = me(c);
      if (!app.category(i.id).enabled) throw new AppError('This category is not open');
      if (!p.categories.includes(i.id) && !p.pendingCategories.includes(i.id)) {
        p.pendingCategories.push(i.id); app.partners.save(p);
        app.notifyAdmin({ type: 'approval', title: 'Category to approve', body: `${p.name}: ${app.category(i.id).name}`, link: '/partners' });
      }
    }),
    removeCategory: act(z.object({ id }), (c, i) => { const p = me(c); if (p.categories.length < 2) throw new AppError('Keep at least one category'); p.categories = p.categories.filter((x) => x !== i.id); app.partners.save(p); }),
    uploadDocument: act(z.object({ docId: id, fileId: id }), (c, i) => {
      const p = me(c); putDoc(app, p.documents, i.docId, i.fileId, c.address);
      if (p.verification === 'Rejected') p.verification = 'Pending';
      app.partners.save(p);
      app.notifyAdmin({ type: 'approval', title: 'Document to check', body: `${p.name}: ${p.documents.find((d) => d.id === i.docId)!.name}`, link: '/partners' });
    }),
    updateBank: act(bankInput, (c, i) => {
      const p = me(c); p.bank = newBank(app, i); app.partners.save(p);
      app.notify(c.address, { type: 'payout', title: 'Bank account updated', body: `Payouts go to ${i.bank} ••${i.account.slice(-4)} after we check it.`, link: '/earnings' }, p.phone);
      app.notifyAdmin({ type: 'approval', title: 'Bank account to check', body: p.name, link: '/partners' });
    }),
    setBankAutoUpdate: act(z.object({ on: z.boolean() }), (c, i) => { const p = me(c); p.bank.autoUpdate = i.on; app.partners.save(p); }),

    sendQuote: act(z.object({ leadId: id, quote }), (c, i) => {
      const p = verified(c); const l = lead(c, i.leadId); const q = app.inquiries.need(l.inquiryId);
      if (!['New', 'Quoted'].includes(l.status) || q.expiresAt <= nowIso()) throw new AppError('This request is closed');
      if (i.quote.stock === 'out_of_stock') throw new AppError('This part is out of stock');
      l.status = 'Quoted'; l.quote = { ...i.quote, id: l.id, sentAt: nowIso() }; app.leads.save(l);
      if (q.status === 'Sent') q.status = 'Quoted';
      app.inquiries.save(q);
      app.notify(`customer:${q.customerId}`, { type: 'quote', categoryId: q.categoryId, title: 'New quote', body: `${p.name}: ₹${i.quote.price + i.quote.deliveryFee} + GST for ${q.items[0]?.name ?? 'your request'}`, inquiryId: q.id, status: 'Quote' }, app.customerPhone(q.customerId));
    }),
    declineLead: act(z.object({ leadId: id, reason: text(200) }), (c, i) => { const l = lead(c, i.leadId); if (l.status !== 'New') throw new AppError('This request is closed'); l.status = 'Declined'; l.declineReason = i.reason; app.leads.save(l); }),

    advanceOrder: act(z.object({ orderId: id, selfDelivery: z.boolean().optional(), note: opt(200) }), (c, i) => {
      verified(c);
      const o = order(c, i.orderId); const kind = kindOfOrder(app, o);
      if (o.status === 'Received') {
        app.takeStock(o);
        app.moveOrder(o, 'Accepted', 'partner', i.note);
        if (kind !== 'towing') {
          if (o.paymentMethod === 'cod') app.moveOrder(o, 'Paid', 'system', 'Customer pays on delivery');
          else app.moveOrder(o, 'PaymentPending', 'system', 'Customer asked to pay');
        }
        return;
      }
      if (o.status === 'PaymentPending') throw new AppError('Waiting for the customer to pay');
      if (o.status === 'Accepted' || o.status === 'Paid') return app.moveOrder(o, 'Processing', 'partner', i.note);
      if (o.status === 'Processing') {
        if (kind !== 'product') return app.moveOrder(o, 'OutForDelivery', 'partner', i.note);
        if (i.selfDelivery) { app.cancelJob(o.jobId, 'The shop delivers it itself'); o.jobId = undefined; o.riderId = undefined; o.selfDelivery = true; return app.moveOrder(o, 'OutForDelivery', 'partner', 'Delivering ourselves'); }
        const old = app.jobs.get(o.jobId);
        if (old && !['Returned', 'Cancelled'].includes(old.status)) throw new AppError(old.status === 'Offered' ? 'We are finding a rider' : 'The rider is on the way to you');
        const p = me(c);
        const job = app.createJob({
          source: 'market', orderId: o.id, tenant: AUTOZO, ownerId: p.id, categoryId: o.categoryId, items: o.items.map((x) => ({ name: x.name, qty: x.qty, partNumber: x.partNumber })), forVehicle: `${o.vehicle.brand} ${o.vehicle.model} ${o.vehicle.year}`,
          pickup: { name: p.name, phone: p.phone, address: p.address, area: p.city, pincode: p.pincode, lat: p.lat, lng: p.lng }, drop: { name: o.customerName, phone: o.customerPhone, address: o.address, area: o.area, pincode: o.pincode, lat: o.lat, lng: o.lng },
          tripKm: o.distanceKm, paymentMethod: o.paymentMethod, codAmount: o.paymentMethod === 'cod' ? o.total : 0, oldBatteryPickup: o.categoryId === 'battery',
        });
        o.jobId = job.id; o.timeline.push({ status: 'Processing', at: nowIso(), by: 'partner', note: 'Packed. Finding a rider' }); app.orders.save(o);
        return;
      }
      if (o.status === 'OutForDelivery') {
        if (o.jobId && !o.selfDelivery) throw new AppError('The rider completes this delivery with the OTP');
        const b = orderBlockers(app, o); if (b.length) throw new AppError(b[0]);
        return app.completeOrder(o, 'partner', i.note);
      }
      throw new AppError('This order has no next step');
    }),
    cancelOrder: act(z.object({ orderId: id, reason: text(200) }), (c, i) => { const o = order(c, i.orderId); if (isPast(o, 'Paid')) throw new AppError('After payment, ask support to cancel'); app.cancelOrder(o, 'partner', i.reason); }),
    /** Kept outside a throw so a wrong try is counted. */
    checkDeliveryOtp: act(z.object({ orderId: id, code: z.string().max(10) }), (c, i) => { const o = order(c, i.orderId); if (o.status !== 'OutForDelivery' || (o.jobId && !o.selfDelivery)) throw new AppError('The OTP is checked at hand-over'); return app.checkOtp('market', o.id, i.code); }),
    addProof: act(z.object({ orderId: id, kind: text(20), fileId: id }), (c, i) => {
      const o = order(c, i.orderId); if (!isPast(o, 'Accepted') || ['Completed', 'Closed', 'Cancelled'].includes(o.status)) throw new AppError('Files can be added while the job is running');
      const f = app.ownFile(i.fileId, c.address);
      o.proofs = [...o.proofs.filter((p) => p.kind !== i.kind), { kind: i.kind, name: f.name, fileId: f.id, at: nowIso(), type: f.mime.startsWith('video') ? 'video' : 'photo' }]; app.orders.save(o);
    }),
    setOldBatteryPicked: act(z.object({ orderId: id, v: z.boolean() }), (c, i) => { const o = order(c, i.orderId); o.oldBatteryPicked = i.v; app.orders.save(o); }),

    saveCatalogItem: act(z.object({ id: z.string().max(80), kind: z.enum(['product', 'service']), categoryId: id, name: text(120), partNumber: opt(60), brand: opt(60), source: opt(20), fits: z.string().max(300).default(''), price: money, stockQty: z.number().int().min(0).optional(), durationMins: z.number().int().min(0).optional(), warrantyMonths: z.number().int().min(0).default(0), active: z.boolean() }), (c, i) => {
      if (!me(c).categories.includes(i.categoryId)) throw new AppError('Add this category to your business first');
      const data = { owner: c.address, category: i.categoryId, kind: i.kind, name: i.name, description: '', price: i.price, partNumber: i.partNumber, brand: i.brand, source: i.source, stock: i.kind === 'product' ? i.stockQty ?? 0 : undefined, fitsText: i.fits, durationMins: i.durationMins, warrantyMonths: i.warrantyMonths, active: i.active };
      if (i.id) app.items.save({ ...item(c, i.id), ...data }); else app.items.insert({ id: app.sql.nextId('CT'), ...data });
    }),
    importCatalog: act(importInput, (c, i) => importCatalog(app, c, me(c), i)),
    setStock: act(z.object({ id, qty: z.number().int() }), (c, i) => { const x = item(c, i.id); x.stock = Math.max(0, i.qty); app.items.save(x); }),
    toggleCatalogItem: act(z.object({ id }), (c, i) => { const x = item(c, i.id); x.active = !x.active; app.items.save(x); }),

    replyComplaint: act(z.object({ id, note: text(1000), fileId: z.string().max(80).optional() }), (c, i) => {
      const x = app.complaints.need(i.id, 'Complaint'); if (x.partnerId !== c.id) throw new AppError('Complaint not found', 404);
      if (i.fileId) app.ownFile(i.fileId, c.address);
      if (x.status === 'Open') x.status = 'InReview';
      x.updates.push({ status: x.status, at: nowIso(), note: i.note, by: 'partner', fileId: i.fileId }); app.complaints.save(x);
      app.notify(`customer:${x.customerId}`, { type: 'complaint', categoryId: x.categoryId, title: 'Reply on your complaint', body: `${x.partnerName}: ${i.note.slice(0, 100)}`, orderId: x.orderId, status: 'Reminder' });
    }),
    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (c, i) => readAlerts(app, c.address, i.id)),
    openChat: act(z.object({ orderId: id }), (c, i) => {
      const o = order(c, i.orderId); if (!isPast(o, 'Accepted')) throw new AppError('Accept the order first');
      return { id: app.chat(`order:${o.id}`, { [`customer:${o.customerId}`]: o.customerName, [c.address]: o.partnerName }, { orderId: o.id }).id };
    }),
    sendMessage: act(z.object({ id, text: text(2000) }), (c, i) => sendChat(app, c, i.id, i.text)),
    markConversationRead: act(z.object({ id }), (c, i) => app.readChat(i.id, c.address)),
  };
}
