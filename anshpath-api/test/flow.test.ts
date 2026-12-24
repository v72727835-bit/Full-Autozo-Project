import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { App } from '../src/app';
import { verifyOtp } from '../src/auth';
import { makeHttp } from '../src/http';

/* A whole server on a throwaway database. Only the outside services (gateway, Firebase) are replaced. */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anshpath-')); fs.mkdirSync(path.join(dir, 'files'));
const FIREBASE = { apiKey: 'AIza-test-key-for-the-project', authDomain: 'demo.firebaseapp.com', projectId: 'demo-project', appId: '1:1:web:abc' }; const authorizedDomains = ['localhost'];
const links = new Map<string, { amount: number; paid: boolean; auth: string }>(); const refunds: { auth: string; amount: number }[] = [];
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const outside = (async (url: string, init: RequestInit = {}) => {
  const auth = String((init.headers as Record<string, string>)?.Authorization ?? ''); const body = init.body && String(init.body).startsWith('{') ? JSON.parse(String(init.body)) : {};
  if (url.includes('identitytoolkit.googleapis.com')) {
    const q = new URL(url); if (q.searchParams.get('key') !== FIREBASE.apiKey) return reply({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400);
    if (q.pathname.endsWith('/projects')) return reply({ projectId: '1', authorizedDomains });
    // A session is "s-<number>" here, and the right code is 482913.
    if (body.code !== '482913') return reply({ error: { message: 'INVALID_CODE' } }, 400);
    return reply({ idToken: 't', phoneNumber: `+91${body.sessionInfo.slice(2)}` });
  }
  if (url.includes('razorpay.com')) {
    if (atob(auth.slice(6)).endsWith(':wrong-secret')) return reply({}, 401);
    if (url.endsWith('/payments?count=1')) return reply({ items: [] });
    if (url.endsWith('/payment_links')) { const id = `plink_${links.size + 1}`; links.set(id, { amount: body.amount, paid: false, auth }); return reply({ id, short_url: `https://rzp.io/${id}` }); }
    if (url.endsWith('/refund')) { refunds.push({ auth, amount: body.amount }); return reply({ id: `rfnd_${refunds.length}` }); }
    const l = links.get(url.split('/').pop()!)!; assert.equal(l.auth, auth, 'a link is checked with the same keys that made it');
    return reply({ status: l.paid ? 'paid' : 'created', amount_paid: l.paid ? l.amount : 0, payments: l.paid ? [{ payment_id: 'pay_1', method: 'upi' }] : null });
  }
  throw new Error(`unexpected call ${url}`);
}) as unknown as typeof fetch;

const app = new App({ port: 0, dataDir: dir, secret: 's'.repeat(40), setupCode: 'setup-code-77', publicUrl: 'https://example.test', baseDomain: 'example.test' }, 'data', outside);
let server: Server; let base = '';
before(async () => { server = makeHttp(app).listen(0); await new Promise((r) => server.once('listening', r)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`; });
after(() => { server.close(); app.close(); fs.rmSync(dir, { recursive: true, force: true }); });

async function call(url: string, token = '', body?: unknown) {
  const r = await fetch(`${base}${url}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: (await r.json()) as any };
}
async function ok(url: string, token = '', body?: unknown) { const r = await call(url, token, body); assert.equal(r.status, 200, `${url}: ${JSON.stringify(r.json).slice(0, 300)}`); return r.json; }
const no = async (url: string, token: string, body: unknown, match: RegExp, status?: number) => { const r = await call(url, token, body); assert.ok(r.status >= 400, `${url} should fail`); assert.match(r.json.message, match); if (status) assert.equal(r.status, status); };
async function login(panel: string, phone: string, extra: object = {}) { await ok(`/${panel}/auth/otp`, '', { phone, ...extra }); return (await ok(`/${panel}/auth/verify`, '', { phone, code: '482913', session: `s-${phone}`, ...extra })).token as string; }
const PDF = Buffer.from('%PDF-1.4 test'); const PNG = Buffer.from('\x89PNG\r\n\x1a\n test', 'latin1'); const MP4 = Buffer.from('\0\0\0\x18ftypisom', 'latin1');
async function upload(panel: string, token: string, data = PDF) { const r = await fetch(`${base}/files?panel=${panel}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'x-file-name': 'a%20file.pdf' }, body: data }); return (await r.json()) as any; }
const BANK = { holder: 'Test Owner', bank: 'SBI', account: '123456789012', ifsc: 'SBIN0001234' };
const HERE = { lat: 25.31, lng: 83.01 }; const NEAR = { lat: 25.33, lng: 83.02 }; const CAR = { brand: 'Tata', model: 'Nexon', variant: 'Pure', year: 2021, fuel: 'Petrol' };

let admin = ''; let partner = ''; let rider = ''; let customer = '';

test('admin: first login needs the server code, then never again', async () => {
  const f = { name: 'Owner', email: 'o@example.test', password: 'a long password' };
  await no('/admin/auth/setup', '', { ...f, code: 'guess' }, /Wrong setup code/, 401);
  admin = (await ok('/admin/auth/setup', '', { ...f, code: 'setup-code-77' })).token;
  await no('/admin/auth/setup', '', { ...f, code: 'setup-code-77' }, /already/, 403);
  await no('/admin/auth/login', '', { email: f.email, password: 'nope' }, /Wrong email or password/, 401);
  await ok('/admin/auth/login', '', { email: 'O@example.test', password: f.password });
  assert.equal((await call('/admin/state')).status, 401);
});

test('login is closed until Firebase is connected, except for chosen test numbers', async () => {
  await no('/customer/auth/otp', '', { phone: '9811111111' }, /not open yet/, 503);
  await no('/admin/do/saveTestNumbers', admin, { list: [{ phone: '9811111111', otp: '123456' }] }, /hard to guess/);
  await ok('/admin/do/saveTestNumbers', admin, { list: [{ phone: '9811111111', otp: '804217' }] });
  assert.deepEqual(await ok('/customer/auth/otp', '', { phone: '9811111111' }), { sent: true });
  await no('/customer/auth/verify', '', { phone: '9811111111', code: '123456' }, /Wrong OTP/);
  await ok('/customer/auth/verify', '', { phone: '9811111111', code: '804217' });
  await no('/customer/auth/verify', '', { phone: '9811111111', code: '804217' }, /expired/);
});

test('Firebase: values are checked before saving, and only the right code for the right number logs in', async () => {
  await no('/admin/do/saveFirebase', admin, { ...FIREBASE, apiKey: 'AIza-some-other-key-here' }, /did not accept the API key/);
  await no('/admin/do/saveFirebase', admin, FIREBASE, /Add example\.test in Firebase/);
  authorizedDomains.push('example.test'); await ok('/admin/do/saveFirebase', admin, FIREBASE);
  const s = await ok('/admin/state', admin); assert.equal(s.integrations.firebaseReady, true); assert.equal(s.integrations.firebase.projectId, 'demo-project');

  const phone = '9812121212'; const mine = `s-${phone}`;
  assert.deepEqual(await ok('/customer/auth/otp', '', { phone }), { sent: false, check: 'https://example.test/api/otp/frame' });
  await no('/customer/auth/verify', '', { phone, code: '482913' }, /Update the app/);
  await no('/customer/auth/verify', '', { phone, code: '000000', session: mine }, /Wrong OTP/);
  await no('/customer/auth/verify', '', { phone, code: '482913', session: 's-9899999999' }, /Wrong OTP/);
  assert.ok((await ok('/customer/auth/verify', '', { phone, code: '482913', session: mine })).token);
  await no('/customer/auth/verify', '', { phone, code: '482913', session: mine }, /expired/);
  await ok('/customer/auth/otp', '', { phone });
  const many = await Promise.all(Array.from({ length: 9 }, () => verifyOtp(app, 'customer', phone, '111111', mine).catch((e) => e.message as string)));
  assert.equal(many.filter((m) => /Too many wrong/.test(String(m))).length, 4, 'only five guesses for one OTP');

  await ok('/admin/do/testFirebase', admin, { phone, session: `${mine}`, code: '482913' });
  await no('/admin/do/testFirebase', admin, { phone, session: 's-9899999999', code: '482913' }, /another number/);
});

test('the OTP page opens only inside our own panels and stores', async () => {
  const r = await fetch(`${base}/otp/frame`); const html = await r.text();
  assert.equal(r.headers.get('content-security-policy'), 'frame-ancestors https://example.test https://*.example.test');
  assert.ok(html.includes(FIREBASE.apiKey)); assert.equal((await fetch(`${base}/otp/app.js`)).status, 200);
});

test('partner and rider register, and work only after the papers are approved', async () => {
  partner = await login('partner', '9822222222'); assert.equal((await ok('/partner/state', partner)).isNew, true);
  const docs = Object.fromEntries(await Promise.all(['aadhaar', 'pan', 'gst', 'shop', 'cheque'].map(async (d) => [d, (await upload('partner', partner)).id])));
  await ok('/partner/register', partner, { type: 'Retailer', categories: ['spare_parts', 'towing'], name: 'Kashi Auto', owner: 'Test Owner', gstin: '09ABCDE1234F1Z5', pan: 'ABCDE1234F', address: 'Main road 1', pincode: '221001', serviceRadiusKm: 500, documents: docs, bank: BANK, at: HERE });
  let s = await ok('/partner/state', partner); assert.equal(s.partner.serviceRadiusKm, 50); assert.ok(!JSON.stringify(s).includes(BANK.account));
  await no('/partner/do/setOnline', partner, { online: true }, /not approved/, 403);
  await ok('/admin/do/setPartnerVerification', admin, { id: s.partner.id, status: 'Verified' }); await ok('/partner/do/setOnline', partner, { online: true });
  const shown = await ok('/admin/do/revealBank', admin, { kind: 'partner', id: s.partner.id, reason: 'match the cheque' }); assert.equal(shown.result.account, BANK.account);
  assert.ok(shown.state.audit.some((a: any) => a.action === 'bank.view'));
  await ok('/admin/do/verifyBank', admin, { kind: 'partner', id: s.partner.id, ok: true });

  rider = await login('rider', '9833333333');
  const rd = Object.fromEntries(await Promise.all(['aadhaar', 'dl', 'rc', 'insurance', 'photo'].map(async (d) => [d, (await upload('rider', rider)).id])));
  await ok('/rider/register', rider, { name: 'Ravi Rider', vehicleType: 'Bike', vehicleModel: 'Splendor', plate: 'UP65AB1234', pincode: '221001', serviceRadiusKm: 10, documents: rd, bank: BANK, at: HERE });
  s = await ok('/rider/state', rider); await no('/admin/do/setRiderVerification', admin, { id: s.rider.id, status: 'Verified' }, /still missing: Cancelled cheque/);
  await ok('/rider/do/uploadDocument', rider, { id: 'cheque', fileId: (await upload('rider', rider)).id }); await ok('/admin/do/setRiderVerification', admin, { id: s.rider.id, status: 'Verified' });
  await ok('/rider/do/setOnline', rider, { v: true });
});

test('part search finds what verified shops nearby really sell', async () => {
  await ok('/partner/do/saveCatalogItem', partner, { id: '', kind: 'product', categoryId: 'spare_parts', name: 'Front brake pads', partNumber: '55810-M68P00', brand: 'Bosch', source: 'OES', price: 1450, stockQty: 3, active: true });
  const at = `lat=${HERE.lat}&lng=${HERE.lng}`; const list = await ok(`/public/parts?q=55810m68&${at}`);
  assert.equal(list.length, 1); assert.equal(list[0].priceFrom, 1450); assert.equal(list[0].shops, 1); assert.ok(!JSON.stringify(list).includes('Kashi Auto'));
  assert.equal((await ok(`/public/parts?q=brake bosch&category=spare_parts`)).length, 1); assert.equal((await ok('/public/parts?q=brake&lat=12.97&lng=77.59')).length, 0);
});

test('a product file adds new items, updates known ones and reports bad rows', async () => {
  const send = async (rows: object[], check = false) => (await ok('/partner/do/importCatalog', partner, { check, rows: rows.map((r, i) => ({ row: i + 2, ...r })) }));
  const rows = [
    { category: 'Spare Parts', name: 'Front brake pads', partNumber: '55810 m68p00', brand: 'bosch', price: '₹1,500.50', stock: '' },
    { category: 'spare parts', name: 'Oil filter', partNumber: '00123', source: 'after market', price: '240', stock: '12', warranty: '6', fits: 'Swift' },
    { kind: 'Service', category: 'Towing & Roadside Help', name: 'Flat bed tow', price: '1800', duration: '45' },
    { category: 'Spare Parts', name: 'Oil filter again', partNumber: '00123', price: '1' },
    { category: 'Tyres', name: 'Tyre', partNumber: 'T1', price: '5000' },
    { category: 'Spare Parts', name: 'No price', partNumber: 'N1', price: 'call me' },
    { category: 'Spare Parts', name: 'Broken by Excel', partNumber: '5.58E+10', price: '10' },
    { category: 'Spare Parts', name: 'No number', price: '10' },
  ];
  const seen = await send(rows, true); assert.deepEqual([seen.result.added, seen.result.updated], [2, 1]); assert.equal(seen.state.catalog.length, 1, 'a check saves nothing');
  const { result, state } = await send(rows); assert.deepEqual(result.rows.map((r: any) => r.what), ['update', 'add', 'add', 'error', 'error', 'error', 'error', 'error']);
  assert.match(result.rows[3].problem, /row 3/); assert.match(result.rows[4].problem, /not a category/); assert.match(result.rows[5].problem, /must be a number/); assert.match(result.rows[6].problem, /Excel changed/); assert.match(result.rows[7].problem, /part number/);
  assert.deepEqual(state.catalog.map((i: any) => i.name), ['Oil filter', 'Flat bed tow', 'Front brake pads']);
  const [filter, tow, pads] = state.catalog; assert.equal(filter.partNumber, '00123'); assert.equal(filter.source, 'Aftermarket'); assert.equal(filter.warrantyMonths, 6); assert.equal(tow.durationMins, 45); assert.equal(tow.stockQty, undefined);
  assert.equal(pads.price, 1500.5); assert.equal(pads.stockQty, 3, 'an empty cell keeps the saved stock'); assert.equal(pads.source, 'OES');
  const again = await send([{ partNumber: '00123', price: '260', stock: '0' }]); assert.equal(again.result.updated, 1); assert.equal(again.state.catalog[0].name, 'Oil filter'); assert.equal(again.state.catalog[0].stockQty, 0);
  await no('/partner/do/importCatalog', partner, { check: true, rows: Array.from({ length: 5001 }, (_, i) => ({ row: i + 2, name: 'x' })) }, /up to 5000/); await no('/partner/do/importCatalog', '', { check: true, rows }, /./, 401);
  const plain = [{ name: 'Horn', partNumber: 'H1', price: '90' }]; assert.match((await send(plain, true)).result.rows[0].problem, /Enter the category/);
  assert.equal((await ok('/partner/do/importCatalog', partner, { check: true, category: 'Spare Parts', rows: [{ row: 2, ...plain[0] }] })).result.added, 1);
  // Later tests expect the one part from before.
  app.items.find({ owner: `partner:${state.partner.id}` }).filter((i) => i.id !== pads.id).forEach((i) => app.items.remove(i.id)); await ok('/partner/do/saveCatalogItem', partner, { ...pads, price: 1450 });
});

test('files: private links are signed, foreign files and odd types are refused', async () => {
  const f = await upload('partner', partner); assert.equal((await fetch(base.replace('/api', '') + f.url)).status, 200);
  assert.equal((await fetch(`${base}/files/${f.id}`)).status, 404); assert.equal((await fetch(`${base}/files/${f.id}?e=99999999999&s=x`)).status, 404);
  await no('/rider/do/uploadDocument', rider, { id: 'dl', fileId: f.id }, /not found/, 404);
  assert.match((await upload('partner', partner, Buffer.from('<script>alert(1)</script>'))).message, /Use a JPG/);
  assert.equal((await fetch(`${base}/files?panel=partner`, { method: 'POST', body: 'x' })).status, 401);
});

let orderId = '';
test('marketplace: request, quote, booking, payment, rider, OTP, settlement, rating', async () => {
  customer = await login('customer', '9844444444'); await ok('/customer/do/updateProfile', customer, { name: 'Asha' });
  const ask = { categoryId: 'spare_parts', vehicle: CAR, items: [{ id: 'p1', name: 'Brake pads', categoryId: 'spare_parts' }], fulfilment: 'delivery', pincode: '221001', at: NEAR };
  const far = await ok('/customer/do/createInquiry', customer, { ...ask, at: { lat: 19.07, lng: 72.87 }, pincode: '400001' }); assert.equal(far.result.asked, 0);
  assert.equal((await ok('/customer/do/createInquiry', customer, ask)).result.asked, 1);
  let p = await ok('/partner/state', partner); assert.equal(p.leads.length, 1); assert.ok(!JSON.stringify(p).includes('9844444444'), 'no customer phone before booking');
  await ok('/partner/do/sendQuote', partner, { leadId: p.leads[0].id, quote: { price: 1000, deliveryFee: 50, etaMins: 60, partSource: 'OEM', partNumber: 'X1', stock: 'in_stock', warrantyMonths: 6 } });
  let s = await ok('/customer/state', customer); const q = s.inquiries.find((x: any) => x.quotes.length).quotes[0];
  await ok('/admin/do/saveSettings', admin, { ...(await ok('/admin/state', admin)).settings, commissionPercent: 10 });
  s = (await ok('/customer/do/bookQuote', customer, { quoteId: q.id, address: 'House 4, Lanka' })); orderId = s.result.id;
  await no('/customer/do/bookQuote', customer, { quoteId: q.id, address: 'House 4, Lanka' }, /already booked/);
  let o = s.state.orders[0]; assert.deepEqual([o.total, o.gst, o.status], [1230, 180, 'Received']);
  p = await ok('/partner/do/advanceOrder', partner, { orderId }); assert.equal(p.state.orders[0].status, 'PaymentPending'); assert.equal(p.state.orders[0].deliveryOtp, '');
  await no('/partner/do/advanceOrder', partner, { orderId }, /Waiting for the customer to pay/);
  await no('/customer/do/startPayment', customer, { orderId }, /not set up/);
  await no('/admin/do/saveGateway', admin, { gateway: 'Razorpay', keyId: 'rzp_live_autozo', secret: 'wrong-secret' }, /did not accept/);
  await ok('/admin/do/saveGateway', admin, { gateway: 'Razorpay', keyId: 'rzp_live_autozo', secret: 'autozo-secret' });
  assert.match((await ok('/customer/do/startPayment', customer, { orderId })).result.url, /rzp\.io/);
  assert.equal((await ok('/customer/do/checkPayment', customer, { orderId })).result.paid, false, 'unpaid link stays unpaid');
  const link = [...links.values()][0]; assert.equal(link.amount, 123000); link.paid = true; await app.tick();
  o = (await ok('/customer/state', customer)).orders[0]; assert.equal(o.status, 'Paid');
  await ok('/partner/do/advanceOrder', partner, { orderId }); await ok('/partner/do/advanceOrder', partner, { orderId });

  let r = await ok('/rider/state', rider); const job = r.jobs[0]; assert.equal(job.status, 'Offered'); assert.ok(!JSON.stringify(r).includes('9844444444')); assert.ok(!JSON.stringify(r).includes('House 4'));
  await ok('/rider/do/acceptOffer', rider, { id: job.id }); for (let n = 0; n < 3; n++) await ok('/rider/do/advanceJob', rider, { id: job.id });
  o = (await ok('/customer/state', customer)).orders[0]; assert.equal(o.status, 'OutForDelivery'); assert.equal(o.rider.name, 'Ravi Rider');
  await no('/rider/do/advanceJob', rider, { id: job.id }, /Enter the delivery OTP/);
  const wrong = o.deliveryOtp === '1111' ? '2222' : '1111';
  assert.equal((await ok('/rider/do/checkDeliveryOtp', rider, { id: job.id, code: wrong })).result.ok, false);
  assert.equal(app.orders.need(orderId).otpTries, 1, 'a wrong try is counted');
  assert.ok(!JSON.stringify(await ok('/rider/state', rider)).includes(`"deliveryOtp":"${o.deliveryOtp}"`));
  assert.equal((await ok('/rider/do/checkDeliveryOtp', rider, { id: job.id, code: o.deliveryOtp })).result.ok, true);
  await ok('/rider/do/advanceJob', rider, { id: job.id });

  const a = await ok('/admin/state', admin); const st = a.settlements.find((x: any) => x.payee === 'partner');
  assert.equal(st.amount, 1230 - 50 - 100, 'bill minus the rider part of delivery minus 10% of 1000'); assert.equal(st.commission, 100);
  await no('/admin/do/settle', admin, { id: st.id, reference: 'x' }, /bank reference/); await ok('/admin/do/settle', admin, { id: st.id, reference: 'SBIN52634829174' });
  await no('/admin/do/settle', admin, { id: st.id, reference: 'SBIN52634829175' }, /Already settled/);
  await no('/admin/do/settle', admin, { id: a.settlements.find((x: any) => x.payee === 'rider').id, reference: 'SBIN52634829176' }, /approve the bank account/);
  await ok('/customer/do/rateOrder', customer, { orderId, stars: 4, riderStars: 5 }); await no('/customer/do/rateOrder', customer, { orderId, stars: 5 }, /already rated/);
  assert.equal((await ok('/partner/state', partner)).partner.rating, 4); assert.equal((await ok('/rider/state', rider)).rider.rating, 5);
});

test('a sold part leaves the partner stock and comes back when the order is cancelled', async () => {
  const pieces = async () => (await ok('/partner/state', partner)).catalog.find((x: any) => x.partNumber === '55810-M68P00').stockQty;
  const had = await pieces();
  await ok('/customer/do/createInquiry', customer, { categoryId: 'spare_parts', vehicle: CAR, items: [{ id: 'p1', name: 'Brake pads', categoryId: 'spare_parts' }], fulfilment: 'delivery', pincode: '221001', at: NEAR });
  const lead = (await ok('/partner/state', partner)).leads.find((x: any) => x.status === 'New');
  await ok('/partner/do/sendQuote', partner, { leadId: lead.id, quote: { price: 1450, deliveryFee: 0, etaMins: 60, partNumber: '55810-m68p00', stock: 'in_stock', warrantyMonths: 0 } });
  const quote = (await ok('/customer/state', customer)).inquiries.flatMap((x: any) => x.quotes).find((x: any) => x.price === 1450);
  const id = (await ok('/customer/do/bookQuote', customer, { quoteId: quote.id, address: 'House 4, Lanka' })).result.id;
  assert.equal(await pieces(), had);
  await ok('/partner/do/advanceOrder', partner, { orderId: id }); assert.equal(await pieces(), had - 1);
  await ok('/customer/do/cancelOrder', customer, { orderId: id, reason: 'Changed my mind' }); assert.equal(await pieces(), had);
});

test('five wrong OTPs lock an order until support opens it', async () => {
  const o = app.orders.need(orderId); o.status = 'OutForDelivery'; o.jobId = undefined; o.otpTries = 0; app.orders.save(o);
  const wrong = o.deliveryOtp === '1111' ? '2222' : '1111';
  for (let n = 4; n >= 0; n--) assert.deepEqual((await ok('/partner/do/checkDeliveryOtp', partner, { orderId, code: wrong })).result, { ok: false, left: n });
  const told = () => app.alerts.find({ to: 'admin' }).filter((x) => x.title === `Order ${orderId} is locked`).length; assert.equal(told(), 1, 'support hears of the lock once');
  await no('/partner/do/checkDeliveryOtp', partner, { orderId, code: o.deliveryOtp }, /Too many wrong/, 429);
  await ok('/admin/do/unlockOtp', admin, { id: orderId }); assert.equal((await ok('/partner/do/checkDeliveryOtp', partner, { orderId, code: o.deliveryOtp })).result.ok, true);
  assert.ok((await ok('/partner/state', partner)).alerts.some((x: any) => x.title === `Order ${orderId} is open again`)); assert.equal(told(), 1);
});

test('chat, complaint and support reach the other side', async () => {
  const c = await ok('/customer/do/openChat', customer, { orderId }); await ok('/customer/do/sendMessage', customer, { id: c.result.id, text: 'Hello shop' });
  const p = await ok('/partner/state', partner); assert.ok(p.conversations.some((x: any) => x.unread === 1 && x.messages.at(-1).text === 'Hello shop'));
  await no('/rider/do/sendMessage', rider, { id: c.result.id, text: 'hi' }, /not found/, 404);
  const x = await ok('/customer/do/raiseComplaint', customer, { orderId, reason: 'Wrong part', details: 'Does not match' }); await ok('/partner/do/replyComplaint', partner, { id: x.result.id, note: 'We will change it' });
  await ok('/admin/do/updateComplaint', admin, { id: x.result.id, status: 'Resolved', note: 'Changed' }); assert.equal((await ok('/customer/state', customer)).complaints[0].status, 'Resolved');
  const sup = await ok('/customer/do/openChat', customer, {}); await ok('/customer/do/sendMessage', customer, { id: sup.result.id, text: 'Need help' });
  const m = (await ok('/admin/state', admin)).inbox.find((y: any) => y.text === 'Need help'); await ok('/admin/do/replyInbox', admin, { id: m.id, text: 'Sure' });
  assert.ok((await ok('/customer/state', customer)).conversations.some((y: any) => y.messages.at(-1).text === 'Sure'));
});

/** Makes a store that is approved and live. */
async function makeStore(phone: string, name: string, category: string) {
  const t = await login('store', phone); const s = (await ok('/store/register', t, { name, owner: 'Shop Owner', categories: [category], address: 'Station road 5', pincode: '221001', serviceRadiusKm: 12, at: HERE })).state.store;
  await no('/store/do/submitForApproval', t, {}, /Still needed/);
  await ok('/store/do/saveTax', t, { gstin: '09ABCDE1234F1Z5', pan: 'ABCDE1234F', taxPercent: 18 }); await ok('/store/do/saveBank', t, BANK);
  for (const d of s.documents) await ok('/store/do/uploadDocument', t, { docId: d.id, fileId: (await upload('store', t)).id });
  await ok('/store/do/saveItem', t, { id: 'x', category, kind: category === 'washing' ? 'service' : 'product', name: `${name} item`, price: 500, stock: 3 });
  await ok('/store/do/submitForApproval', t, {}); return { t, id: s.id as string, slug: s.slug as string };
}
let A: Awaited<ReturnType<typeof makeStore>>; let B: typeof A;

test('white label: a store sells only after approval, and pays into its own gateway', async () => {
  A = await makeStore('9855555551', 'Shree Parts', 'spare_parts'); B = await makeStore('9855555552', 'Balaji Wash', 'washing');
  const buyer = await login('shop', '9866666666', { slug: A.slug, name: 'Vivek' }); const itemId = (await ok('/store/state', A.t)).catalog[0].id;
  const cart = { lines: [{ itemId, qty: 2 }], payment: 'cod', address: 'Lane 3, Sigra', pincode: '221010', at: NEAR };
  await no('/shop/do/placeOrder', buyer, cart, /not taking orders/);
  await ok('/admin/do/setStoreStatus', admin, { id: A.id, status: 'Live' }); await ok('/admin/do/setStoreStatus', admin, { id: B.id, status: 'Live' });
  await no('/shop/do/placeOrder', buyer, { ...cart, lines: [{ itemId, qty: 9 }] }, /Only 3 left/); await no('/shop/do/placeOrder', buyer, { ...cart, pincode: '400001', at: undefined }, /serves up to 12 km/);
  await no('/shop/do/placeOrder', buyer, { ...cart, lines: [{ itemId: (await ok('/store/state', B.t)).catalog[0].id, qty: 1 }] }, /no longer sold/);
  await no('/store/do/connectGateway', A.t, { gateway: 'Razorpay', keyId: 'rzp_live_storeA', secret: 'wrong-secret' }, /did not accept/); await ok('/store/do/connectGateway', A.t, { gateway: 'Razorpay', keyId: 'rzp_live_storeA', secret: 'store-A-secret' });
  const o = await ok('/shop/do/placeOrder', buyer, { ...cart, payment: 'online' }); const oid = o.result.id; assert.equal((await ok('/store/state', A.t)).catalog[0].stock, 1);
  await no('/store/do/advance', A.t, { orderId: oid }, /Waiting for the customer to pay/); await ok('/shop/do/startPayment', buyer, { orderId: oid });
  const l = [...links.values()].at(-1)!; assert.equal(atob(l.auth.slice(6)), 'rzp_live_storeA:store-A-secret'); l.paid = true; assert.equal((await ok('/shop/do/checkPayment', buyer, { orderId: oid })).result.paid, true);
  const st = await ok('/store/state', A.t); assert.ok(!JSON.stringify(st).includes('store-A-secret')); assert.ok(!JSON.stringify(st).includes('"deliveryOtp":"'));
  await ok('/store/do/cancelOrder', A.t, { orderId: oid, reason: 'Out of stock' }); assert.equal((await ok('/store/state', A.t)).catalog[0].stock, 3);
  const rf = (await ok('/store/state', A.t)).refunds[0]; await no('/admin/do/decideRefund', admin, { id: rf.id, approve: true }, /not found/, 404); await no('/store/do/decideRefund', B.t, { id: rf.id, approve: true }, /not found/, 404);
  await ok('/store/do/decideRefund', A.t, { id: rf.id, approve: true }); assert.equal(atob(refunds.at(-1)!.auth.slice(6)), 'rzp_live_storeA:store-A-secret');
  assert.equal((await ok('/shop/state', buyer)).orders[0].refund.status, 'Refunded');
});

test('white label: own rider, branch, staff limits and cash', async () => {
  const buyer = await login('shop', '9866666667', { slug: A.slug, name: 'Nita' }); const itemId = (await ok('/store/state', A.t)).catalog[0].id;
  await ok('/store/do/saveBranch', A.t, { name: 'Lanka godown', kind: 'Warehouse', address: 'Lanka road', pincode: '221005', phone: '9877777777', at: NEAR }); const br = (await ok('/store/state', A.t)).store.branches[0];
  const oid = (await ok('/shop/do/placeOrder', buyer, { lines: [{ itemId, qty: 1 }], payment: 'cod', address: 'Lane 9, Lanka', pincode: '221005', at: NEAR })).result.id; const o = app.storeOrders.need(oid); assert.equal(o.branchId, br.id);
  await ok('/store/do/saveStaff', A.t, { name: 'Counter', phone: '9877777778', role: 'orders' }); await ok('/store/do/saveStaff', A.t, { name: 'Munim', phone: '9877777779', role: 'accounts' });
  const counter = await login('store', '9877777778', { slug: A.slug }); const munim = await login('store', '9877777779', { slug: A.slug });
  const cs = await ok('/store/state', counter); assert.equal(cs.store.bank.accountLast4, ''); assert.equal(cs.payments.length, 0); assert.equal(cs.staff.length, 0);
  await no('/store/do/saveBank', counter, BANK, /permission/, 403); await no('/store/do/advance', munim, { orderId: oid }, /permission/, 403); await no('/store/do/saveStaff', counter, { name: 'X', phone: '9877777780', role: 'manager' }, /permission/, 403);
  await ok('/store/do/advance', counter, { orderId: oid }); await ok('/store/do/advance', counter, { orderId: oid });
  await ok('/store/do/addRider', A.t, { name: 'Own Rider', phone: '9877777781', vehicleType: 'Bike', vehicleModel: 'Activa', plate: 'UP65ZZ1111', pincode: '221001' }); const rid = (await ok('/store/state', A.t)).riders[0].id;
  await ok('/store/do/updateDelivery', A.t, { riderPayment: 'business' }); await no('/store/do/advance', counter, { orderId: oid }, /Pick your rider/); await ok('/store/do/advance', counter, { orderId: oid, riderId: rid });
  assert.ok(!(await ok('/rider/state', rider)).jobs.some((j: any) => j.orderId === oid), 'a public rider never sees a store own-rider job');
  const own = await login('rider', '9877777781'); await ok('/rider/do/setOnline', own, { v: true }); const j = (await ok('/rider/state', own)).jobs[0]; assert.equal(j.pickup.name, 'Shree Parts, Lanka godown');
  await ok('/rider/do/acceptOffer', own, { id: j.id }); for (let n = 0; n < 3; n++) await ok('/rider/do/advanceJob', own, { id: j.id });
  const wrong = o.deliveryOtp === '1111' ? '2222' : '1111'; for (let n = 0; n < 5; n++) await ok('/rider/do/checkDeliveryOtp', own, { id: j.id, code: wrong });
  await no('/rider/do/checkDeliveryOtp', own, { id: j.id, code: o.deliveryOtp }, /Too many wrong/, 429); await ok('/admin/do/unlockOtp', admin, { id: oid });
  assert.ok((await ok('/rider/state', own)).alerts.some((x: any) => x.title === `Order ${oid} is open again`), 'a store order can be unlocked too');
  await ok('/rider/do/checkDeliveryOtp', own, { id: j.id, code: o.deliveryOtp }); await no('/rider/do/advanceJob', own, { id: j.id }, /cash/); await ok('/rider/do/setCashCollected', own, { id: j.id, v: true }); await ok('/rider/do/advanceJob', own, { id: j.id });
  const s = await ok('/store/state', A.t); assert.equal(s.orders.find((x: any) => x.id === oid).step, 4); assert.equal(s.riders[0].cashInHand, o.total); await ok('/store/do/takeCash', A.t, { id: rid, amount: o.total });
  assert.equal(s.dues.find((d: any) => d.orderId === oid).amount, 50, 'platform fee becomes a due when the store holds the money');
  assert.equal((await ok('/store/state', B.t)).dues.length, 0);
});

test('washing store cannot move on without before and after proof', async () => {
  const buyer = await login('shop', '9866666668', { slug: B.slug, name: 'Ravi' }); const itemId = (await ok('/store/state', B.t)).catalog[0].id;
  await no('/shop/do/placeOrder', buyer, { lines: [{ itemId, qty: 1 }], payment: 'cod', pincode: '221001', at: NEAR }, /time slot/);
  const oid = (await ok('/shop/do/placeOrder', buyer, { lines: [{ itemId, qty: 1 }], payment: 'cod', pincode: '221001', at: NEAR, slot: 'Tomorrow, 10 AM' })).result.id; await ok('/store/do/advance', B.t, { orderId: oid });
  await no('/store/do/advance', B.t, { orderId: oid }, /before photo/); const photo = (await upload('store', B.t, PNG)).id; await no('/store/do/addProof', B.t, { orderId: oid, stage: 'before', type: 'video', fileId: photo }, /Pick a video/);
  for (const stage of ['before', 'after']) { await ok('/store/do/addProof', B.t, { orderId: oid, stage, type: 'photo', fileId: (await upload('store', B.t, PNG)).id }); await ok('/store/do/addProof', B.t, { orderId: oid, stage, type: 'video', fileId: (await upload('store', B.t, MP4)).id }); await ok('/store/do/advance', B.t, { orderId: oid }); }
  assert.equal((await ok('/shop/state', buyer)).orders[0].proofs.length, 4);
});

test('one business never sees another', async () => {
  const a = await ok('/store/state', A.t); const oid = a.orders[0].id;
  await no('/store/do/advance', B.t, { orderId: oid }, /not found/, 404); await no('/store/do/removeItem', B.t, { id: a.catalog[0].id }, /not found/, 404); await no('/store/do/saveItem', B.t, { ...a.catalog[0], category: 'washing' }, /not found/, 404); await no('/store/do/setRiderActive', B.t, { id: a.riders[0].id, active: false }, /not found/, 404);
  assert.ok(!JSON.stringify(await ok('/store/state', B.t)).includes('Shree Parts'));
  const shopB = await login('shop', '9866666666', { slug: B.slug, name: 'Vivek' }); assert.equal((await ok('/shop/state', shopB)).orders.length, 0, 'same phone, other store: separate account'); await no('/shop/do/startPayment', shopB, { orderId: oid }, /not found/, 404);
  assert.equal((await call('/customer/state', shopB)).status, 401); assert.equal((await call('/store/state', partner)).status, 401); assert.equal((await call('/admin/state', A.t)).status, 401);
  await ok('/store/do/updateStore', A.t, { carePhone: '0542 2500000' }); // the public care number; the owner's own number stays private
  const pub = JSON.stringify(await ok(`/public/store?slug=${A.slug}`)); for (const hidden of ['9855555551', '123456789012', 'rzp_live_storeA', 'ABCDE1234F"']) assert.ok(!pub.includes(hidden), hidden);
  assert.equal((await ok(`/public/store?host=${A.slug}.example.test`)).store.id, A.id);
});

test('admin sees store orders only with a written reason, and the owner is told', async () => {
  let s = await ok('/admin/state', admin); assert.ok(!JSON.stringify(s).includes('9866666667')); assert.deepEqual(s.storeData, {});
  await no('/admin/do/openStoreData', admin, { id: A.id, reason: 'x' }, /reason/); s = (await ok('/admin/do/openStoreData', admin, { id: A.id, reason: 'Customer called about a refund' })).state; assert.ok(s.storeData[A.id].orders.length); assert.equal(s.storeData[B.id], undefined);
  const own = await ok('/store/state', A.t); assert.ok(own.alerts.some((x: any) => /opened your store data/.test(x.title))); assert.ok(own.accessLog.some((x: any) => x.action === 'store.data_opened'));
});

test('admin roles: support cannot touch money, a removed login stops at once', async () => {
  await ok('/admin/do/saveAdmin', admin, { name: 'Helper', email: 'h@example.test', role: 'support', password: 'another long one' }); const h = (await ok('/admin/auth/login', '', { email: 'h@example.test', password: 'another long one' })).token;
  const s = await ok('/admin/state', h); assert.deepEqual([s.payments.length, s.settlements.length, s.admins.length, s.whiteLabels.length], [0, 0, 0, 0]); await no('/admin/do/settle', h, { id: 'x', reference: 'SBIN123456789' }, /permission/, 403); await no('/admin/do/revealBank', h, { kind: 'partner', id: 'BP1001', reason: 'just looking' }, /permission/, 403);
  const me = (await ok('/admin/state', admin)).admins.find((x: any) => x.role === 'support'); await ok('/admin/do/saveAdmin', admin, { ...me, active: false }); assert.equal((await call('/admin/state', h)).status, 401);
  const owner = (await ok('/admin/state', admin)).admins.find((x: any) => x.role === 'owner'); await no('/admin/do/saveAdmin', admin, { ...owner, role: 'viewer' }, /at least one active owner/);
});

test('plans bill the store and renew by date', async () => {
  await ok('/admin/do/savePlan', admin, { name: 'Basic', price: 999, months: 1, registrationFee: 500, commissionPercent: 5 }); const plan = (await ok('/store/state', A.t)).plans[0]; await ok('/store/do/choosePlan', A.t, { planId: plan.id });
  let s = await ok('/store/state', A.t); assert.equal(s.dues.filter((d: any) => ['registration', 'subscription'].includes(d.type)).reduce((n: number, d: any) => n + d.amount, 0), 1499);
  const rec = app.stores.need(A.id); rec.subscription.renewsAt = '2020-01-01T00:00:00.000Z'; app.stores.save(rec); await app.tick(); s = await ok('/store/state', A.t); assert.equal(s.dues.filter((d: any) => d.type === 'subscription').length, 2);
});

test('maintenance mode closes every panel except admin', async () => {
  const set = (await ok('/admin/state', admin)).settings; await ok('/admin/do/saveSettings', admin, { ...set, maintenanceMode: true }); assert.equal((await call('/partner/state', partner)).status, 503); await ok('/admin/do/saveSettings', admin, { ...set, maintenanceMode: false }); await ok('/partner/state', partner);
});
