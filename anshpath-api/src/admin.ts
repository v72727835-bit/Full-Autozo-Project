import { z } from 'zod';
import { act, actAsync, Actions, id, money, opt, phone, text } from './actions';
import { ADMIN, App, AUTOZO, Ctx } from './app';
import { readAlerts, showAlerts, showBank, showDocs } from './common';
import { AppError, inMins, nowIso } from './db';
import { checkKeys, GATEWAYS } from './gateways';
import { sendAlertSms, sendWhatsapp } from './messages';
import { addPartnerByAdmin, partnerByAdmin, showPartner } from './partner';
import { acceptJob, isActiveJob, showRider } from './rider';
import { hashPassword } from './secure';
import { checklist, createStore, publicStore, storeApply } from './store';
import type * as T from './types';

/* What each admin role may open. "view" shows the section, "edit" also allows its buttons. */
export const SECTIONS = ['people', 'orders', 'support', 'money', 'stores', 'master', 'settings', 'staff'] as const;
export const ROLES: Record<string, { name: string; perms: Ctx['perms'] }> = {
  owner: { name: 'Owner', perms: Object.fromEntries(SECTIONS.map((s) => [s, 'edit'])) as Ctx['perms'] },
  operations: { name: 'Operations', perms: { people: 'edit', orders: 'edit', support: 'edit', stores: 'edit', master: 'edit' } },
  support: { name: 'Support', perms: { people: 'view', orders: 'view', support: 'edit' } },
  finance: { name: 'Finance', perms: { people: 'view', orders: 'view', money: 'edit', stores: 'view' } },
  viewer: { name: 'View only', perms: { people: 'view', orders: 'view', support: 'view', money: 'view', stores: 'view', master: 'view' } },
};

const tally = <X>(list: X[], key: (x: X) => string | undefined, add: (x: X) => number = () => 1) => { const m = new Map<string, number>(); for (const x of list) { const k = key(x); if (k) m.set(k, (m.get(k) ?? 0) + add(x)); } return m; };

export function adminState(app: App, c: Ctx) {
  const see = (s: string) => !!c.perms[s];
  const orders = app.orders.find(); const live = orders.filter((o) => o.status !== 'Cancelled');
  const byCustomer = tally(live, (o) => o.customerId); const spent = tally(live.filter((o) => o.paid), (o) => o.customerId, (o) => o.total); const byPartner = tally(live, (o) => o.partnerId);
  const jobs = app.jobs.find(); const delivered = tally(jobs.filter((j) => j.status === 'Delivered'), (j) => j.riderId); const busy = new Set(jobs.filter(isActiveJob).map((j) => j.riderId));
  const settlements = app.settlements.find({ payer: AUTOZO }); const due = tally(settlements.filter((s) => s.status === 'Pending'), (s) => s.payeeId, (s) => s.amount); const paid = tally(settlements.filter((s) => s.status === 'Settled'), (s) => s.payeeId, (s) => s.amount);
  const storeOrders = app.storeOrders.find().filter((o) => !o.cancelled); const storeCount = tally(storeOrders, (o) => o.storeId); const storeSales = tally(storeOrders, (o) => o.storeId, (o) => o.total);
  const grants = app.access.find({ adminId: c.id }).filter((g) => g.until > nowIso());
  const i = app.integrations;

  return {
    me: { id: c.id, name: c.name, role: c.storeRole ?? '', perms: c.perms }, roles: Object.entries(ROLES).map(([rid, r]) => ({ id: rid, ...r })),
    categories: app.categories.find({}, { order: 'asc' }), vehicleMaster: app.models.find(),
    customers: see('people') ? app.customers.find({ tenant: AUTOZO }).map((x) => ({ id: x.id, name: x.name || 'No name yet', phone: x.phone, city: x.city, pincode: x.pincode, vehicles: x.vehicles, orders: byCustomer.get(x.id) ?? 0, spent: spent.get(x.id) ?? 0, joinedAt: x.joinedAt, status: x.status })) : [],
    partners: see('people') || see('money') ? app.partners.find().map((p) => ({ ...showPartner(app, p), orders: byPartner.get(p.id) ?? 0 })) : [],
    riders: see('people') || see('money') ? app.riders.find({ tenant: AUTOZO }).map((r) => ({ ...showRider(app, r), account: r.status, vehicle: `${r.vehicle.type} · ${r.vehicle.model} · ${r.vehicle.plate}`, status: busy.has(r.id) ? 'OnDelivery' : r.online ? 'Online' : 'Offline', deliveries: delivered.get(r.id) ?? 0, earningsDue: due.get(r.id) ?? 0, earningsPaid: paid.get(r.id) ?? 0 })) : [],
    orders: see('orders') ? orders.slice(0, 1000).map(({ otpTries, lat: _a, lng: _b, ...o }) => ({ ...o, deliveryOtp: '', otpLocked: otpTries >= 5, job: jobView(app, o.jobId), proofs: o.proofs.map(({ fileId, ...p }) => ({ ...p, url: app.fileUrl(fileId) })) })) : [],
    payments: see('money') ? app.payments.find({}, { limit: 1000 }).filter((p) => p.tenant === AUTOZO || p.account === AUTOZO).map(({ url: _u, linkId: _l, ...p }) => p) : [],
    settlements: see('money') ? settlements : [], refunds: see('money') ? app.refunds.find().filter((r) => r.tenant === AUTOZO || app.payments.one({ orderId: r.orderId, account: AUTOZO })) : [], dues: see('money') ? app.dues.find() : [],
    inquiries: see('orders') ? app.inquiries.find({}, { limit: 500 }).map((q) => ({ ...q, items: q.items.map((x) => x.name), quotes: app.leads.find({ inquiryId: q.id }).filter((l) => l.quote).map((l) => ({ ...l.quote!, id: l.id, partnerId: l.partnerId, partnerName: app.partners.get(l.partnerId)?.name ?? '', selected: l.status === 'Won' })), asked: app.leads.count({ inquiryId: q.id }) })) : [],
    complaints: see('support') ? app.complaints.find({ tenant: AUTOZO }).map(({ photoId, ...x }) => ({ ...x, hasPhoto: !!photoId, photoUrl: app.fileUrl(photoId), updates: x.updates.map(({ fileId, ...u }) => ({ ...u, url: app.fileUrl(fileId) })) })) : [],
    sent: see('support') ? app.sent.find({}, { limit: 200 }) : [], inbox: see('support') ? inbox(app) : [], alerts: showAlerts(app, ADMIN),
    whiteLabels: see('stores') ? app.stores.find().map((s) => storeForAdmin(app, s, c, storeCount.get(s.id) ?? 0, storeSales.get(s.id) ?? 0)) : [],
    storeData: Object.fromEntries(grants.map((g) => [g.storeId, privateData(app, g)])), plans: app.plans.find({}, { order: 'asc' }), settings: app.settings,
    integrations: see('settings') ? { ...i, gatewaySealed: undefined, smsSealed: undefined, waSealed: undefined, vehicleSealed: undefined, gatewayReady: !!i.gatewaySealed, smsReady: !!i.smsSealed, whatsappReady: !!i.waSealed, vehicleReady: !!i.vehicleSealed } : { gatewayReady: !!i.gatewaySealed, smsReady: !!i.smsSealed, whatsappReady: !!i.waSealed, vehicleReady: !!i.vehicleSealed, testNumbers: [] },
    admins: see('staff') ? app.admins.find({}, { order: 'asc' }).map(({ pass: _p, ...a }) => a) : [], audit: see('staff') ? app.audit.find({}, { limit: 500 }) : [],
    system: { startedAt: app.stats.startedAt, requests: app.stats.requests, errors: app.stats.errors, averageMs: app.stats.requests ? Math.round(app.stats.totalMs / app.stats.requests) : 0, slowestMs: Math.round(app.stats.slowMs) },
  };
}

function jobView(app: App, jobId?: string) {
  const j = app.jobs.get(jobId); if (!j) return undefined; const r = app.riders.get(j.riderId);
  return { id: j.id, status: j.status, fee: j.fee, rider: r && { id: r.id, name: r.name, phone: r.phone }, nearby: j.status === 'Offered' ? app.ridersFor(j).map((x) => x.id) : [] };
}

/** Papers and bank last-4 are open to whoever approves stores. Orders and customers need openStoreData. */
function storeForAdmin(app: App, s: T.Store, c: Ctx, orders: number, sales: number) {
  const review = c.perms.stores === 'edit';
  return {
    ...publicStore(app, s), owner: s.owner, phone: s.ownerPhone, ownerPhone: s.ownerPhone, domain: s.domain, domainStatus: s.domainStatus, bank: showBank(s.bank), pan: review ? s.pan : undefined, documents: review ? showDocs(app, s.documents) : [], checklist: checklist(app, s), reviewNote: s.reviewNote,
    subscription: s.subscription, commissionPercent: s.commissionPercent, sharedAllowed: s.sharedAllowed, branches: s.branches, orders, sales, createdAt: s.createdAt,
  };
}

function privateData(app: App, g: T.Access) {
  return {
    until: g.until, reason: g.reason, customers: app.customers.find({ tenant: g.storeId }).map((x) => ({ id: x.id, name: x.name, phone: x.phone, city: x.city })), complaints: app.complaints.find({ tenant: g.storeId }).map((x) => ({ id: x.id, orderId: x.orderId, reason: x.reason, details: x.details, status: x.status, createdAt: x.createdAt })),
    orders: app.storeOrders.find({ storeId: g.storeId }, { limit: 500 }).map((o) => ({ id: o.id, createdAt: o.createdAt, customer: o.customer.name, phone: o.customer.phone, status: o.cancelled ? 'Cancelled' : app.STEPS[o.flow][o.step], items: o.lines.map((l) => l.name).join(', '), total: o.total, payment: o.payment, paid: o.paid })),
    payments: app.payments.find({ tenant: g.storeId }, { limit: 500 }).map((p) => ({ id: p.id, orderId: p.orderId, amount: p.amount, gateway: p.gateway, status: p.status, at: p.at })),
  };
}

const ROLE_NAME: Record<string, string> = { customer: 'Customer', partner: 'Partner', rider: 'Rider', store: 'Store' };
const inbox = (app: App) => app.chatsOf(ADMIN).filter((x) => x.messages.length).map(({ chat, messages, other, unread }) => {
  const mine = messages.filter((m) => m.from === ADMIN); const theirs = messages.filter((m) => m.from !== ADMIN); const last = theirs.at(-1) ?? messages.at(-1)!;
  return { id: chat.id, from: chat.names[other] ?? other, role: ROLE_NAME[other.split(':')[0]] ?? 'Customer', text: last.text, at: last.at, read: !unread, replies: mine.map((m) => ({ text: m.text, at: m.at })), messages: messages.map((m) => ({ mine: m.from === ADMIN, text: m.text, at: m.at })) };
});

const account = z.enum(['Active', 'Blocked']); const verdict = z.enum(['Pending', 'Verified', 'Rejected']);
const category = z.object({ id: z.string().max(40).default(''), name: text(60, 2), kind: z.enum(['product', 'service', 'document', 'emergency']), description: z.string().trim().max(200).default(''), enabled: z.boolean().default(true) });
const secret = z.string().trim().max(500).default('');

export function adminActions(app: App): Actions {
  const kick = (subject: string) => { for (const s of app.sessions.find({ subject })) app.sessions.remove(s.id); };
  /** Approval needs every required paper; approving marks the uploaded ones as checked. */
  const decide = (docs: T.Kyc[], v: T.Verification) => {
    if (v !== 'Verified') return;
    const left = docs.filter((d) => d.required && !['Uploaded', 'Verified'].includes(d.status)).map((d) => d.name); if (left.length) throw new AppError(`Papers still missing: ${left.join(', ')}`);
    for (const d of docs) if (d.status === 'Uploaded') d.status = 'Verified';
  };
  const payee = (kind: string, x: string): { rec: T.Partner | T.Rider | T.Store; save: () => void; address: string; name: string } => {
    if (kind === 'partner') { const rec = app.partners.need(x, 'Partner'); return { rec, save: () => void app.partners.save(rec), address: `partner:${x}`, name: rec.name }; }
    if (kind === 'rider') { const rec = app.riders.need(x, 'Rider'); if (rec.tenant !== AUTOZO) throw new AppError('Rider not found', 404); return { rec, save: () => void app.riders.save(rec), address: `rider:${x}`, name: rec.name }; }
    const rec = app.stores.need(x, 'Store'); return { rec, save: () => void app.stores.save(rec), address: `store:${x}`, name: rec.name };
  };
  const kind = z.enum(['partner', 'rider', 'store']);
  /** Partners and riders are people work, stores are store work. */
  const need = (c: Ctx, k: string) => { if (c.perms[k === 'store' ? 'stores' : 'people'] !== 'edit') throw new AppError('Your login does not have permission for this', 403); };
  const setInt = (c: Ctx, patch: Partial<T.Integrations>, what: string) => { app.sql.setKv('integrations', { ...app.integrations, ...patch }); app.log(c, 'integration.change', what); };

  return {
    setCustomerStatus: act(z.object({ id, status: account }), (c, i) => { const x = app.customers.need(i.id); if (x.tenant !== AUTOZO) throw new AppError('Customer not found', 404); x.status = i.status; app.customers.save(x); if (i.status === 'Blocked') kick(x.id); app.log(c, `customer.${i.status}`, `customer:${x.id}`); }, 'people'),

    setPartnerVerification: act(z.object({ id, status: verdict, note: opt(300) }), (c, i) => {
      const p = app.partners.need(i.id, 'Partner'); decide(p.documents, i.status); if (i.status === 'Verified' && !p.bank.accountLast4) throw new AppError('The bank account is not added yet');
      p.verification = i.status; if (i.status !== 'Verified') p.online = false; app.partners.save(p); app.log(c, `partner.${i.status}`, `partner:${p.id}`, i.note);
      app.notify(`partner:${p.id}`, { type: 'admin', title: i.status === 'Verified' ? 'You are approved' : i.status === 'Rejected' ? 'Papers need correction' : 'Under check', body: i.note || (i.status === 'Verified' ? 'Go online to get requests.' : 'Open your profile and check the documents.'), link: '/profile' }, p.phone);
    }, 'people'),
    setPartnerStatus: act(z.object({ id, status: account }), (c, i) => { const p = app.partners.need(i.id, 'Partner'); p.status = i.status; if (i.status === 'Blocked') p.online = false; app.partners.save(p); app.log(c, `partner.${i.status}`, `partner:${p.id}`); }, 'people'),
    updatePartner: act(z.object({ id, serviceRadiusKm: z.number().optional(), photoProofRequired: z.boolean().optional(), specialist: opt(120) }), (c, i) => { const p = app.partners.need(i.id, 'Partner'); if (i.serviceRadiusKm !== undefined) p.serviceRadiusKm = app.radius(i.serviceRadiusKm); if (i.photoProofRequired !== undefined) p.photoProofRequired = i.photoProofRequired; if (i.specialist !== undefined) p.specialist = i.specialist || undefined; app.partners.save(p); app.log(c, 'partner.change', `partner:${p.id}`); }, 'people'),
    decideCategory: act(z.object({ id, categoryId: id, ok: z.boolean() }), (c, i) => {
      const p = app.partners.need(i.id, 'Partner'); if (!p.pendingCategories.includes(i.categoryId)) return; p.pendingCategories = p.pendingCategories.filter((x) => x !== i.categoryId); if (i.ok) p.categories.push(i.categoryId); app.partners.save(p);
      app.notify(`partner:${p.id}`, { type: 'admin', title: i.ok ? 'Category approved' : 'Category not approved', body: app.category(i.categoryId).name, link: '/profile' }); app.log(c, 'partner.category', `partner:${p.id}`, `${i.categoryId} ${i.ok ? 'yes' : 'no'}`);
    }, 'people'),
    addPartner: act(partnerByAdmin, (c, i) => { const p = addPartnerByAdmin(app, i); app.supportChat(`partner:${p.id}`, p.name); app.log(c, 'partner.add', `partner:${p.id}`); return { id: p.id }; }, 'people'),

    setRiderVerification: act(z.object({ id, status: verdict, note: opt(300) }), (c, i) => {
      const r = payee('rider', i.id).rec as T.Rider; decide(r.documents, i.status); r.verification = i.status; if (i.status !== 'Verified') r.online = false; app.riders.save(r); app.log(c, `rider.${i.status}`, `rider:${r.id}`, i.note);
      app.notify(`rider:${r.id}`, { type: 'admin', title: i.status === 'Verified' ? 'You are approved' : 'Papers need correction', body: i.note || (i.status === 'Verified' ? 'Go online to get deliveries.' : 'Open your profile and check the documents.'), link: '/profile' }, r.phone);
    }, 'people'),
    setRiderStatus: act(z.object({ id, status: account }), (c, i) => { const r = payee('rider', i.id).rec as T.Rider; r.status = i.status; if (i.status === 'Blocked') r.online = false; app.riders.save(r); app.log(c, `rider.${i.status}`, `rider:${r.id}`); }, 'people'),
    takeRiderCash: act(z.object({ id, amount: money.refine((n) => n > 0), note: opt(100) }), (c, i) => { const r = payee('rider', i.id).rec as T.Rider; if (i.amount > r.cashInHand) throw new AppError(`This rider holds only ₹${r.cashInHand}`); r.cashInHand -= i.amount; app.riders.save(r); app.log(c, 'rider.cash', `rider:${r.id}`, `₹${i.amount} ${i.note ?? ''}`); }, 'money'),

    checkDocument: act(z.object({ kind, id, docId: id, ok: z.boolean(), note: opt(300) }), (c, i) => {
      need(c, i.kind); const p = payee(i.kind, i.id); const d = p.rec.documents.find((x) => x.id === i.docId); if (!d?.fileId) throw new AppError('This document is not uploaded'); if (!i.ok && !i.note) throw new AppError('Write what is wrong with it');
      d.status = i.ok ? 'Verified' : 'Rejected'; p.save(); app.log(c, `document.${i.ok ? 'ok' : 'reject'}`, p.address, d.name);
      if (!i.ok) app.notify(p.address, { type: 'admin', title: `Upload ${d.name} again`, body: i.note!, link: i.kind === 'store' ? '/setup' : '/profile' });
    }),
    /** The full number is shown once, to the person who asked, and the reason stays in the log. */
    revealBank: act(z.object({ kind, id, reason: text(200, 5) }), (c, i) => { if (c.perms.money !== 'edit') need(c, i.kind); const p = payee(i.kind, i.id); if (!p.rec.bank.sealed) throw new AppError('Bank account is not added'); app.log(c, 'bank.view', p.address, i.reason); return { account: app.box.open(p.rec.bank.sealed), ifsc: p.rec.bank.ifsc, holder: p.rec.bank.holder, bank: p.rec.bank.bank }; }),
    verifyBank: act(z.object({ kind, id, ok: z.boolean() }), (c, i) => { if (c.perms.money !== 'edit') need(c, i.kind); const p = payee(i.kind, i.id); if (!p.rec.bank.accountLast4) throw new AppError('Bank account is not added'); p.rec.bank.verified = i.ok; p.save(); app.log(c, i.ok ? 'bank.ok' : 'bank.reject', p.address); if (!i.ok) app.notify(p.address, { type: 'payout', title: 'Bank account needs correction', body: 'Enter the account details again.', link: '/profile' }); }),

    addVehicleModel: act(z.object({ brand: text(60), model: text(60), type: z.enum(['Car', 'Bike', 'Commercial']), yearFrom: z.number().int().min(1950).max(2100), yearTo: z.number().int().min(1950).max(2100), fuels: z.array(z.string().max(20)).min(1), variants: z.array(z.string().max(60)).max(60), engine: z.string().max(60).default('') }), (c, i) => { if (i.yearTo < i.yearFrom) throw new AppError('The last year is before the first year'); app.models.insert({ ...i, id: app.sql.nextId('VM'), partsMapped: 0 }); app.log(c, 'model.add', `${i.brand} ${i.model}`); }, 'master'),
    removeVehicleModel: act(z.object({ id }), (c, i) => { app.models.remove(i.id); app.log(c, 'model.remove', i.id); }, 'master'),
    toggleCategory: act(z.object({ id }), (c, i) => { const x = app.categories.need(i.id, 'Category'); x.enabled = !x.enabled; app.categories.save(x); app.log(c, 'category.toggle', x.id, x.enabled ? 'on' : 'off'); }, 'master'),
    saveCategory: act(category, (c, i) => { if (i.id) { const x = app.categories.need(i.id, 'Category'); app.categories.save({ ...x, name: i.name, description: i.description }); } else { const key = i.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); if (!key || app.categories.get(key)) throw new AppError('This category already exists'); app.categories.insert({ ...i, id: key }); } app.log(c, 'category.save', i.name); }, 'master'),

    cancelOrder: act(z.object({ id, reason: text(300) }), (c, i) => { const o = app.orders.need(i.id, 'Order'); app.cancelOrder(o, 'admin', i.reason); app.log(c, 'order.cancel', o.id, i.reason); }, 'orders'),
    /** For a customer who received the work but cannot give the OTP. The reason stays on the order. */
    completeOrder: act(z.object({ id, reason: text(300, 5) }), (c, i) => {
      const o = app.orders.need(i.id, 'Order'); if (o.status !== 'OutForDelivery') throw new AppError('Only an order that is on the way can be completed here');
      const j = app.jobs.get(o.jobId); if (j && isActiveJob(j)) { const r = app.riders.need(j.riderId); j.status = 'Delivered'; j.otpChecked = true; j.deliveredAt = nowIso(); j.timeline.push({ status: 'Delivered', at: nowIso(), by: 'admin', note: i.reason }); app.jobs.save(j); if (j.codAmount) { r.cashInHand += j.codAmount; app.riders.save(r); } app.addToSettlement(AUTOZO, 'rider', r.id, r.name, j.id, j.fee); }
      app.completeOrder(o, 'admin', `Completed by support: ${i.reason}`); app.log(c, 'order.complete', o.id, i.reason);
    }, 'orders'),
    unlockOtp: act(z.object({ id }), (c, i) => { const o = app.orders.need(i.id, 'Order'); o.otpTries = 0; app.orders.save(o); app.log(c, 'order.otp_unlock', o.id); }, 'orders'),
    assignRider: act(z.object({ orderId: id, riderId: id }), (c, i) => {
      const o = app.orders.need(i.orderId, 'Order'); const j = app.jobs.get(o.jobId); const r = payee('rider', i.riderId).rec as T.Rider;
      if (!j || j.status !== 'Offered') throw new AppError('A rider is needed only after the shop has packed the parcel'); if (r.verification !== 'Verified' || r.status !== 'Active') throw new AppError('This rider is not approved');
      if (app.jobs.find({ riderId: r.id }).some(isActiveJob)) throw new AppError('This rider is already on a delivery');
      acceptJob(app, j, r, 'admin', 'Given by support'); app.notify(`rider:${r.id}`, { type: 'job', title: 'Support gave you a delivery', body: `${j.pickup.name} to ${j.drop.area}`, link: `/jobs/${j.id}` }, r.phone); app.log(c, 'order.assign', o.id, r.name);
    }, 'orders'),

    settle: act(z.object({ id, reference: text(40) }), (c, i) => app.settle(c, i.id, i.reference, AUTOZO), 'money'),
    markDuePaid: act(z.object({ id, reference: text(60, 4) }), (c, i) => {
      const d = app.dues.need(i.id, 'Due'); if (d.status === 'Paid') throw new AppError('Already paid'); Object.assign(d, { status: 'Paid', paidAt: nowIso(), reference: i.reference }); app.dues.save(d); app.log(c, 'due.paid', `store:${d.storeId}`, `₹${d.amount} ${i.reference}`);
      const s = app.stores.need(d.storeId); if (s.subscription.status === 'Due' && !app.dues.find({ storeId: s.id, status: 'Due' }).some((x) => x.type === 'subscription')) { s.subscription.status = 'Active'; app.stores.save(s); }
    }, 'money'),
    decideRefund: actAsync(z.object({ id, approve: z.boolean(), note: z.string().trim().max(300).default('') }), (c, i) => app.decideRefund(c, i.id, i.approve, i.note, (_r, p) => p.account === AUTOZO), 'money'),
    askRefund: act(z.object({ orderId: id, amount: money.refine((n) => n > 0), reason: text(300, 5) }), (c, i) => { const o = app.orders.need(i.orderId, 'Order'); if (!app.askRefund('market', o.id, i.reason, c.name, i.amount)) throw new AppError('Nothing to refund: no online payment, or a refund is already there'); app.log(c, 'refund.ask', o.id, `₹${i.amount} ${i.reason}`); }, 'support'),

    updateComplaint: act(z.object({ id, status: z.enum(['Open', 'InReview', 'Resolved']), note: text(1000) }), (c, i) => {
      const x = app.complaints.need(i.id, 'Complaint'); if (x.tenant !== AUTOZO) throw new AppError('Complaint not found', 404); x.status = i.status; x.updates.push({ status: i.status, at: nowIso(), note: i.note, by: 'admin' }); app.complaints.save(x); app.log(c, `complaint.${i.status}`, x.id);
      const a = { type: 'complaint', categoryId: x.categoryId, title: i.status === 'Resolved' ? 'Complaint resolved' : 'Update on your complaint', body: i.note.slice(0, 160), orderId: x.orderId, status: 'Reminder' }; app.notify(`customer:${x.customerId}`, a, app.customerPhone(x.customerId)); app.notify(`partner:${x.partnerId}`, { ...a, link: '/complaints' });
    }, 'support'),
    sendNotification: act(z.object({ audience: z.enum(['All', 'Customers', 'Partners', 'Riders', 'Stores']), title: text(100), body: text(500) }), (c, i) => {
      const on = (x: string) => i.audience === 'All' || i.audience === x;
      const to = [...(on('Customers') ? app.customers.find({ tenant: AUTOZO, status: 'Active' }, { limit: 100_000 }).map((x) => `customer:${x.id}`) : []), ...(on('Partners') ? app.partners.find().map((x) => `partner:${x.id}`) : []), ...(on('Riders') ? app.riders.find({ tenant: AUTOZO }).map((x) => `rider:${x.id}`) : []), ...(on('Stores') ? app.stores.find().map((x) => `store:${x.id}`) : [])];
      for (const a of to) app.notify(a, { type: 'admin', title: i.title, body: i.body, status: 'Reminder' });
      app.sent.insert({ id: app.sql.nextId('NT'), ...i, sentAt: nowIso(), reach: to.length }); app.log(c, 'notification.send', i.audience, i.title);
    }, 'support'),
    replyInbox: act(z.object({ id, text: text(2000) }), (c, i) => { app.say(i.id, ADMIN, i.text); const x = app.chats.need(i.id); for (const m of x.members) if (m !== ADMIN) app.notify(m, { type: 'chat', title: 'Message from support', body: i.text.slice(0, 120), link: '/messages' }); app.log(c, 'message.reply', x.id); }, 'support'),
    markInboxRead: act(z.object({ id }), (_c, i) => app.readChat(i.id, ADMIN), 'support'),
    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (_c, i) => readAlerts(app, ADMIN, i.id)),

    addStore: act(storeApply.extend({ phone }), (c, i) => { const s = createStore(app, i.phone, i); app.log(c, 'store.add', `store:${s.id}`); return { id: s.id }; }, 'stores'),
    setStoreStatus: act(z.object({ id, status: z.enum(['Live', 'Setup', 'Paused']), note: opt(300) }), (c, i) => {
      const s = app.stores.need(i.id, 'Store');
      if (i.status === 'Live') { if (s.status === 'Setup') throw new AppError('The owner has not sent this store for approval yet'); decide(s.documents, 'Verified'); const left = checklist(app, s).filter((x) => !x.ok).map((x) => x.label); if (left.length) throw new AppError(`Still needed: ${left.join(', ')}`); s.reviewNote = undefined; }
      else { if (!i.note) throw new AppError('Write the reason. The owner sees it.'); s.reviewNote = i.note; }
      s.status = i.status; app.stores.save(s); app.log(c, `store.${i.status}`, `store:${s.id}`, i.note);
      app.notifyStore(s, { type: 'admin', title: i.status === 'Live' ? 'Your store is live' : i.status === 'Paused' ? 'Your store is paused' : 'Your store needs a correction', body: i.note || `${s.name} can take orders now.`, link: '/setup' });
    }, 'stores'),
    setStoreTerms: act(z.object({ id, commissionPercent: z.number().min(0).max(100).nullish(), sharedAllowed: z.boolean().optional(), planId: z.string().max(80).optional(), domainLive: z.boolean().optional() }), (c, i) => {
      const s = app.stores.need(i.id, 'Store'); if (i.commissionPercent !== undefined) s.commissionPercent = i.commissionPercent ?? undefined; if (i.sharedAllowed !== undefined) s.sharedAllowed = i.sharedAllowed;
      if (i.domainLive !== undefined) { if (!s.domain) throw new AppError('This store has no own domain'); s.domainStatus = i.domainLive ? 'Live' : 'Waiting'; } app.stores.save(s); app.log(c, 'store.terms', `store:${s.id}`, JSON.stringify({ ...i, id: undefined }));
    }, 'stores'),
    openStoreData: act(z.object({ id, reason: text(300, 10) }), (c, i) => { const s = app.stores.need(i.id, 'Store'); app.access.insert({ id: app.id('AC'), adminId: c.id, storeId: s.id, reason: i.reason, until: inMins(60) }); app.log(c, 'store.data_opened', `store:${s.id}`, i.reason); app.notify(`store:${s.id}`, { type: 'admin', title: 'Our team opened your store data', body: `${c.name}: ${i.reason}. Access ends in 60 minutes.`, link: '/setup' }); }, 'stores'),
    closeStoreData: act(z.object({ id }), (c, i) => { for (const g of app.access.find({ adminId: c.id, storeId: i.id })) app.access.remove(g.id); }),
    savePlan: act(z.object({ id: z.string().max(80).default(''), name: text(60), price: money, months: z.number().int().min(1).max(36), registrationFee: money.default(0), commissionPercent: z.number().min(0).max(100), active: z.boolean().default(true) }), (c, i) => { if (i.id) { app.plans.need(i.id, 'Plan'); app.plans.save(i); } else app.plans.insert({ ...i, id: app.sql.nextId('PL') }); app.log(c, 'plan.save', i.name, `₹${i.price}`); }, 'settings'),

    saveSettings: act(z.object({ defaultGst: z.number().min(0).max(40), minRadiusKm: z.number().min(1).max(100), maxRadiusKm: z.number().min(1).max(200), quoteExpiryHours: z.number().min(1).max(168), riderPayPerDelivery: money, riderPayPerKm: money, deliveryFee: money, commissionPercent: z.number().min(0).max(100), commissionByCategory: z.record(z.number().min(0).max(100)).default({}), settleAfterDays: z.number().int().min(0).max(60), supportPhone: z.string().trim().max(20), supportEmail: z.string().trim().max(100), maintenanceMode: z.boolean() }), (c, i) => { if (i.minRadiusKm > i.maxRadiusKm) throw new AppError('Smallest area cannot be more than the largest'); app.sql.setKv('settings', { ...app.settings, ...i }); app.log(c, 'settings.save', 'settings'); }, 'settings'),
    saveGateway: actAsync(z.object({ gateway: z.enum(GATEWAYS), keyId: text(100, 8), secret: text(200, 8) }), async (c, i) => { await checkKeys(app.fetch, i); app.sql.tx(() => setInt(c, { gateway: i.gateway, gatewayKeyId: i.keyId, gatewaySealed: app.box.seal(i.secret) }, 'payment gateway')); }, 'settings'),
    saveSms: act(z.object({ provider: z.enum(['msg91', 'twilio']), smsId: z.string().trim().max(100).default(''), sender: z.string().trim().max(30).default(''), otpTemplate: z.string().trim().max(100).default(''), alertTemplate: z.string().trim().max(100).default(''), secret }), (c, i) => {
      const old = app.integrations; if (!i.secret && !old.smsSealed) throw new AppError('Enter the key'); if (i.provider === 'msg91' && !i.otpTemplate) throw new AppError('Enter the OTP template id'); if (i.provider === 'twilio' && (!i.smsId || !i.sender)) throw new AppError('Enter the account id and the sender number');
      setInt(c, { smsProvider: i.provider, smsId: i.smsId, smsSender: i.sender, smsOtpTemplate: i.otpTemplate, smsAlertTemplate: i.alertTemplate, smsSealed: i.secret ? app.box.seal(i.secret) : old.smsSealed }, 'SMS');
    }, 'settings'),
    saveWhatsapp: act(z.object({ phoneId: text(60), template: text(100), lang: z.string().trim().max(10).default('en'), secret }), (c, i) => { const old = app.integrations; if (!i.secret && !old.waSealed) throw new AppError('Enter the access token'); setInt(c, { waPhoneId: i.phoneId, waTemplate: i.template, waLang: i.lang, waSealed: i.secret ? app.box.seal(i.secret) : old.waSealed }, 'WhatsApp'); }, 'settings'),
    saveVehicleProvider: act(z.object({ url: z.string().trim().url().max(400).refine((u) => u.startsWith('https://') && /\{(plate|vin)\}/.test(u), 'The address starts with https:// and has {plate} or {vin} in it'), secret }), (c, i) => { const old = app.integrations; if (!i.secret && !old.vehicleSealed) throw new AppError('Enter the key'); setInt(c, { vehicleUrl: i.url, vehicleSealed: i.secret ? app.box.seal(i.secret) : old.vehicleSealed }, 'vehicle data'); }, 'settings'),
    /** Lets a few known numbers log in with a fixed code until SMS is connected. */
    saveTestNumbers: act(z.object({ list: z.array(z.object({ phone, otp: z.string().regex(/^\d{6}$/, 'The code has 6 digits') })).max(20) }), (c, i) => { if (i.list.some((x) => /^(\d)\1{5}$|^123456$/.test(x.otp))) throw new AppError('Pick a code that is hard to guess'); setInt(c, { testNumbers: i.list }, 'test numbers'); }, 'settings'),
    removeIntegration: act(z.object({ which: z.enum(['gateway', 'sms', 'whatsapp', 'vehicle']) }), (c, i) => { setInt(c, { gateway: { gateway: '', gatewayKeyId: '', gatewaySealed: '' }, sms: { smsProvider: '' as const, smsSealed: '' }, whatsapp: { waSealed: '', waPhoneId: '' }, vehicle: { vehicleSealed: '', vehicleUrl: '' } }[i.which], `${i.which} removed`); }, 'settings'),
    sendTest: actAsync(z.object({ which: z.enum(['sms', 'whatsapp']), phone }), async (_c, i) => {
      const n = app.integrations; const msg = 'Test message from your admin panel.';
      const ok = i.which === 'sms' ? !!n.smsSealed && (await sendAlertSms(app.fetch, app.smsKeys(), i.phone, msg)) : !!n.waSealed && (await sendWhatsapp(app.fetch, { phoneId: n.waPhoneId, template: n.waTemplate, lang: n.waLang, secret: app.box.open(n.waSealed) }, i.phone, msg));
      if (!ok) throw new AppError('The provider did not accept the message. Check the keys and the template.');
    }, 'settings'),

    saveAdmin: act(z.object({ id: z.string().max(80).default(''), name: text(80, 2), email: z.string().trim().toLowerCase().email(), role: z.string().refine((r) => r in ROLES, 'Pick a role'), active: z.boolean().default(true), password: z.string().max(200).default('') }), (c, i) => {
      if (i.password && i.password.length < 10) throw new AppError('The password needs at least 10 characters'); if (app.admins.find({ email: i.email }).some((x) => x.id !== i.id)) throw new AppError('This email already has a login');
      const old = i.id ? app.admins.need(i.id, 'Login') : undefined; if (!old && !i.password) throw new AppError('Set a first password');
      if (old?.role === 'owner' && old.active && (i.role !== 'owner' || !i.active) && app.admins.find({ role: 'owner', active: true }).length < 2) throw new AppError('Keep at least one active owner');
      const doc = { name: i.name, email: i.email, role: i.role, active: i.active, pass: i.password ? hashPassword(i.password) : old!.pass };
      if (old) { app.admins.save({ ...old, ...doc }); if (i.password || !i.active || old.role !== i.role) kick(old.id); } else app.admins.insert({ ...doc, id: app.sql.nextId('AD'), createdAt: nowIso() }); app.log(c, old ? 'admin.change' : 'admin.add', i.email, i.role);
    }, 'staff'),
  };
}
