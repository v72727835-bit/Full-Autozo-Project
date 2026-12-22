import { z } from 'zod';
import { act, Actions, bankInput, id, pincode, point, text } from './actions';
import { App, AUTOZO, Ctx, riderPoint } from './app';
import { emptyBank, newBank, putDoc, rating, readAlerts, RIDER_DOCS, sendChat, showAlerts, showBank, showChats, showDocs } from './common';
import { AppError, inMins, nowIso } from './db';
import { km } from './geo';
import type * as T from './types';
import { JOB_FLOW } from './types';

export const isActiveJob = (j: T.Job) => ['Accepted', 'AtPickup', 'PickedUp', 'AtDrop'].includes(j.status);

export function showRider(app: App, r: T.Rider) {
  const { ratingSum: _a, lat: _b, lng: _c, at: _d, ...rest } = r;
  return { ...rest, rating: rating(r), bank: showBank(r.bank), documents: showDocs(app, r.documents) };
}

/** Before a rider accepts, the job shows areas only: no names, phones or full address of the customer. */
function showJob(app: App, j: T.Job, r: T.Rider) {
  const mine = j.riderId === r.id;
  const { declinedBy: _d, onlyRiderId: _o, tenant: _t, ownerId, ...rest } = j;
  const drop = mine && (isActiveJob(j)) ? j.drop : { ...j.drop, name: mine ? j.drop.name : 'Customer', phone: '', address: mine ? j.drop.address : '', lat: 0, lng: 0 };
  return {
    ...rest, partnerId: ownerId, drop, pickup: mine ? j.pickup : { ...j.pickup, phone: '' }, deliveryOtp: '', toPickupKm: km(riderPoint(r), j.pickup),
    offerExpiresAt: new Date(new Date(j.timeline.filter((t) => t.status === 'Offered').at(-1)!.at).getTime() + 600_000).toISOString(),
    timeline: j.timeline.filter((t) => t.status !== 'Offered' || !mine),
  };
}

export function riderState(app: App, c: Ctx) {
  const r = app.riders.need(c.id, 'Rider');
  const mine = app.jobs.find({ riderId: r.id }, { limit: 500 });
  const canSee = r.verification === 'Verified' && r.status === 'Active' && r.online;
  const offers = canSee ? app.jobs.find({ status: 'Offered' }).filter((j) => (j.onlyRiderId ? j.onlyRiderId === r.id : r.tenant === AUTOZO && !j.declinedBy.includes(r.id) && km(riderPoint(r), j.pickup) <= r.serviceRadiusKm)) : [];
  return {
    rider: showRider(app, r), jobs: [...offers, ...mine].map((j) => showJob(app, j, r)), alerts: showAlerts(app, c.address), conversations: showChats(app, c.address),
    settlements: app.settlements.find({ payeeId: r.id }).map((s) => ({ id: s.id, jobIds: s.orderIds, amount: s.amount, status: s.status, dueOn: s.dueOn, settledAt: s.settledAt, reference: s.reference })),
  };
}

export const riderRegister = z.object({
  name: text(80, 3), vehicleType: text(30), vehicleModel: text(60), plate: text(20, 4), baseArea: z.string().trim().max(80).default(''), city: z.string().trim().max(60).default(''), pincode,
  serviceRadiusKm: z.number(), documents: z.record(z.string().max(80)).default({}), bank: bankInput, at: point.optional(),
});

export function registerRider(app: App, address: string, mobile: string, f: z.output<typeof riderRegister>) {
  if (app.riders.one({ phone: mobile })) throw new AppError('This mobile number already has a rider account');
  const documents = RIDER_DOCS();
  for (const [k, fileId] of Object.entries(f.documents)) if (fileId) putDoc(app, documents, k, fileId, address);
  const r = insertRider(app, AUTOZO, { name: f.name, phone: mobile, vehicle: { type: f.vehicleType, model: f.vehicleModel, plate: f.plate.toUpperCase() }, pincode: f.pincode, baseArea: f.baseArea, city: f.city, km: f.serviceRadiusKm, at: f.at });
  r.documents = documents; r.bank = newBank(app, f.bank); app.riders.save(r);
  app.notifyAdmin({ type: 'approval', title: 'New rider to verify', body: `${r.name}, ${r.city}`, link: '/riders' });
  return r;
}

export function insertRider(app: App, tenant: string, f: { name: string; phone: string; vehicle: T.Rider['vehicle']; pincode: string; baseArea?: string; city?: string; km: number; at?: { lat: number; lng: number } }, verification: T.Verification = 'Pending') {
  if (app.riders.one({ phone: f.phone })) throw new AppError('This mobile number already has a rider account');
  const place = app.place(f.pincode);
  const r = app.riders.insert({
    id: app.sql.nextId('RD'), tenant, name: f.name, phone: f.phone, vehicle: f.vehicle, city: f.city || place.city, pincode: f.pincode, baseArea: f.baseArea || place.city, lat: f.at?.lat ?? place.lat, lng: f.at?.lng ?? place.lng,
    serviceRadiusKm: app.radius(f.km), verification, status: 'Active', online: false, documents: RIDER_DOCS(), bank: emptyBank(f.name), joinedAt: nowIso(), ratingSum: 0, ratingCount: 0, cashInHand: 0,
  });
  app.supportChat(`rider:${r.id}`, r.name);
  return r;
}

/** The rider took the job, or support gave it to them after a phone call. */
export function acceptJob(app: App, j: T.Job, r: T.Rider, by: string, note: string) {
  const address = `rider:${r.id}`;
  j.riderId = r.id; j.status = 'Accepted'; j.timeline.push({ status: 'Accepted', at: nowIso(), by, note }); app.jobs.save(j);
  app.chat(`job:${j.id}:${r.id}:customer`, { [`customer:${customerOf(app, j)}`]: j.drop.name, [address]: r.name }, { jobId: j.id, orderId: j.orderId, tenant: j.tenant });
  app.chat(`job:${j.id}:${r.id}:shop`, { [j.source === 'market' ? `partner:${j.ownerId}` : `store:${j.ownerId}`]: j.pickup.name, [address]: r.name }, { jobId: j.id, orderId: j.orderId, tenant: j.tenant });
  app.jobMoved(j, r);
}

export function riderActions(app: App): Actions {
  const me = (c: Ctx) => app.riders.need(c.id, 'Rider');
  const mine = (c: Ctx, x: string) => { const j = app.jobs.need(x, 'Delivery'); if (j.riderId !== c.id) throw new AppError('Delivery not found', 404); return j; };
  const push = (j: T.Job, status: T.JobStatus, note: string) => { j.status = status; j.timeline.push({ status, at: nowIso(), by: 'rider', note }); app.jobs.save(j); };

  return {
    setOnline: act(z.object({ v: z.boolean() }), (c, i) => { const r = me(c); if (i.v && (r.verification !== 'Verified' || r.status !== 'Active')) throw new AppError('Your documents are still being checked', 403); r.online = i.v; app.riders.save(r); }),
    setRadius: act(z.object({ km: z.number() }), (c, i) => { const r = me(c); r.serviceRadiusKm = app.radius(i.km); app.riders.save(r); }),
    setLocation: act(point, (c, i) => { const r = me(c); r.at = { ...i, at: nowIso() }; app.riders.save(r); }),
    updateVehicle: act(z.object({ type: text(30), model: text(60), plate: text(20, 4) }), (c, i) => { const r = me(c); r.vehicle = { ...i, plate: i.plate.toUpperCase() }; app.riders.save(r); }),
    uploadDocument: act(z.object({ id, fileId: id }), (c, i) => {
      const r = me(c); putDoc(app, r.documents, i.id, i.fileId, c.address); if (r.verification === 'Rejected') r.verification = 'Pending'; app.riders.save(r);
      app.notifyAdmin({ type: 'approval', title: 'Rider document to check', body: r.name, link: '/riders' });
    }),
    updateBank: act(bankInput, (c, i) => { const r = me(c); r.bank = newBank(app, i); app.riders.save(r); app.notifyAdmin({ type: 'approval', title: 'Rider bank account to check', body: r.name, link: '/riders' }); }),
    setBankAutoUpdate: act(z.object({ v: z.boolean() }), (c, i) => { const r = me(c); r.bank.autoUpdate = i.v; app.riders.save(r); }),

    acceptOffer: act(z.object({ id }), (c, i) => {
      const r = me(c);
      if (r.verification !== 'Verified' || r.status !== 'Active' || !r.online) throw new AppError('Go online first');
      if (app.jobs.find({ riderId: r.id }).some(isActiveJob)) throw new AppError('Finish your current delivery first.');
      const j = app.jobs.need(i.id, 'Delivery');
      if (j.status !== 'Offered') throw new AppError('Another rider took this delivery');
      if (j.onlyRiderId ? j.onlyRiderId !== r.id : r.tenant !== AUTOZO || km(riderPoint(r), j.pickup) > r.serviceRadiusKm) throw new AppError('Delivery not found', 404);
      acceptJob(app, j, r, 'rider', 'You accepted. The shop knows you are coming');
    }),
    declineOffer: act(z.object({ id, reason: text(200) }), (c, i) => {
      const j = app.jobs.need(i.id, 'Delivery'); if (j.status !== 'Offered') return;
      if (j.onlyRiderId === c.id) {
        j.status = 'Cancelled'; j.timeline.push({ status: 'Cancelled', at: nowIso(), by: 'rider', note: i.reason }); app.jobs.save(j);
        app.notify(`store:${j.ownerId}`, { type: 'order', title: 'Your rider said no', body: `Order #${j.orderId}: ${i.reason}. Pick another rider.`, link: `/orders?open=${j.orderId}`, orderId: j.orderId });
        return;
      }
      if (!j.declinedBy.includes(c.id)) j.declinedBy.push(c.id); app.jobs.save(j);
    }),
    advanceJob: act(z.object({ id }), (c, i) => {
      const j = mine(c, i.id); const at = JOB_FLOW.indexOf(j.status as never);
      if (at < 0 || at >= JOB_FLOW.length - 1) throw new AppError('This delivery has no next step');
      if (j.status === 'AtDrop') {
        if (!j.otpChecked) throw new AppError('Enter the delivery OTP from the customer');
        if (j.codAmount && !j.cashCollected) throw new AppError(`Collect ₹${j.codAmount} cash`);
        if (j.oldBatteryPickup && !j.oldBatteryPicked) throw new AppError('Take the old battery from the customer');
      }
      const next = JOB_FLOW[at + 1];
      const note = { AtPickup: 'Reached the shop', PickedUp: 'Parcel picked up', AtDrop: 'Reached the customer', Delivered: 'Delivery OTP matched' }[next as string]!;
      if (next === 'Delivered') j.deliveredAt = nowIso();
      push(j, next, note);
      const r = me(c);
      if (next === 'AtDrop') app.notify(`customer:${customerOf(app, j)}`, { type: 'order', title: 'Rider is at your door', body: `${r.name}, order ${j.orderId}`, orderId: j.orderId, status: 'OutForDelivery' });
      if (next === 'Delivered') {
        if (j.codAmount) { r.cashInHand += j.codAmount; app.riders.save(r); }
        app.addToSettlement(j.feePaidBy === 'business' ? j.tenant : AUTOZO, 'rider', r.id, r.name, j.id, j.fee);
        app.notify(c.address, { type: 'delivery', title: `Delivered ${j.orderId}`, body: `₹${j.fee} added to your next payout.`, link: `/jobs/${j.id}` });
      }
      app.jobMoved(j, r);
    }),
    checkDeliveryOtp: act(z.object({ id, code: z.string().max(10) }), (c, i) => {
      const j = mine(c, i.id); if (j.status !== 'AtDrop') throw new AppError('Enter the OTP when you are with the customer');
      const ok = app.checkOtp(j.source, j.orderId, i.code);
      if (ok) { j.otpChecked = true; app.jobs.save(j); }
      return { ok };
    }),
    setCashCollected: act(z.object({ id, v: z.boolean() }), (c, i) => { const j = mine(c, i.id); if (j.status !== 'AtDrop') throw new AppError('Take cash at the door'); j.cashCollected = i.v; app.jobs.save(j); }),
    setOldBatteryPicked: act(z.object({ id, v: z.boolean() }), (c, i) => { const j = mine(c, i.id); if (!isActiveJob(j)) throw new AppError('This delivery is closed'); j.oldBatteryPicked = i.v; app.jobs.save(j); }),
    returnJob: act(z.object({ id, reason: text(200) }), (c, i) => {
      const j = mine(c, i.id); if (!['PickedUp', 'AtDrop'].includes(j.status)) throw new AppError('Only a picked up parcel can be returned');
      j.returnReason = i.reason; push(j, 'Returned', `Could not deliver: ${i.reason}. Parcel back to the shop`); app.jobMoved(j, me(c));
      app.notifyAdmin({ type: 'job', title: 'Parcel returned', body: `${j.orderId}: ${i.reason}`, orderId: j.orderId, link: '/orders' });
    }),
    releaseJob: act(z.object({ id, reason: text(200) }), (c, i) => {
      const j = mine(c, i.id); if (!['Accepted', 'AtPickup'].includes(j.status)) throw new AppError('The parcel is already with you');
      j.riderId = undefined; j.declinedBy.push(c.id); j.status = 'Offered'; j.timeline.push({ status: 'Offered', at: nowIso(), by: 'rider', note: `Handed back: ${i.reason}` }); app.jobs.save(j);
      if (j.source === 'market') { const o = app.orders.need(j.orderId); o.riderId = undefined; app.orders.save(o); } else { const o = app.storeOrders.need(j.orderId); o.rider = undefined; app.storeOrders.save(o); }
      if (!j.onlyRiderId) app.offer(j);
      else app.notify(`store:${j.ownerId}`, { type: 'order', title: 'Rider handed the job back', body: `Order #${j.orderId}: ${i.reason}`, link: `/orders?open=${j.orderId}`, orderId: j.orderId });
    }),

    markAlertRead: act(z.object({ id: z.string().max(80).optional() }), (c, i) => readAlerts(app, c.address, i.id)),
    sendMessage: act(z.object({ id, text: text(2000) }), (c, i) => sendChat(app, c, i.id, i.text)),
    markConversationRead: act(z.object({ id }), (c, i) => app.readChat(i.id, c.address)),
  };
}

const customerOf = (app: App, j: T.Job) => (j.source === 'market' ? app.orders.need(j.orderId) : app.storeOrders.need(j.orderId)).customerId;
export const livePoint = (r?: T.Rider) => (r?.at && r.at.at > inMins(-10) ? { lat: r.at.lat, lng: r.at.lng, at: r.at.at } : undefined);
