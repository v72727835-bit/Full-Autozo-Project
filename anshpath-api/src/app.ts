import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Config } from './config';
import { AppError, Coll, inMins, nowIso, Sql } from './db';
import { Geo, km, Place, Point } from './geo';
import { Box, digits } from './secure';
import { createLink, Fetch, Keys, linkState, refund as gatewayRefund } from './gateways';
import { sendWhatsapp } from './messages';
import { CATEGORIES, MODELS } from './master';
import type * as T from './types';
import { ORDER_FLOW } from './types';

export const AUTOZO = 'autozo';
export const ADMIN = 'admin';

/** Who is calling, worked out from the login token. Handlers never trust ids of the caller sent by a browser. */
export interface Ctx { role: T.Role; id: string; storeId: string; address: string; name: string; perms: Record<string, 'view' | 'edit'>; storeRole?: T.StoreStaff['role'] }

const DEFAULT_SETTINGS: T.Settings = {
  defaultGst: 18, minRadiusKm: 5, maxRadiusKm: 50, quoteExpiryHours: 24, riderPayPerDelivery: 40, riderPayPerKm: 5, freeDeliveryAbove: 0, deliveryFee: 40, otpLength: 6,
  commissionPercent: 0, commissionByCategory: {}, settleAfterDays: 2, supportPhone: '', supportEmail: '', hindiDefault: false, maintenanceMode: false,
};
const NO_INTEGRATIONS: T.Integrations = {
  gateway: '', gatewayKeyId: '', gatewaySealed: '', firebase: null,
  waPhoneId: '', waTemplate: '', waLang: 'en', waSealed: '', vehicleUrl: '', vehicleSealed: '', testNumbers: [],
};

/** Wrong hand-over OTPs allowed before an order locks. */
export const OTP_TRIES = 5;

export class App {
  readonly admins: Coll<T.AdminUser>;
  readonly sessions: Coll<T.Session>;
  readonly otps: Coll<T.Otp>;
  readonly customers: Coll<T.Customer>;
  readonly partners: Coll<T.Partner>;
  readonly riders: Coll<T.Rider>;
  readonly stores: Coll<T.Store>;
  readonly staff: Coll<T.StoreStaff>;
  readonly items: Coll<T.Item>;
  readonly inquiries: Coll<T.Inquiry>;
  readonly leads: Coll<T.Lead>;
  readonly orders: Coll<T.Order>;
  readonly storeOrders: Coll<T.StoreOrder>;
  readonly jobs: Coll<T.Job>;
  readonly payments: Coll<T.Payment>;
  readonly refunds: Coll<T.Refund>;
  readonly settlements: Coll<T.Settlement>;
  readonly dues: Coll<T.Due>;
  readonly complaints: Coll<T.Complaint>;
  readonly alerts: Coll<T.Alert>;
  readonly chats: Coll<T.Chat>;
  readonly messages: Coll<T.Message>;
  readonly files: Coll<T.FileRec>;
  readonly audit: Coll<T.Audit>;
  readonly plans: Coll<T.Plan>;
  readonly sent: Coll<T.Sent>;
  readonly categories: Coll<T.Category>;
  readonly models: Coll<T.MasterModel>;
  readonly access: Coll<T.Access>;
  readonly sql: Sql;
  readonly geo: Geo;
  readonly box: Box;
  readonly stats = { startedAt: nowIso(), requests: 0, errors: 0, totalMs: 0, slowMs: 0 };

  constructor(readonly cfg: Config, private dataFiles: string, readonly fetch: Fetch = globalThis.fetch) {
    this.sql = new Sql(path.join(cfg.dataDir, 'anshpath.db'));
    this.geo = new Geo(dataFiles);
    this.box = new Box(cfg.secret);
    const c = <X extends { id: string }>(name: string, ...idx: string[]) => this.sql.coll<X>(name, ...idx);
    this.admins = c('admins', 'email'); this.sessions = c('sessions', 'subject'); this.otps = c('otps');
    this.customers = c('customers', 'tenant', 'phone'); this.partners = c('partners', 'phone', 'verification'); this.riders = c('riders', 'phone', 'tenant');
    this.stores = c('stores', 'slug', 'domain', 'status'); this.staff = c('store_staff', 'storeId', 'phone'); this.items = c('items', 'owner');
    this.inquiries = c('inquiries', 'customerId', 'status'); this.leads = c('leads', 'inquiryId', 'partnerId', 'status');
    this.orders = c('orders', 'customerId', 'partnerId', 'status'); this.storeOrders = c('store_orders', 'storeId', 'customerId');
    this.jobs = c('jobs', 'riderId', 'status', 'orderId'); this.payments = c('payments', 'orderId', 'status', 'tenant');
    this.refunds = c('refunds', 'tenant', 'orderId', 'status'); this.settlements = c('settlements', 'payer', 'payeeId', 'status'); this.dues = c('dues', 'storeId', 'status');
    this.complaints = c('complaints', 'tenant', 'partnerId', 'customerId'); this.alerts = c('alerts', 'to'); this.chats = c('chats', 'key', 'orderId');
    this.messages = c('messages', 'chatId'); this.files = c('files', 'owner'); this.audit = c('audit', 'target', 'actor'); this.plans = c('plans');
    this.sent = c('sent'); this.categories = c('categories'); this.models = c('models'); this.access = c('access', 'adminId', 'storeId');
    if (!this.categories.count()) this.sql.tx(() => { CATEGORIES.forEach((x) => this.categories.insert(x)); MODELS.forEach((x) => this.models.insert(x)); });
    // Drops saved values of services that are no longer offered, such as the old SMS keys.
    const saved = this.integrations as unknown as Record<string, unknown>;
    if (Object.keys(saved).some((k) => !(k in NO_INTEGRATIONS))) this.sql.setKv('integrations', Object.fromEntries(Object.entries(saved).filter(([k]) => k in NO_INTEGRATIONS)));
  }

  get settings() { return this.sql.getKv('settings', DEFAULT_SETTINGS); }
  get integrations() { return this.sql.getKv('integrations', NO_INTEGRATIONS); }
  private otpJs = '';
  /** Firebase's own code for the OTP page, made by "npm run page". */
  otpScript() { return (this.otpJs ||= fs.readFileSync(path.join(this.dataFiles, 'otp.js'), 'utf8')); }

  id(prefix: string) { return `${prefix}${crypto.randomBytes(9).toString('base64url')}`; }

  category(id: string) { return this.categories.get(id) ?? { id, name: id, kind: 'service' as T.Kind, enabled: false, description: '' }; }
  radius(n: number) { const s = this.settings; return Math.min(s.maxRadiusKm, Math.max(s.minRadiusKm, Math.round(n))); }

  place(pincode: string): Place {
    const p = this.geo.byPincode(pincode);
    if (!p) throw new AppError('We could not find this pincode. Check the 6 digits.');
    return p;
  }

  log(ctx: Pick<Ctx, 'address' | 'name'>, action: string, target: string, note?: string) {
    this.audit.insert({ id: this.id('AU'), actor: ctx.address, actorName: ctx.name, action, target, note, at: nowIso() });
  }

  /* ------------------------------ alerts ------------------------------ */

  /** Shows in the person's panel at once; `phone` also sends WhatsApp when that is set up. */
  notify(to: string, a: Omit<T.Alert, 'id' | 'to' | 'at' | 'read'>, phone?: string) {
    this.alerts.insert({ ...a, id: this.id('AL'), to, at: nowIso(), read: false });
    const quiet = to.startsWith('customer:') && this.customers.get(to.slice(9))?.quiet;
    if (phone && !quiet) this.outbox.push({ phone, text: `${a.title}. ${a.body}` });
  }
  /** Sent after the database change is saved, so a slow provider never blocks or undoes an order. */
  private outbox: { phone: string; text: string }[] = [];
  flush() {
    const list = this.outbox.splice(0);
    for (const m of list) void this.sendOut(m.phone, m.text);
  }
  dropOutbox() { this.outbox.length = 0; }
  private async sendOut(phone: string, text: string) {
    const i = this.integrations;
    if (i.waPhoneId && i.waTemplate && i.waSealed) await sendWhatsapp(this.fetch, { phoneId: i.waPhoneId, template: i.waTemplate, lang: i.waLang, secret: this.box.open(i.waSealed) }, phone, text);
  }

  notifyStore(s: T.Store, a: Omit<T.Alert, 'id' | 'to' | 'at' | 'read'>) { this.notify(`store:${s.id}`, a, s.ownerPhone); }
  notifyAdmin(a: Omit<T.Alert, 'id' | 'to' | 'at' | 'read'>) { this.notify(ADMIN, a); }

  /* ------------------------------ chat ------------------------------ */

  chat(key: string, names: Record<string, string>, extra: Partial<T.Chat> = {}): T.Chat {
    const found = this.chats.one({ key });
    if (found) return found;
    return this.chats.insert({ id: this.id('CV'), key, members: Object.keys(names), names, tenant: AUTOZO, readAt: {}, lastAt: nowIso(), ...extra });
  }
  supportChat(address: string, name: string) { return this.chat(`support:${address}`, { [address]: name, [ADMIN]: 'Support' }); }

  say(chatId: string, from: string, text: string) {
    const c = this.chats.need(chatId, 'Chat');
    if (from !== 'system' && !c.members.includes(from)) throw new AppError('Chat not found', 404);
    const clean = text.trim().slice(0, 2000);
    if (!clean) throw new AppError('Write a message first');
    const at = nowIso();
    this.messages.insert({ id: this.id('MS'), chatId, from, text: clean, at });
    c.lastAt = at;
    if (from !== 'system') c.readAt[from] = at;
    this.chats.save(c);
  }
  readChat(chatId: string, address: string) {
    const c = this.chats.need(chatId, 'Chat');
    if (!c.members.includes(address)) throw new AppError('Chat not found', 404);
    c.readAt[address] = nowIso();
    this.chats.save(c);
  }
  chatsOf(address: string) {
    const rows = this.sql.raw.prepare(`SELECT c.data FROM chats c, json_each(c.data, '$.members') m WHERE m.value = ? ORDER BY json_extract(c.data, '$.lastAt') DESC LIMIT 200`).all(address) as { data: string }[];
    return rows.map((r) => {
      const chat = JSON.parse(r.data) as T.Chat;
      const messages = this.messages.find({ chatId: chat.id }, { limit: 300 }).reverse();
      const read = chat.readAt[address] ?? '';
      return { chat, messages, other: chat.members.find((m) => m !== address) ?? ADMIN, unread: messages.filter((m) => m.from !== address && m.from !== 'system' && m.at > read).length };
    });
  }

  /* ------------------------------ files ------------------------------ */

  fileUrl(id?: string) {
    if (!id) return undefined;
    const f = this.files.get(id);
    if (!f) return undefined;
    if (f.isPublic) return `/api/files/${id}`;
    // Link works for this hour and the next, so the page can cache it but a leaked link dies soon.
    const exp = (Math.floor(Date.now() / 3_600_000) + 2) * 3600;
    return `/api/files/${id}?e=${exp}&s=${this.box.sign(`${id}.${exp}`)}`;
  }
  /** The uploaded file must belong to the caller: otherwise someone could attach another business's document. */
  ownFile(id: string, owner: string) {
    const f = this.files.need(id, 'File');
    if (f.owner !== owner) throw new AppError('File not found', 404);
    return f;
  }
  makePublic(id: string, owner: string) { const f = this.ownFile(id, owner); f.isPublic = true; this.files.save(f); return f; }
  filePath(id: string) { return path.join(this.cfg.dataDir, 'files', id); }

  /* ------------------------------ money: gateway ------------------------------ */

  autozoKeys(): Keys | undefined {
    const i = this.integrations;
    return i.gatewaySealed ? { gateway: i.gateway, keyId: i.gatewayKeyId, secret: this.box.open(i.gatewaySealed) } : undefined;
  }
  /** Shared mode uses Autozo's gateway; own mode uses only the store's keys, so its money never mixes. */
  storeKeys(s: T.Store): Keys | undefined {
    if (s.gatewayMode === 'autozo') return s.sharedAllowed ? this.autozoKeys() : undefined;
    return s.gatewaySealed ? { gateway: s.gateway, keyId: s.gatewayKeyId, secret: this.box.open(s.gatewaySealed) } : undefined;
  }
  private keysForAccount(account: string): Keys {
    const s = account === AUTOZO ? undefined : this.stores.get(account);
    const k = account === AUTOZO ? this.autozoKeys() : s?.gatewaySealed ? { gateway: s.gateway, keyId: s.gatewayKeyId, secret: this.box.open(s.gatewaySealed) } : undefined;
    if (!k) throw new AppError('Payment gateway is not connected');
    return k;
  }

  async startPayment(source: 'market' | 'store', orderId: string, returnUrl: string): Promise<string> {
    const o = source === 'market' ? this.orders.need(orderId, 'Order') : this.storeOrders.need(orderId, 'Order');
    if (o.paid) throw new AppError('This order is already paid');
    if (source === 'market' ? (o as T.Order).status !== 'PaymentPending' : (o as T.StoreOrder).cancelled) throw new AppError('This order is not waiting for payment');
    const open = this.payments.one({ orderId, status: 'Pending' });
    if (open?.url) return open.url;
    const store = source === 'store' ? this.stores.need((o as T.StoreOrder).storeId) : undefined;
    const account = store && store.gatewayMode === 'own' ? store.id : AUTOZO;
    const keys = store ? this.storeKeys(store) : this.autozoKeys();
    if (!keys) throw new AppError('Online payment is not set up yet. Choose pay on delivery, or try later.');
    const who = source === 'market' ? { name: (o as T.Order).customerName, phone: (o as T.Order).customerPhone } : (o as T.StoreOrder).customer;
    const id = this.sql.nextId('PM', 100001);
    const link = await createLink(this.fetch, keys, { ref: `${id}-${digits(6)}`, amount: o.total, name: who.name, phone: who.phone, purpose: `Order ${o.id}`, returnUrl });
    this.payments.insert({ id, tenant: store?.id ?? AUTOZO, source, orderId, customerName: who.name, amount: o.total, method: 'online', gateway: keys.gateway, account, linkId: link.id, url: link.url, status: 'Pending', at: nowIso() });
    return link.url;
  }

  /** Asks the gateway about the open payment of an order and records the result once. */
  async checkPayment(orderId: string): Promise<boolean> {
    const p = this.payments.one({ orderId, status: 'Pending' });
    if (!p?.linkId) return !!this.payments.one({ orderId, status: 'Success' });
    const st = await linkState(this.fetch, this.keysForAccount(p.account), p.linkId);
    if (!st.paid) {
      if (st.closed) { p.status = 'Failed'; this.payments.save(p); }
      return false;
    }
    if (st.amount !== undefined && st.amount + 0.01 < p.amount) { console.error('payment smaller than bill', p.id); return false; }
    this.sql.tx(() => this.onPaid(p.id, st.paymentId, st.method));
    this.flush();
    return true;
  }

  private onPaid(paymentId: string, gatewayPaymentId?: string, method?: string) {
    const p = this.payments.need(paymentId);
    if (p.status !== 'Pending') return;
    Object.assign(p, { status: 'Success', gatewayPaymentId, method: method ?? p.method, at: nowIso() });
    this.payments.save(p);
    if (p.source === 'market') {
      const o = this.orders.need(p.orderId);
      if (o.paid || o.status !== 'PaymentPending') return this.askRefund(p.source, o.id, 'Paid after the order was cancelled or already paid', 'system');
      o.paid = true;
      o.paymentMethod = ['card', 'netbanking'].includes(method ?? '') ? method! : 'upi';
      this.moveOrder(o, 'Paid', 'customer', `Paid online, ${p.gateway}`);
      return;
    }
    const o = this.storeOrders.need(p.orderId);
    if (o.paid || o.cancelled) return this.askRefund(p.source, o.id, 'Paid after the order was cancelled or already paid', 'system');
    const s = this.stores.need(o.storeId);
    o.paid = true; o.payment = 'online'; o.gateway = p.gateway; o.gatewayMode = p.account === AUTOZO ? 'autozo' : 'own'; o.paidTo = `${s.name} (${p.gateway})`;
    o.timeline.push({ step: o.step, at: nowIso(), note: `Paid online, ${p.gateway}` });
    this.storeOrders.save(o);
    this.notifyStore(s, { type: 'order', title: `New paid order #${o.id}`, body: `${o.customer.name}, ₹${o.total}`, link: `/orders?open=${o.id}`, orderId: o.id });
  }

  /* ------------------------------ refunds ------------------------------ */

  askRefund(source: 'market' | 'store', orderId: string, reason: string, by: string, amount?: number) {
    const paid = this.payments.one({ orderId, status: 'Success' });
    if (!paid) return;
    if (this.refunds.find({ orderId }).some((r) => r.status !== 'Rejected' && r.status !== 'Failed')) return;
    const o = source === 'market' ? this.orders.need(orderId) : this.storeOrders.need(orderId);
    const amt = Math.min(amount ?? paid.amount, paid.amount);
    const r = this.refunds.insert({ id: this.sql.nextId('RF'), tenant: paid.tenant, source, orderId, customerId: o.customerId, customerName: paid.customerName, amount: amt, reason, requestedBy: by, status: 'Requested', createdAt: nowIso() });
    const a = { type: 'refund', title: `Refund to approve: ₹${amt}`, body: `Order ${orderId}. ${reason}`, orderId, link: '/refunds' };
    if (paid.account === AUTOZO) this.notifyAdmin(a); else this.notify(`store:${paid.tenant}`, a);
    return r;
  }

  async decideRefund(ctx: Ctx, id: string, approve: boolean, note: string, allowed: (r: T.Refund, p: T.Payment) => boolean) {
    const r = this.refunds.need(id, 'Refund');
    const p = this.payments.find({ orderId: r.orderId }).find((x) => x.status === 'Success');
    if (!p || !allowed(r, p)) throw new AppError('Refund not found', 404);
    if (!['Requested', 'Failed'].includes(r.status)) throw new AppError('This refund is already decided');
    const customer = `customer:${r.customerId}`;
    if (!approve) {
      if (!note.trim()) throw new AppError('Write why it is rejected. The customer sees it.');
      Object.assign(r, { status: 'Rejected', note, decidedAt: nowIso(), decidedBy: ctx.name });
      this.refunds.save(r); this.log(ctx, 'refund.reject', r.orderId, note);
      this.notify(customer, { type: 'payment', title: 'Refund not approved', body: `Order ${r.orderId}: ${note}`, orderId: r.orderId, status: 'Reminder' });
      return;
    }
    if (!p.gatewayPaymentId) throw new AppError('The gateway payment number is missing. Refund it from the gateway dashboard.');
    Object.assign(r, { status: 'Processing', note, decidedAt: nowIso(), decidedBy: ctx.name });
    this.refunds.save(r);
    try {
      r.reference = await gatewayRefund(this.fetch, this.keysForAccount(p.account), p.gatewayPaymentId, r.amount, r.id);
    } catch (e) {
      r.status = 'Failed'; r.note = (e as Error).message; this.refunds.save(r);
      throw e;
    }
    this.sql.tx(() => {
      r.status = 'Refunded'; this.refunds.save(r);
      if (r.amount >= p.amount) { p.status = 'Refunded'; this.payments.save(p); }
      this.log(ctx, 'refund.approve', r.orderId, `₹${r.amount} ${r.reference}`);
      this.notify(customer, { type: 'payment', title: `₹${r.amount} refund started`, body: `Order ${r.orderId}. The bank usually takes 5 to 7 working days.`, orderId: r.orderId, status: 'Reminder' });
    });
    this.flush();
  }

  /* ------------------------------ marketplace orders ------------------------------ */

  customerPhone(id: string) { return this.customers.get(id)?.phone; }

  moveOrder(o: T.Order, status: T.OrderStatus, by: T.By, note?: string) {
    o.status = status;
    o.timeline.push({ status, at: nowIso(), by, note });
    this.orders.save(o);
    const text: Record<string, [string, string]> = {
      Accepted: ['Booking accepted', `${o.partnerName} accepted booking ${o.id}.`],
      PaymentPending: ['Complete your payment', `Pay ₹${o.total} so ${o.partnerName} can start.`],
      Paid: ['Payment received', `₹${o.total} for booking ${o.id}.`],
      Processing: ['Work started', `${o.partnerName} started on booking ${o.id}.`],
      OutForDelivery: ['On the way', `Booking ${o.id}. Share the OTP only when you receive it.`],
      Completed: ['Completed', `Booking ${o.id} is done. Please rate it.`],
      Cancelled: ['Booking cancelled', `Booking ${o.id}. ${note ?? ''}`],
    };
    const m = text[status];
    if (m && !(status === 'Paid' && o.paymentMethod === 'cod')) this.notify(`customer:${o.customerId}`, { type: 'order', categoryId: o.categoryId, title: m[0], body: m[1], orderId: o.id, status }, ['PaymentPending', 'OutForDelivery', 'Cancelled'].includes(status) ? o.customerPhone : undefined);
    if (by !== 'partner' && status !== 'PaymentPending') {
      const titles: Record<string, string> = { Received: 'New booking from your quote', Paid: 'Customer paid. Start now', OutForDelivery: 'Rider picked up the parcel', Completed: 'Delivered', Cancelled: 'Order cancelled', Closed: 'Customer rated your work' };
      if (titles[status]) this.notify(`partner:${o.partnerId}`, { type: 'order', categoryId: o.categoryId, title: titles[status], body: `Order ${o.id}, ${o.items[0].name}`, link: `/orders?open=${o.id}`, orderId: o.id }, ['Received', 'Paid'].includes(status) ? this.partners.get(o.partnerId)?.phone : undefined);
    }
  }

  commissionFor(categoryId: string, subtotal: number) {
    const s = this.settings;
    return Math.round((subtotal * (s.commissionByCategory[categoryId] ?? s.commissionPercent)) / 100);
  }

  completeOrder(o: T.Order, by: T.By, note?: string) {
    this.moveOrder(o, 'Completed', by, note);
    const job = o.jobId ? this.jobs.get(o.jobId) : undefined;
    const viaRider = job?.status === 'Delivered';
    // The partner keeps the delivery fee only when it delivered itself.
    const earned = o.total - (viaRider ? o.deliveryFee : 0);
    const autozoHasMoney = o.paymentMethod !== 'cod' || viaRider;
    if (!o.settled) {
      const p = this.partners.need(o.partnerId);
      this.addToSettlement(AUTOZO, 'partner', p.id, p.name, o.id, (autozoHasMoney ? earned : 0) - o.commission, o.commission);
      o.settled = true;
    }
    if (o.paymentMethod === 'cod') { o.paid = true; this.payments.insert({ id: this.sql.nextId('PM', 100001), tenant: AUTOZO, source: 'market', orderId: o.id, customerName: o.customerName, amount: o.total, method: 'cod', gateway: 'Cash', account: 'cash', status: 'Success', at: nowIso() }); }
    this.orders.save(o);
  }

  /** Keeps the partner's stock list right: a sold part leaves it, matched by part number. */
  takeStock(o: T.Order) {
    o.taken = [];
    for (const l of o.items) {
      const it = l.partNumber ? this.items.find({ owner: `partner:${o.partnerId}` }).find((x) => x.stock && x.partNumber?.toUpperCase() === l.partNumber!.toUpperCase()) : undefined;
      if (!it?.stock) continue;
      const qty = Math.min(it.stock, l.qty); it.stock -= qty; this.items.save(it); o.taken.push({ itemId: it.id, qty });
    }
  }

  cancelOrder(o: T.Order, by: T.By, reason: string) {
    if (['OutForDelivery', 'Completed', 'Closed', 'Cancelled'].includes(o.status)) throw new AppError('This order can no longer be cancelled');
    this.cancelJob(o.jobId, reason);
    for (const t of o.taken ?? []) { const it = this.items.get(t.itemId); if (it?.stock !== undefined) { it.stock += t.qty; this.items.save(it); } }
    o.taken = undefined;
    this.moveOrder(o, 'Cancelled', by, reason);
    if (o.paid) this.askRefund('market', o.id, `Cancelled by ${by}: ${reason}`, by);
  }

  /* ------------------------------ settlements ------------------------------ */

  addToSettlement(payer: string, payee: T.Settlement['payee'], payeeId: string, payeeName: string, orderId: string, amount: number, commission = 0) {
    const open = this.settlements.find({ payeeId, status: 'Pending' }).find((s) => s.payer === payer && s.payee === payee);
    if (open) {
      open.amount += amount; open.commission += commission; open.orderIds.push(orderId);
      this.settlements.save(open);
    } else {
      this.settlements.insert({ id: this.sql.nextId('ST'), payer, payee, payeeId, payeeName, orderIds: [orderId], amount, commission, status: 'Pending', dueOn: inMins(this.settings.settleAfterDays * 1440) });
    }
  }

  /** Records a transfer that was really made. Needs the bank's own reference number; nothing here moves money. */
  settle(ctx: Ctx, id: string, reference: string, payer: string) {
    const s = this.settlements.need(id, 'Settlement');
    if (s.payer !== payer) throw new AppError('Settlement not found', 404);
    if (s.status === 'Settled') throw new AppError('Already settled');
    if (s.amount < 0) throw new AppError('This account owes more than it earned. It will adjust with the next orders.');
    const ref = reference.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(ref)) throw new AppError('Enter the bank reference (UTR) of the transfer, 8 to 30 letters and digits');
    if (this.settlements.find({ status: 'Settled' }).some((x) => x.reference === ref)) throw new AppError('This bank reference is already used on another settlement');
    const who = s.payee === 'partner' ? this.partners.get(s.payeeId) : s.payee === 'rider' ? this.riders.get(s.payeeId) : this.stores.get(s.payeeId);
    if (payer === AUTOZO && !who?.bank.verified) throw new AppError('Check and approve the bank account first');
    Object.assign(s, { status: 'Settled', reference: ref, settledAt: nowIso(), settledBy: ctx.name });
    this.settlements.save(s);
    this.log(ctx, 'settlement.paid', `${s.payee}:${s.payeeId}`, `₹${s.amount} ${ref}`);
    this.notify(`${s.payee}:${s.payeeId}`, { type: 'payout', title: `₹${s.amount} paid to your bank`, body: `Bank reference ${ref}`, link: '/earnings' }, who && 'phone' in who ? who.phone : (who as T.Store | undefined)?.ownerPhone);
  }

  /* ------------------------------ rider jobs ------------------------------ */

  riderFee(tripKm: number) { const s = this.settings; return Math.round(s.riderPayPerDelivery + s.riderPayPerKm * tripKm); }

  createJob(j: Pick<T.Job, 'source' | 'orderId' | 'tenant' | 'ownerId' | 'categoryId' | 'items' | 'forVehicle' | 'pickup' | 'drop' | 'tripKm' | 'paymentMethod' | 'codAmount' | 'oldBatteryPickup'>, own?: { riderId: string; fee: number }): T.Job {
    const at = nowIso();
    const job = this.jobs.insert({
      ...j, id: this.sql.nextId('DL', 5001), fee: own?.fee ?? this.riderFee(j.tripKm), feePaidBy: own ? 'business' : 'autozo', cashCollected: false, otpChecked: false, oldBatteryPicked: false,
      status: 'Offered', onlyRiderId: own?.riderId, declinedBy: [], timeline: [{ status: 'Offered', at, by: 'system' }], offeredAt: at,
    });
    this.offer(job);
    return job;
  }

  /** Riders who may see this job: verified, online, free of a block, and close enough to the shop. */
  ridersFor(job: T.Job) {
    if (job.onlyRiderId) return this.riders.find({ id: job.onlyRiderId });
    return this.riders.find({ tenant: AUTOZO, verification: 'Verified' }).filter((r) => r.online && r.status === 'Active' && !job.declinedBy.includes(r.id) && km(riderPoint(r), job.pickup) <= r.serviceRadiusKm);
  }
  offer(job: T.Job) {
    const list = this.ridersFor(job);
    for (const r of list) this.notify(`rider:${r.id}`, { type: 'job', title: `New delivery ₹${job.fee}`, body: `${job.pickup.name} to ${job.drop.area}, ${job.tripKm} km`, link: '/jobs' }, r.phone);
    if (!list.length) this.notifyAdmin({ type: 'job', title: 'No rider is free', body: `Delivery ${job.id} for order ${job.orderId} near ${job.pickup.area} ${job.pickup.pincode}`, orderId: job.orderId, link: '/orders' });
  }

  cancelJob(id: string | undefined, reason: string) {
    const j = this.jobs.get(id);
    if (!j || ['Delivered', 'Returned', 'Cancelled'].includes(j.status)) return;
    j.status = 'Cancelled'; j.timeline.push({ status: 'Cancelled', at: nowIso(), by: 'system', note: reason });
    this.jobs.save(j);
    if (j.riderId) this.notify(`rider:${j.riderId}`, { type: 'job', title: `Delivery ${j.id} cancelled`, body: reason, link: '/jobs' }, this.riders.get(j.riderId)?.phone);
  }

  /**
   * Same check for rider, partner and store. `left` is how many tries remain. Five wrong tries lock the order,
   * even for the right code, until support opens it (unlockOtp); support is told the moment it locks.
   */
  checkOtp(source: 'market' | 'store', orderId: string, code: string): { ok: boolean; left: number } {
    const o = source === 'market' ? this.orders.need(orderId, 'Order') : this.storeOrders.need(orderId, 'Order');
    if (o.otpTries >= OTP_TRIES) throw new AppError('Too many wrong OTPs, so this order is locked and even the right OTP is not taken. Contact support to open it.', 429);
    const good = !!o.deliveryOtp && o.deliveryOtp === code.trim();
    if (!good) o.otpTries++;
    else if (source === 'market') (o as T.Order).otpChecked = true;
    if (source === 'market') this.orders.save(o as T.Order); else this.storeOrders.save(o as T.StoreOrder);
    const left = OTP_TRIES - o.otpTries;
    if (!left) this.notifyAdmin({ type: 'order', title: `Order ${o.id} is locked`, body: 'The completion OTP was wrong 5 times. Talk to the customer, then unlock the OTP.', orderId: o.id, link: source === 'market' ? `/orders?open=${o.id}` : '/white-label' });
    return { ok: good, left };
  }

  /** After support has spoken to the customer. Whoever hands over the order hears that the OTP can be tried again. */
  unlockOtp(orderId: string) {
    const again = { type: 'order', title: `Order ${orderId} is open again`, body: 'Ask the customer for the OTP and enter it once more.', orderId };
    const m = this.orders.get(orderId); const o = m ?? this.storeOrders.need(orderId, 'Order');
    o.otpTries = 0;
    if (m) this.orders.save(m); else this.storeOrders.save(o as T.StoreOrder);
    const j = this.jobs.get(o.jobId);
    if (j?.riderId) this.notify(`rider:${j.riderId}`, { ...again, link: `/jobs/${j.id}` });
    else this.notify(m ? `partner:${m.partnerId}` : `store:${(o as T.StoreOrder).storeId}`, { ...again, link: `/orders?open=${orderId}` });
  }

  /** Rider progress moves the order, so shop and customer see the same thing. */
  jobMoved(j: T.Job, rider: T.Rider) {
    if (j.source === 'market') {
      const o = this.orders.need(j.orderId);
      if (j.status === 'Accepted') {
        o.riderId = rider.id; o.timeline.push({ status: o.status, at: nowIso(), by: 'rider', note: `Rider ${rider.name} is coming to the shop` }); this.orders.save(o);
        this.notify(`partner:${o.partnerId}`, { type: 'order', title: 'Rider assigned', body: `${rider.name} is coming for order ${o.id}`, link: `/orders?open=${o.id}`, orderId: o.id });
      } else if (j.status === 'PickedUp') this.moveOrder(o, 'OutForDelivery', 'rider', `${rider.name} picked up the parcel`);
      else if (j.status === 'Delivered') { if (j.oldBatteryPicked) o.oldBatteryPicked = true; this.completeOrder(o, 'rider', 'Delivery OTP matched'); }
      else if (j.status === 'Returned') {
        o.jobId = undefined; o.riderId = undefined;
        this.moveOrder(o, 'Processing', 'rider', `Not delivered: ${j.returnReason}. Parcel is back at the shop`);
      }
      return;
    }
    const o = this.storeOrders.need(j.orderId);
    const s = this.stores.need(o.storeId);
    if (j.status === 'Accepted') {
      o.rider = { name: rider.name, phone: rider.phone, paidBy: j.feePaidBy, fee: j.fee };
      o.timeline.push({ step: o.step, at: nowIso(), note: `Rider ${rider.name} assigned` }); this.storeOrders.save(o);
      this.notify(`store:${s.id}`, { type: 'order', title: 'Rider assigned', body: `${rider.name} for order #${o.id}`, link: `/orders?open=${o.id}`, orderId: o.id });
    } else if (j.status === 'PickedUp') this.moveStoreOrder(o, 3, `${rider.name} picked up the parcel`);
    else if (j.status === 'Delivered') this.completeStoreOrder(o, 'OTP matched');
    else if (j.status === 'Returned') {
      o.jobId = undefined; o.rider = undefined;
      this.moveStoreOrder(o, 2, `Not delivered: ${j.returnReason}. Parcel is back at the store`);
      this.notifyStore(s, { type: 'order', title: `Order #${o.id} came back`, body: j.returnReason ?? '', link: `/orders?open=${o.id}`, orderId: o.id });
    }
  }

  /* ------------------------------ white label orders ------------------------------ */

  readonly STEPS: Record<T.Flow, string[]> = {
    delivery: ['Order placed', 'Accepted', 'Packed', 'Out for delivery', 'Delivered'],
    service: ['Booked', 'Confirmed', 'Work started', 'Ready', 'Completed'],
    rto: ['Applied', 'Documents checked', 'Filed at RTO', 'Completed'],
  };

  moveStoreOrder(o: T.StoreOrder, step: number, note?: string) {
    o.step = step;
    o.timeline.push({ step, at: nowIso(), note });
    this.storeOrders.save(o);
    const s = this.stores.need(o.storeId);
    this.notify(`customer:${o.customerId}`, { type: 'order', title: `${s.name}: ${this.STEPS[o.flow][step]}`, body: `Order #${o.id}${note ? `. ${note}` : ''}`, orderId: o.id }, step === 1 || step >= 3 ? o.customer.phone : undefined);
  }

  completeStoreOrder(o: T.StoreOrder, note?: string) {
    this.moveStoreOrder(o, this.STEPS[o.flow].length - 1, note);
    if (o.settled) return;
    const s = this.stores.need(o.storeId);
    const job = this.jobs.get(o.jobId);
    const autozoRider = job?.status === 'Delivered' && job.feePaidBy === 'autozo';
    const riderFee = autozoRider ? job.fee : 0;
    const autozoHasMoney = o.payment === 'online' ? o.gatewayMode === 'autozo' : !!autozoRider;
    if (autozoHasMoney) this.addToSettlement(AUTOZO, 'store', s.id, s.name, o.id, o.total - o.commission - riderFee, o.commission);
    else {
      if (o.commission) this.addDue(s.id, 'commission', o.commission, `Platform fee, order #${o.id}`, o.id);
      if (riderFee) this.addDue(s.id, 'rider', riderFee, `änshpäth rider, order #${o.id}`, o.id);
    }
    if (o.payment === 'cod') { o.paid = true; this.payments.insert({ id: this.sql.nextId('PM', 100001), tenant: s.id, source: 'store', orderId: o.id, customerName: o.customer.name, amount: o.total, method: 'cod', gateway: 'Cash', account: 'cash', status: 'Success', at: nowIso() }); }
    o.settled = true;
    this.storeOrders.save(o);
  }

  addDue(storeId: string, type: T.Due['type'], amount: number, note: string, orderId?: string) {
    if (amount > 0) this.dues.insert({ id: this.sql.nextId('DU'), storeId, type, amount, orderId, note, status: 'Due', at: nowIso() });
  }

  cancelStoreOrder(o: T.StoreOrder, reason: string, by: string) {
    if (o.cancelled || o.step >= (o.flow === 'delivery' ? 3 : this.STEPS[o.flow].length - 1)) throw new AppError('This order can no longer be cancelled');
    this.cancelJob(o.jobId, reason);
    o.cancelled = true;
    o.timeline.push({ step: o.step, at: nowIso(), note: `Cancelled: ${reason}` });
    this.storeOrders.save(o);
    for (const l of o.lines) {
      const it = l.exchange ? undefined : this.items.get(l.itemId);
      if (it?.stock !== undefined) { it.stock += l.qty; this.items.save(it); }
    }
    const s = this.stores.need(o.storeId);
    if (o.paid) this.askRefund('store', o.id, `Cancelled by ${by}: ${reason}`, by);
    if (by === 'customer') this.notifyStore(s, { type: 'order', title: `Order #${o.id} cancelled`, body: reason, link: `/orders?open=${o.id}`, orderId: o.id });
    else this.notify(`customer:${o.customerId}`, { type: 'order', title: `${s.name} cancelled order #${o.id}`, body: reason, orderId: o.id }, o.customer.phone);
  }

  /* ------------------------------ background work ------------------------------ */

  /** Runs every 30 seconds. Each part looks only at records whose time has come. */
  async tick() {
    const now = nowIso();
    this.sql.tx(() => {
      for (const q of this.inquiries.find({ status: ['Sent', 'Quoted'] })) {
        if (q.expiresAt <= now) {
          q.status = 'Expired'; this.inquiries.save(q);
          for (const l of this.leads.find({ inquiryId: q.id, status: ['New', 'Quoted'] })) { l.status = 'Expired'; this.leads.save(l); }
        } else if (q.status === 'Quoted' && !q.abandonedAt) {
          // Customer saw quotes but did not book: tell the vendors so they can follow up.
          const quoted = this.leads.find({ inquiryId: q.id, status: 'Quoted' });
          if (quoted.length && quoted.every((l) => l.quote!.sentAt < inMins(-45))) this.markAbandoned(q);
        }
      }
      for (const j of this.jobs.find({ status: 'Offered' })) {
        const last = j.timeline.at(-1)!;
        if (last.at < inMins(-10) && j.timeline.filter((t) => t.status === 'Offered').length < 6) {
          j.declinedBy = []; j.timeline.push({ status: 'Offered', at: now, by: 'system', note: 'Offered again' }); this.jobs.save(j); this.offer(j);
        }
      }
      for (const s of this.stores.find({ status: 'Live' })) {
        const plan = this.plans.get(s.subscription.planId);
        if (plan && s.subscription.renewsAt && s.subscription.renewsAt <= now) {
          this.addDue(s.id, 'subscription', plan.price, `${plan.name}, ${plan.months} month${plan.months > 1 ? 's' : ''}`);
          const next = new Date(s.subscription.renewsAt); next.setMonth(next.getMonth() + plan.months);
          s.subscription = { ...s.subscription, renewsAt: next.toISOString(), status: 'Due' };
          this.stores.save(s);
          this.notifyStore(s, { type: 'payout', title: `Subscription ₹${plan.price} is due`, body: plan.name, link: '/reports' });
        }
      }
    });
    this.flush();
    for (const p of this.payments.find({ status: 'Pending' }, { limit: 50 })) {
      if (p.linkId && p.at > inMins(-2 * 1440)) await this.checkPayment(p.orderId).catch((e) => console.error('payment check', p.id, e.message));
    }
  }

  markAbandoned(q: T.Inquiry) {
    if (q.abandonedAt || q.status === 'Booked') return;
    q.abandonedAt = nowIso(); this.inquiries.save(q);
    for (const l of this.leads.find({ inquiryId: q.id, status: 'Quoted' })) {
      this.notify(`partner:${l.partnerId}`, { type: 'request', categoryId: q.categoryId, title: 'Customer has not booked yet', body: `${q.customerName}, ${q.items[0]?.name ?? 'request'}. You can send a better quote.`, link: `/requests?open=${l.id}` }, this.partners.get(l.partnerId)?.phone);
    }
  }

  /** Used by tests and by a clean shutdown. */
  close() { this.sql.raw.close(); }
  wipeFile(id: string) { fs.rmSync(this.filePath(id), { force: true }); }
}

export const riderPoint = (r: T.Rider): Point => (r.at && r.at.at > inMins(-30) ? r.at : r);
export const isPast = (o: T.Order, s: (typeof ORDER_FLOW)[number]) => ORDER_FLOW.indexOf(o.status as never) >= ORDER_FLOW.indexOf(s);
