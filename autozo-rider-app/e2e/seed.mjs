/**
 * Fills a throwaway anshpath-api with one shop, one customer and one approved rider, only through
 * its public API. Never point it at the live server: it needs the setup code of an empty one.
 *
 *   node e2e/seed.mjs setup   the accounts, and prints the rider's login
 *   node e2e/seed.mjs job     a new delivery near the rider, and prints its delivery OTP
 */
import fs from 'node:fs';

const API = `${process.env.API || 'http://127.0.0.1:4600'}/api`;
const KEEP = process.env.SEED_FILE || '/tmp/rider-e2e.json';
const OTP = '804217';
const RIDER = '9833333333';
const NEW_RIDER = '9833333334';
const SHOP_AT = { lat: 25.3176, lng: 82.9739 };
const HOME_AT = { lat: 25.2822, lng: 82.9995 };
const BANK = {
  holder: 'Ravi Kumar',
  bank: 'State Bank of India',
  account: '123456789012',
  ifsc: 'SBIN0001234',
};

if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(API))
  throw new Error('Only for a server on this machine');

async function call(path, token = '', body) {
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body && JSON.stringify(body),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${json.message}`);
  return json;
}

async function login(panel, phone) {
  await call(`/${panel}/auth/otp`, '', { phone });
  return (await call(`/${panel}/auth/verify`, '', { phone, code: OTP })).token;
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
async function files(panel, token, names) {
  const out = {};
  for (const name of names) {
    const r = await fetch(`${API}/files?panel=${panel}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'x-file-name': 'paper.png' },
      body: PNG,
    });
    out[name] = (await r.json()).id;
  }
  return out;
}

async function setup() {
  const admin = (
    await call('/admin/auth/setup', '', {
      name: 'Owner',
      email: 'owner@example.test',
      password: 'a long password',
      code: process.env.ANSHPATH_SETUP_CODE || 'setup-code-77',
    })
  ).token;
  await call('/admin/do/saveTestNumbers', admin, {
    list: ['9822222222', RIDER, NEW_RIDER, '9844444444'].map(phone => ({
      phone,
      otp: OTP,
    })),
  });

  const shop = await login('partner', '9822222222');
  await call('/partner/register', shop, {
    type: 'Retailer',
    categories: ['spare_parts', 'batteries'],
    name: 'Kashi Auto Parts',
    owner: 'Suresh Gupta',
    gstin: '09ABCDE1234F1Z5',
    pan: 'ABCDE1234F',
    address: 'Shop 12, Sigra Road, Varanasi',
    pincode: '221010',
    serviceRadiusKm: 20,
    documents: await files('partner', shop, [
      'aadhaar',
      'pan',
      'gst',
      'shop',
      'cheque',
    ]),
    bank: { ...BANK, holder: 'Suresh Gupta' },
    at: SHOP_AT,
  });
  await call('/admin/do/setPartnerVerification', admin, {
    id: (await call('/partner/state', shop)).partner.id,
    status: 'Verified',
  });
  await call('/partner/do/setOnline', shop, { online: true });

  const rider = await login('rider', RIDER);
  await call('/rider/register', rider, {
    name: 'Ravi Kumar',
    vehicleType: 'Bike',
    vehicleModel: 'Hero Splendor Plus',
    plate: 'UP65AB1234',
    pincode: '221010',
    serviceRadiusKm: 15,
    documents: await files('rider', rider, [
      'aadhaar',
      'dl',
      'rc',
      'insurance',
      'photo',
      'cheque',
    ]),
    bank: BANK,
    at: { lat: 25.3301, lng: 82.9872 },
  });
  await call('/admin/do/setRiderVerification', admin, {
    id: (await call('/rider/state', rider)).rider.id,
    status: 'Verified',
  });

  const customer = await login('customer', '9844444444');
  await call('/customer/do/updateProfile', customer, { name: 'Asha Verma' });
  fs.writeFileSync(KEEP, JSON.stringify({ admin, shop, rider, customer }));
  console.log(
    `Rider login: ${RIDER}, OTP ${OTP}. Not registered yet: ${NEW_RIDER}.`,
  );
}

async function job() {
  const { shop, customer } = JSON.parse(fs.readFileSync(KEEP, 'utf8'));
  await call('/customer/do/createInquiry', customer, {
    categoryId: 'spare_parts',
    vehicle: {
      brand: 'Maruti Suzuki',
      model: 'Swift',
      variant: 'VXi',
      year: 2021,
      fuel: 'Petrol',
    },
    items: [
      { id: 'p1', name: 'Front brake pads', categoryId: 'spare_parts', qty: 1 },
    ],
    fulfilment: 'delivery',
    pincode: '221005',
    at: HOME_AT,
  });
  const lead = (await call('/partner/state', shop)).leads.find(
    x => x.status === 'New',
  );
  await call('/partner/do/sendQuote', shop, {
    leadId: lead.id,
    quote: {
      price: 1450,
      deliveryFee: 60,
      etaMins: 60,
      partSource: 'OEM',
      partNumber: '55810-M68P00',
      stock: 'in_stock',
      warrantyMonths: 6,
    },
  });
  const quote = (await call('/customer/state', customer)).inquiries
    .filter(x => x.status !== 'Booked')
    .flatMap(x => x.quotes)[0];
  const orderId = (
    await call('/customer/do/bookQuote', customer, {
      quoteId: quote.id,
      address: 'B 21/4, Lanka, near BHU gate, Varanasi',
    })
  ).result.id;
  await call('/partner/do/advanceOrder', shop, { orderId });
  await call('/customer/do/choosePayment', customer, {
    orderId,
    method: 'cod',
  });
  // On to the point where the shop has packed it and waits for a rider.
  for (;;) {
    try {
      await call('/partner/do/advanceOrder', shop, { orderId });
    } catch (e) {
      if (/finding a rider/.test(e.message)) break;
      throw e;
    }
  }
  const order = (await call('/customer/state', customer)).orders.find(
    x => x.id === orderId,
  );
  console.log(JSON.stringify({ orderId, otp: order.deliveryOtp }));
}

await { setup, job }[process.argv[2]]();
