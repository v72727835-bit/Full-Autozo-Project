/**
 * Demo data for the Super Admin panel.
 * Names, businesses and vehicles match the new customer app's mocks so a
 * demo of both apps tells the same story. Replace with API calls later
 * (see src/services/api.ts).
 */
import {
  Category,
  CategoryId,
  Complaint,
  Customer,
  InboxMessage,
  Inquiry,
  MasterModel,
  Order,
  OrderEvent,
  OrderStatus,
  ORDER_FLOW,
  Partner,
  Payment,
  PaymentMethod,
  Rider,
  SentNotification,
  Settlement,
  Vehicle,
  WhiteLabelBusiness,
} from '../types';

// Small seeded random so the demo looks the same on every load.
let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;

const NOW = new Date('2026-12-18T10:30:00+05:30').getTime();
const ago = (mins: number) => new Date(NOW - mins * 60000).toISOString();

export const CATEGORIES: Category[] = [
  { id: 'spare_parts', name: 'Spare Parts', kind: 'product', enabled: true, description: 'OEM, OES and aftermarket parts that fit the vehicle' },
  { id: 'garage', name: 'Garage & Mechanic', kind: 'service', enabled: true, description: 'Verified workshops and specialist mechanics' },
  { id: 'washing', name: 'Washing & Detailing', kind: 'service', enabled: true, description: 'Wash and detailing with photo / video proof' },
  { id: 'tyres', name: 'Tyres & Wheels', kind: 'product', enabled: true, description: 'Tyres, alignment and balancing' },
  { id: 'battery', name: 'Battery & Alternator', kind: 'product', enabled: true, description: 'Battery, jump start and alternator repair' },
  { id: 'towing', name: 'Towing & Roadside Help', kind: 'emergency', enabled: true, description: 'Towing and roadside assistance (RSA)' },
  { id: 'rto', name: 'RTO Services', kind: 'document', enabled: true, description: 'Transfer, renewal, duplicate RC, NOC' },
  { id: 'insurance', name: 'Insurance', kind: 'document', enabled: true, description: 'Renewal, compare and claim help' },
  { id: 'warranty', name: 'Extended Warranty', kind: 'document', enabled: true, description: 'Extended warranty plans' },
  { id: 'accessories', name: 'Accessories', kind: 'product', enabled: false, description: 'Car and bike accessories' },
];

export const categoryName = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.name ?? id;

export const VEHICLE_MASTER: MasterModel[] = [
  { id: 'vm1', brand: 'Maruti Suzuki', model: 'Swift', type: 'Car', yearFrom: 2012, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.2L K-Series', partsMapped: 1840 },
  { id: 'vm2', brand: 'Maruti Suzuki', model: 'Baleno', type: 'Car', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['Sigma', 'Delta', 'Zeta', 'Alpha'], engine: '1.2L DualJet', partsMapped: 1612 },
  { id: 'vm3', brand: 'Maruti Suzuki', model: 'Brezza', type: 'Car', yearFrom: 2016, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.5L K15C', partsMapped: 1390 },
  { id: 'vm4', brand: 'Hyundai', model: 'Creta', type: 'Car', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['E', 'EX', 'S', 'SX', 'SX(O)'], engine: '1.5L MPi / CRDi', partsMapped: 1725 },
  { id: 'vm5', brand: 'Hyundai', model: 'i20', type: 'Car', yearFrom: 2014, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['Magna', 'Sportz', 'Asta'], engine: '1.2L Kappa', partsMapped: 1288 },
  { id: 'vm6', brand: 'Tata', model: 'Nexon', type: 'Car', yearFrom: 2017, yearTo: 2025, fuels: ['Petrol', 'Diesel', 'Electric'], variants: ['Smart', 'Pure', 'Creative', 'Fearless'], engine: '1.2L Revotron', partsMapped: 1504 },
  { id: 'vm7', brand: 'Tata', model: 'Punch', type: 'Car', yearFrom: 2021, yearTo: 2025, fuels: ['Petrol', 'CNG', 'Electric'], variants: ['Pure', 'Adventure', 'Accomplished', 'Creative'], engine: '1.2L Revotron', partsMapped: 902 },
  { id: 'vm8', brand: 'Mahindra', model: 'Scorpio-N', type: 'Car', yearFrom: 2022, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['Z2', 'Z4', 'Z6', 'Z8', 'Z8L'], engine: '2.2L mHawk', partsMapped: 844 },
  { id: 'vm9', brand: 'Mahindra', model: 'Bolero', type: 'Car', yearFrom: 2010, yearTo: 2025, fuels: ['Diesel'], variants: ['B4', 'B6', 'B6(O)'], engine: '1.5L mHawk75', partsMapped: 1320 },
  { id: 'vm10', brand: 'Toyota', model: 'Innova Crysta', type: 'Car', yearFrom: 2016, yearTo: 2025, fuels: ['Diesel', 'Petrol'], variants: ['GX', 'VX', 'ZX'], engine: '2.4L GD', partsMapped: 1466 },
  { id: 'vm11', brand: 'Honda', model: 'City', type: 'Car', yearFrom: 2014, yearTo: 2025, fuels: ['Petrol', 'Hybrid'], variants: ['V', 'VX', 'ZX'], engine: '1.5L i-VTEC', partsMapped: 1408 },
  { id: 'vm12', brand: 'Kia', model: 'Seltos', type: 'Car', yearFrom: 2019, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['HTE', 'HTK', 'HTX', 'GTX+'], engine: '1.5L Smartstream', partsMapped: 1150 },
  { id: 'vm13', brand: 'Hero', model: 'Splendor Plus', type: 'Bike', yearFrom: 2010, yearTo: 2025, fuels: ['Petrol'], variants: ['Kick', 'Self', 'i3S'], engine: '97.2cc', partsMapped: 620 },
  { id: 'vm14', brand: 'Honda', model: 'Activa 6G', type: 'Bike', yearFrom: 2020, yearTo: 2025, fuels: ['Petrol'], variants: ['STD', 'DLX', 'Smart'], engine: '109.5cc', partsMapped: 540 },
  { id: 'vm15', brand: 'Bajaj', model: 'Pulsar 150', type: 'Bike', yearFrom: 2012, yearTo: 2025, fuels: ['Petrol'], variants: ['Single Disc', 'Twin Disc'], engine: '149.5cc', partsMapped: 588 },
  { id: 'vm16', brand: 'Royal Enfield', model: 'Classic 350', type: 'Bike', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol'], variants: ['Redditch', 'Halcyon', 'Signals', 'Chrome'], engine: '349cc J-series', partsMapped: 702 },
  { id: 'vm17', brand: 'Tata', model: 'Ace Gold', type: 'Commercial', yearFrom: 2014, yearTo: 2025, fuels: ['Diesel', 'Petrol', 'CNG'], variants: ['Diesel', 'Petrol', 'CNG'], engine: '0.7L', partsMapped: 466 },
];

const FIRST = ['Rahul', 'Amit', 'Priya', 'Sunita', 'Rohit', 'Neha', 'Vijay', 'Pooja', 'Arjun', 'Kavita', 'Sanjay', 'Anjali', 'Deepak', 'Ritu', 'Manoj', 'Sneha', 'Ankit', 'Meera', 'Suresh', 'Divya', 'Ravi', 'Komal', 'Nitin', 'Shalini'];
const LAST = ['Sharma', 'Verma', 'Singh', 'Gupta', 'Yadav', 'Kumar', 'Mishra', 'Patel', 'Kushwaha', 'Pandey', 'Jaiswal', 'Tiwari'];
const AREAS: [string, string][] = [
  ['Varanasi', '221001'], ['Varanasi', '221005'], ['Robertsganj', '231216'], ['Mirzapur', '231001'],
  ['Prayagraj', '211001'], ['Lucknow', '226010'], ['Varanasi', '221010'], ['Lucknow', '226016'],
];
const PLATE_PREFIX = ['UP65', 'UP64', 'UP63', 'UP70', 'UP32'];

const vehicleFrom = (m: MasterModel): Vehicle => ({
  brand: m.brand,
  model: m.model,
  variant: pick(m.variants),
  year: int(Math.max(m.yearFrom, 2015), m.yearTo),
  fuel: pick(m.fuels),
  plateNumber: `${pick(PLATE_PREFIX)} ${String.fromCharCode(65 + int(0, 25))}${String.fromCharCode(65 + int(0, 25))} ${int(1000, 9999)}`,
});

export const CUSTOMERS: Customer[] = Array.from({ length: 36 }, (_, i) => {
  const [city, pincode] = pick(AREAS);
  // First vehicle is a car (most services are for cars); a second one may be a bike.
  const cars = VEHICLE_MASTER.filter((m) => m.type === 'Car');
  const vehicles = [vehicleFrom(pick(cars)), ...(rnd() < 0.4 ? [vehicleFrom(pick(VEHICLE_MASTER))] : [])];
  return {
    id: `CU${String(1001 + i)}`,
    name: `${pick(FIRST)} ${pick(LAST)}`,
    phone: `+91 9${int(100000000, 999999999)}`,
    city,
    pincode,
    vehicles,
    orders: 0,
    spent: 0,
    joinedAt: ago(int(60 * 24, 60 * 24 * 120)),
    status: i === 7 || i === 21 ? 'Blocked' : 'Active',
  };
});

const bank = (holder: string, autoUpdate = true) => ({
  holder,
  bank: pick(['SBI', 'HDFC Bank', 'ICICI Bank', 'Bank of Baroda', 'Punjab National Bank', 'Axis Bank']),
  accountLast4: String(int(1000, 9999)),
  ifsc: `${pick(['SBIN', 'HDFC', 'ICIC', 'BARB', 'PUNB', 'UTIB'])}000${int(1000, 9999)}`,
  autoUpdate,
});

const docs = (ok: boolean) => [
  { name: 'Aadhaar', ok: true },
  { name: 'PAN', ok: true },
  { name: 'GST certificate', ok },
  { name: 'Shop photo', ok },
];

type PartnerSeed = Omit<Partner, 'id' | 'rating' | 'orders' | 'documents' | 'bank' | 'joinedAt' | 'phone' | 'status' | 'photoProofRequired'> & {
  photoProofRequired?: boolean;
};

const PARTNER_SEEDS: PartnerSeed[] = [
  { name: 'Shree Auto Parts', owner: 'Mahesh Agrawal', type: 'Distributor', categories: ['spare_parts'], city: 'Varanasi', pincode: '221001', serviceRadiusKm: 25, verification: 'Verified', gstin: '09ABCDE1234F1Z5' },
  { name: 'Maruti Arena Spares', owner: 'Rakesh Jain', type: 'Authorised dealer', categories: ['spare_parts', 'accessories'], city: 'Varanasi', pincode: '221005', serviceRadiusKm: 30, verification: 'Verified', gstin: '09AAACM1234K1Z2' },
  { name: 'Speed Motors Garage', owner: 'Imran Khan', type: 'Garage', categories: ['garage', 'battery'], specialist: 'Engine & AC specialist', city: 'Varanasi', pincode: '221010', serviceRadiusKm: 10, verification: 'Verified', gstin: '09BBBCS4321L1Z9' },
  { name: 'City Car Care', owner: 'Vinod Singh', type: 'Garage', categories: ['garage', 'washing'], specialist: 'Denting & painting', city: 'Varanasi', pincode: '221002', serviceRadiusKm: 8, verification: 'Verified', photoProofRequired: true },
  { name: 'Balaji Spare Mart', owner: 'Gopal Gupta', type: 'Retailer', categories: ['spare_parts', 'tyres'], city: 'Robertsganj', pincode: '231216', serviceRadiusKm: 15, verification: 'Verified', gstin: '09CCCBG7788M1Z1' },
  { name: 'Highway Rescue 24x7', owner: 'Harpreet Singh', type: 'Towing', categories: ['towing'], city: 'Mirzapur', pincode: '231001', serviceRadiusKm: 50, verification: 'Verified' },
  { name: 'Sparkle Car Wash', owner: 'Ajay Maurya', type: 'Washing centre', categories: ['washing'], city: 'Varanasi', pincode: '221005', serviceRadiusKm: 6, verification: 'Pending', photoProofRequired: true },
  { name: 'Exide Care Point', owner: 'Rajesh Prasad', type: 'Battery dealer', categories: ['battery'], specialist: 'Battery & alternator', city: 'Lucknow', pincode: '226010', serviceRadiusKm: 12, verification: 'Verified', gstin: '09DDDEP1122N1Z3' },
  { name: 'Apollo Tyre Hub', owner: 'Sandeep Rai', type: 'Tyre dealer', categories: ['tyres'], city: 'Prayagraj', pincode: '211001', serviceRadiusKm: 20, verification: 'Pending' },
  { name: 'Easy RTO Seva', owner: 'Alok Srivastava', type: 'RTO agent', categories: ['rto'], city: 'Varanasi', pincode: '221001', serviceRadiusKm: 40, verification: 'Verified' },
  { name: 'Suraksha Insurance Desk', owner: 'Nidhi Kapoor', type: 'Insurance advisor', categories: ['insurance', 'warranty'], city: 'Lucknow', pincode: '226016', serviceRadiusKm: 50, verification: 'Verified' },
  { name: 'Kumar Auto Electricals', owner: 'Pradeep Kumar', type: 'Garage', categories: ['garage', 'battery'], specialist: 'Electrical & alternator', city: 'Robertsganj', pincode: '231216', serviceRadiusKm: 10, verification: 'Pending' },
  { name: 'Ganga Bike Point', owner: 'Shiv Yadav', type: 'Garage', categories: ['garage', 'spare_parts'], specialist: 'Two-wheeler specialist', city: 'Varanasi', pincode: '221010', serviceRadiusKm: 7, verification: 'Rejected' },
  { name: 'Fast Lane Towing', owner: 'Mohit Tiwari', type: 'Towing', categories: ['towing'], city: 'Prayagraj', pincode: '211001', serviceRadiusKm: 35, verification: 'Pending' },
];

export const PARTNERS: Partner[] = PARTNER_SEEDS.map((p, i) => ({
  ...p,
  id: `BP${String(201 + i)}`,
  phone: `+91 9${int(100000000, 999999999)}`,
  rating: Math.round((3.8 + rnd() * 1.1) * 10) / 10,
  orders: 0,
  status: p.verification === 'Rejected' ? 'Blocked' : 'Active',
  documents: docs(p.verification !== 'Pending'),
  photoProofRequired: p.photoProofRequired ?? false,
  bank: bank(p.owner, p.verification === 'Verified'),
  joinedAt: ago(int(60 * 24 * 3, 60 * 24 * 150)),
  whiteLabelId: i === 0 ? 'WL01' : i === 4 ? 'WL02' : undefined,
}));

export const RIDERS: Rider[] = Array.from({ length: 12 }, (_, i) => {
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  const verification = i === 10 ? 'Pending' : i === 11 ? 'Pending' : 'Verified';
  return {
    id: `RD${String(301 + i)}`,
    name,
    phone: `+91 9${int(100000000, 999999999)}`,
    vehicle: `${pick(['Hero Splendor', 'Honda Shine', 'TVS Jupiter', 'Bajaj Platina'])} · ${pick(PLATE_PREFIX)} ${int(1000, 9999)}`,
    city: pick(AREAS)[0],
    status: verification === 'Pending' ? 'Offline' : pick(['Online', 'Online', 'Offline', 'OnDelivery'] as const),
    verification,
    rating: Math.round((4 + rnd() * 0.9) * 10) / 10,
    deliveries: 0,
    earningsDue: 0,
    earningsPaid: int(2000, 18000),
    bank: bank(name),
    joinedAt: ago(int(60 * 24 * 5, 60 * 24 * 100)),
  };
});

const ITEMS: Record<CategoryId, { name: string; price: [number, number]; partNumber?: string }[]> = {
  spare_parts: [
    { name: 'Front brake pads', price: [1250, 2400], partNumber: '55810M68K00' },
    { name: 'Oil filter', price: [180, 420], partNumber: '16510M68K00' },
    { name: 'Air filter', price: [320, 650], partNumber: '13780M68K00' },
    { name: 'Clutch plate set', price: [2800, 4800], partNumber: '22400M68K10' },
    { name: 'Headlamp assembly (LH)', price: [3200, 6200], partNumber: '35320M68K00' },
    { name: 'Spark plug (set of 4)', price: [600, 1400], partNumber: 'BKR6E-11' },
  ],
  garage: [
    { name: 'General service', price: [2499, 4999] },
    { name: 'AC gas refill & check', price: [1499, 2499] },
    { name: 'Engine diagnosis', price: [499, 999] },
    { name: 'Denting & painting (1 panel)', price: [2200, 3800] },
  ],
  washing: [
    { name: 'Foam wash + interior vacuum', price: [399, 699] },
    { name: 'Full detailing', price: [1999, 3499] },
    { name: 'Ceramic coating', price: [8999, 15999] },
  ],
  tyres: [
    { name: 'Tyre 185/65 R15', price: [4200, 6200] },
    { name: 'Wheel alignment & balancing', price: [499, 899] },
  ],
  battery: [
    { name: 'Battery 35Ah (Exide/Amaron)', price: [4200, 5800] },
    { name: 'Alternator repair', price: [1800, 3500] },
    { name: 'Jump start at location', price: [399, 599] },
  ],
  towing: [
    { name: 'Flatbed towing up to 20 km', price: [1800, 2800] },
    { name: 'Roadside flat tyre help', price: [399, 699] },
  ],
  rto: [
    { name: 'RC transfer', price: [1500, 3500] },
    { name: 'Duplicate RC', price: [900, 1800] },
    { name: 'NOC', price: [800, 1500] },
  ],
  insurance: [
    { name: 'Comprehensive renewal', price: [7800, 14500] },
    { name: 'Claim assistance', price: [499, 999] },
  ],
  warranty: [{ name: 'Extended warranty 2 years', price: [5999, 11999] }],
  accessories: [{ name: 'Seat covers', price: [2400, 5200] }],
};

const partnersFor = (cat: CategoryId) => PARTNERS.filter((p) => p.categories.includes(cat) && p.verification === 'Verified');

const STATUS_WEIGHTS: OrderStatus[] = [
  'Received', 'Accepted', 'PaymentPending', 'Paid', 'Paid', 'Processing', 'Processing',
  'OutForDelivery', 'OutForDelivery', 'Completed', 'Completed', 'Completed', 'Closed', 'Closed', 'Closed', 'Cancelled',
];

const buildTimeline = (status: OrderStatus, createdMins: number): OrderEvent[] => {
  const by: Record<string, OrderEvent['by']> = {
    Received: 'customer', Accepted: 'partner', PaymentPending: 'system', Paid: 'customer',
    Processing: 'partner', OutForDelivery: 'rider', Completed: 'rider', Closed: 'system',
  };
  if (status === 'Cancelled') {
    return [
      { status: 'Received', at: ago(createdMins), by: 'customer' },
      { status: 'Cancelled', at: ago(createdMins - 12), by: 'customer', note: 'Customer cancelled before payment' },
    ];
  }
  const upto = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  const step = Math.max(4, Math.floor(createdMins / (upto + 2)));
  return ORDER_FLOW.slice(0, upto + 1).map((s, i) => ({ status: s, at: ago(createdMins - i * step), by: by[s] }));
};

const ORDER_CATS: CategoryId[] = ['spare_parts', 'spare_parts', 'spare_parts', 'garage', 'garage', 'washing', 'battery', 'tyres', 'towing', 'rto', 'insurance'];
const METHODS: PaymentMethod[] = ['upi', 'upi', 'upi', 'card', 'netbanking', 'cod'];

export const ORDERS: Order[] = Array.from({ length: 48 }, (_, i) => {
  const cat = pick(ORDER_CATS);
  const customer = pick(CUSTOMERS);
  const partner = pick(partnersFor(cat));
  const lines = Array.from({ length: cat === 'spare_parts' ? int(1, 2) : 1 }, () => {
    const it = pick(ITEMS[cat]);
    return { name: it.name, qty: 1, price: int(it.price[0], it.price[1]), partNumber: it.partNumber };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const deliveryFee = cat === 'spare_parts' || cat === 'tyres' || cat === 'battery' ? int(0, 3) * 20 : 0;
  const gst = Math.round(subtotal * 0.18);
  const status = i < 5 ? (['Received', 'Accepted', 'Paid', 'Processing', 'OutForDelivery'] as OrderStatus[])[i] : pick(STATUS_WEIGHTS);
  const createdMins = i < 8 ? int(10, 300) : int(400, 60 * 24 * 30);
  const needsRider = ['spare_parts', 'tyres', 'battery'].includes(cat);
  const riderPool = RIDERS.filter((r) => r.verification === 'Verified');
  const riderAssigned = needsRider && ORDER_FLOW.indexOf(status as never) >= ORDER_FLOW.indexOf('Processing');
  return {
    id: `AZ${String(482100 + i * 37)}`,
    inquiryId: `IQ${String(7700 + i)}`,
    customerId: customer.id,
    customerName: customer.name,
    partnerId: partner.id,
    partnerName: partner.name,
    riderId: riderAssigned ? pick(riderPool).id : undefined,
    categoryId: cat,
    vehicle: customer.vehicles[0],
    items: lines,
    subtotal,
    deliveryFee,
    gst,
    total: subtotal + deliveryFee + gst,
    status,
    timeline: buildTimeline(status, createdMins),
    paymentMethod: pick(METHODS),
    deliveryOtp: String(int(1000, 9999)),
    address: `${int(1, 220)}, ${pick(['Lanka', 'Sigra', 'Bhelupur', 'Mahmoorganj', 'Civil Lines', 'Gomti Nagar', 'Station Road'])}, ${customer.city} ${customer.pincode}`,
    createdAt: ago(createdMins),
    whiteLabelId: partner.whiteLabelId,
  };
}).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

// Roll order totals into customers, partners and riders.
for (const o of ORDERS) {
  const c = CUSTOMERS.find((x) => x.id === o.customerId);
  const p = PARTNERS.find((x) => x.id === o.partnerId);
  if (c) {
    c.orders += 1;
    if (o.status !== 'Cancelled') c.spent += o.total;
  }
  if (p) p.orders += 1;
  if (o.riderId) {
    const r = RIDERS.find((x) => x.id === o.riderId);
    if (r) {
      r.deliveries += 1;
      if (o.status === 'Completed') r.earningsDue += 60;
    }
  }
}

const isPaid = (s: OrderStatus) => ORDER_FLOW.indexOf(s as never) >= ORDER_FLOW.indexOf('Paid');

export const PAYMENTS: Payment[] = ORDERS.filter((o) => o.status !== 'Received' && o.status !== 'Accepted').map((o, i) => ({
  id: `PAY${String(90100 + i)}`,
  orderId: o.id,
  customerName: o.customerName,
  amount: o.total,
  method: o.paymentMethod,
  gateway: o.whiteLabelId ? (o.whiteLabelId === 'WL01' ? 'Cashfree (Shree Auto Parts)' : 'PayU (Balaji Spare Mart)') : o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay (Autozo)',
  status: o.status === 'Cancelled' ? 'Refunded' : o.status === 'PaymentPending' ? 'Pending' : i % 17 === 5 ? 'Failed' : 'Success',
  at: o.timeline.find((e) => e.status === 'Paid')?.at ?? o.createdAt,
}));

export const SETTLEMENTS: Settlement[] = (() => {
  const list: Settlement[] = [];
  let n = 1;
  for (const p of PARTNERS) {
    const done = ORDERS.filter((o) => o.partnerId === p.id && (o.status === 'Completed' || o.status === 'Closed'));
    if (!done.length) continue;
    const closed = done.filter((o) => o.status === 'Closed');
    const open = done.filter((o) => o.status === 'Completed');
    if (closed.length) {
      list.push({ id: `ST${String(500 + n++)}`, payee: 'partner', payeeId: p.id, payeeName: p.name, orderIds: closed.map((o) => o.id), amount: closed.reduce((s, o) => s + o.subtotal + o.gst, 0), status: 'Settled', dueOn: ago(60 * 24 * 3), settledAt: ago(60 * 24 * 2), reference: `UTR${int(100000000, 999999999)}` });
    }
    if (open.length) {
      list.push({ id: `ST${String(500 + n++)}`, payee: 'partner', payeeId: p.id, payeeName: p.name, orderIds: open.map((o) => o.id), amount: open.reduce((s, o) => s + o.subtotal + o.gst, 0), status: 'Pending', dueOn: ago(-60 * 24) });
    }
  }
  for (const r of RIDERS.filter((x) => x.earningsDue > 0)) {
    list.push({ id: `ST${String(500 + n++)}`, payee: 'rider', payeeId: r.id, payeeName: r.name, orderIds: ORDERS.filter((o) => o.riderId === r.id && o.status === 'Completed').map((o) => o.id), amount: r.earningsDue, status: 'Pending', dueOn: ago(-60 * 24 * 2) });
  }
  return list;
})();

export const INQUIRIES: Inquiry[] = (() => {
  const fromOrders: Inquiry[] = ORDERS.slice(0, 14).map((o) => ({
    id: o.inquiryId,
    customerId: o.customerId,
    customerName: o.customerName,
    categoryId: o.categoryId,
    vehicle: o.vehicle,
    items: o.items.map((x) => x.name),
    pincode: o.address.slice(-6),
    status: 'Booked',
    createdAt: ago((NOW - new Date(o.createdAt).getTime()) / 60000 + 25),
    quotes: [],
  }));
  const open: Inquiry[] = Array.from({ length: 12 }, (_, i) => {
    const cat = pick(['spare_parts', 'spare_parts', 'garage', 'washing', 'battery', 'tyres'] as CategoryId[]);
    const c = pick(CUSTOMERS);
    const status = i < 5 ? 'Quoted' : i < 8 ? 'Sent' : i < 10 ? 'Expired' : 'Cancelled';
    return {
      id: `IQ${String(7800 + i)}`,
      customerId: c.id,
      customerName: c.name,
      categoryId: cat,
      vehicle: c.vehicles[0],
      items: [pick(ITEMS[cat]).name],
      pincode: c.pincode,
      status,
      createdAt: ago(i < 8 ? int(5, 180) : int(60 * 24 * 2, 60 * 24 * 10)),
      quotes: [],
    };
  });
  const all = [...open, ...fromOrders];
  for (const iq of all) {
    if (iq.status === 'Sent' || iq.status === 'Cancelled') continue;
    const pool = PARTNERS.filter((p) => p.categories.includes(iq.categoryId) && p.verification === 'Verified');
    const count = Math.min(pool.length, int(2, 4));
    const base = ITEMS[iq.categoryId].find((x) => x.name === iq.items[0]) ?? ITEMS[iq.categoryId][0];
    iq.quotes = pool.slice(0, count).map((p, k) => {
      const src = iq.categoryId === 'spare_parts' ? (['OEM', 'OES', 'Aftermarket'] as const)[k % 3] : undefined;
      return {
        id: `QT${iq.id.slice(2)}${k}`,
        partnerId: p.id,
        partnerName: p.name,
        price: int(base.price[0], base.price[1]),
        deliveryFee: iq.categoryId === 'spare_parts' ? int(0, 3) * 20 : 0,
        etaMins: int(30, 240),
        partSource: src,
        partNumber: src ? (src === 'OEM' ? base.partNumber : `${pick(['BOSCH', 'MINDA', 'VALEO'])}-${int(10000, 99999)}`) : undefined,
        partBrand: src ? (src === 'OEM' ? 'Maruti Genuine' : pick(['Bosch', 'Minda', 'Valeo', 'Rane'])) : undefined,
        stock: src ? pick(['in_stock', 'in_stock', 'limited', 'out_of_stock'] as const) : undefined,
        stockQty: src ? int(0, 24) : undefined,
        warrantyMonths: pick([0, 3, 6, 12]),
        selected: iq.status === 'Booked' && k === 0,
      };
    });
  }
  return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
})();

export const COMPLAINTS: Complaint[] = ORDERS.filter((o) => o.status === 'Completed' || o.status === 'Closed')
  .slice(0, 7)
  .map((o, i) => {
    const reasons = ['Wrong part delivered', 'Work not done properly', 'Late delivery', 'Overcharged', 'Part damaged', 'Rider behaviour', 'Washing not as promised'];
    const status = i < 3 ? 'Open' : i < 5 ? 'InReview' : 'Resolved';
    const created = ago(int(30, 60 * 24 * 4));
    const updates: Complaint['updates'] = [{ status: 'Open', at: created, note: 'Complaint raised by customer' }];
    if (status !== 'Open') updates.push({ status: 'InReview', at: ago(int(10, 60 * 24)), note: 'Asked partner for photos and invoice' });
    if (status === 'Resolved') updates.push({ status: 'Resolved', at: ago(int(5, 600)), note: 'Partner replaced the part at no cost' });
    return {
      id: `CP${String(3100 + i)}`,
      orderId: o.id,
      customerName: o.customerName,
      partnerName: o.partnerName,
      categoryId: o.categoryId,
      reason: reasons[i],
      details: [
        'Ordered brake pads for Swift but received pads for Dzire. Need the right part.',
        'Car AC still not cooling after the service. Paid full amount.',
        'Was told 1 hour, delivery came after 5 hours.',
        'Bill shows extra labour charge that was not in the quote.',
        'Headlamp glass was cracked when box was opened.',
        'Rider asked for extra money at the door.',
        'Interior was not vacuumed, before/after photos missing.',
      ][i],
      hasPhoto: i % 2 === 0,
      status,
      createdAt: created,
      updates,
    };
  });

export const SENT_NOTIFICATIONS: SentNotification[] = [
  { id: 'NT1', audience: 'Customers', title: 'Monsoon car care week', body: 'Get 20% off on underbody coating and wiper blades till Sunday.', sentAt: ago(60 * 26), reach: 31 },
  { id: 'NT2', audience: 'Partners', title: 'Update your stock', body: 'Please mark out-of-stock parts so customers get correct quotes.', sentAt: ago(60 * 50), reach: 11 },
  { id: 'NT3', audience: 'Riders', title: 'Weekly payout on Friday', body: 'Rider payouts for this week will be credited on Friday by 6 PM.', sentAt: ago(60 * 74), reach: 10 },
];

export const INBOX: InboxMessage[] = [
  { id: 'IN1', from: 'Shree Auto Parts', role: 'Partner', text: 'Order AZ482100 customer is not picking the call, should we hold the delivery?', at: ago(14), read: false, replies: [] },
  { id: 'IN2', from: 'Rahul Sharma', role: 'Customer', text: 'I got the notification for quote but the price is not showing in the app.', at: ago(48), read: false, replies: [] },
  { id: 'IN3', from: 'Highway Rescue 24x7', role: 'Partner', text: 'Please increase my service area to 60 km for highway towing.', at: ago(60 * 3), read: true, replies: [{ text: 'Maximum service area is 50 km right now. We have set it to 50 km.', at: ago(60 * 2) }] },
  { id: 'IN4', from: 'Arjun Yadav', role: 'Rider', text: 'Last week payout not received yet.', at: ago(60 * 20), read: true, replies: [] },
];

export const WHITE_LABELS: WhiteLabelBusiness[] = [
  {
    id: 'WL01', name: 'Shree Auto Parts', owner: 'Mahesh Agrawal', phone: '+91 9415012345', city: 'Varanasi',
    logoColor: '#F59E0B', logoText: 'SA', categories: ['spare_parts'], serviceRadiusKm: 25,
    gateway: 'Cashfree', gatewayKeyId: 'CF_LIVE_8F3A••••2C91', gatewayConnected: true,
    gstin: '09ABCDE1234F1Z5', taxPercent: 18, riderPayment: 'business',
    bank: { holder: 'Shree Auto Parts', bank: 'HDFC Bank', accountLast4: '4471', ifsc: 'HDFC0001234', autoUpdate: true },
    status: 'Live', orders: 0, createdAt: ago(60 * 24 * 40),
  },
  {
    id: 'WL02', name: 'Balaji Spare Mart', owner: 'Gopal Gupta', phone: '+91 9839012345', city: 'Robertsganj',
    logoColor: '#10B981', logoText: 'BS', categories: ['spare_parts', 'tyres'], serviceRadiusKm: 15,
    gateway: 'PayU', gatewayKeyId: 'PAYU_7KQ2••••91AB', gatewayConnected: true,
    gstin: '09CCCBG7788M1Z1', taxPercent: 18, riderPayment: 'autozo',
    bank: { holder: 'Gopal Gupta', bank: 'SBI', accountLast4: '0912', ifsc: 'SBIN0004567', autoUpdate: false },
    status: 'Live', orders: 0, createdAt: ago(60 * 24 * 21),
  },
  {
    id: 'WL03', name: 'Prime Car Wash Studio', owner: 'Ankit Seth', phone: '+91 9792012345', city: 'Lucknow',
    logoColor: '#3B82F6', logoText: 'PC', categories: ['washing'], serviceRadiusKm: 5,
    gateway: 'Razorpay', gatewayKeyId: '', gatewayConnected: false,
    gstin: '', taxPercent: 18, riderPayment: 'business',
    bank: { holder: 'Ankit Seth', bank: 'ICICI Bank', accountLast4: '3388', ifsc: 'ICIC0007788', autoUpdate: true },
    status: 'Setup', orders: 0, createdAt: ago(60 * 24 * 2),
  },
];

for (const o of ORDERS) {
  const wl = WHITE_LABELS.find((w) => w.id === o.whiteLabelId);
  if (wl) wl.orders += 1;
}

export { isPaid, NOW };
