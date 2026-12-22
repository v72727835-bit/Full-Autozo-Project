/**
 * Demo data for the Business Partner panel.
 * The businesses are the same ones the Super Admin demo shows (BP201...),
 * and vehicles / items match the customer app, so all three demos tell the
 * same story. Replace with API calls later (see src/services/api.ts).
 */
import type {
  Alert, CatalogItem, Category, CategoryId, Complaint, Conversation, Lead, Order,
  OrderEvent, OrderStatus, PartnerDocument, PartnerProfile, PartSource, Settlement, Vehicle,
} from '../types';
import { ORDER_FLOW } from '../types';

export const CATEGORIES: Category[] = [
  { id: 'spare_parts', name: 'Spare Parts', kind: 'product', description: 'OEM, OES and aftermarket parts that fit the vehicle' },
  { id: 'garage', name: 'Garage & Mechanic', kind: 'service', description: 'Workshops and specialist mechanics' },
  { id: 'washing', name: 'Washing & Detailing', kind: 'service', description: 'Wash and detailing with photo / video proof' },
  { id: 'tyres', name: 'Tyres & Wheels', kind: 'product', description: 'Tyres, alignment and balancing' },
  { id: 'battery', name: 'Battery & Alternator', kind: 'product', description: 'Battery, jump start and alternator repair' },
  { id: 'towing', name: 'Towing & Roadside Help', kind: 'emergency', description: 'Towing and roadside assistance (RSA)' },
  { id: 'rto', name: 'RTO Services', kind: 'document', description: 'Transfer, renewal, duplicate RC, NOC' },
  { id: 'insurance', name: 'Insurance', kind: 'document', description: 'Renewal, compare and claim help' },
  { id: 'warranty', name: 'Extended Warranty', kind: 'document', description: 'Extended warranty plans' },
  { id: 'accessories', name: 'Accessories', kind: 'product', description: 'Car and bike accessories' },
];

export const categoryName = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.name ?? id;

/** Partner types offered at registration, with the categories they usually pick. */
export const PARTNER_TYPES: { type: string; categories: CategoryId[] }[] = [
  { type: 'Seller / Retailer', categories: ['spare_parts'] },
  { type: 'Supplier / Distributor', categories: ['spare_parts'] },
  { type: 'Garage / Mechanic', categories: ['garage'] },
  { type: 'Washing centre', categories: ['washing'] },
  { type: 'Tyre dealer', categories: ['tyres'] },
  { type: 'Battery & alternator', categories: ['battery'] },
  { type: 'Towing & roadside', categories: ['towing'] },
  { type: 'RTO agent', categories: ['rto'] },
  { type: 'Insurance advisor', categories: ['insurance', 'warranty'] },
];

/** Demo clock: the same as the Super Admin demo. */
export const NOW = new Date('2026-12-21T11:30:00+05:30').getTime();
export const ago = (mins: number) => new Date(NOW - mins * 60000).toISOString();

const hash = (s: string) => {
  let h = 7;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  return h || 1;
};

/** Small seeded random so each demo business looks the same on every load. */
function rng(seedText: string) {
  let seed = hash(seedText);
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  return {
    rnd,
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)],
    int: (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min,
  };
}

export const baseDocuments = (cats: CategoryId[], ok: boolean): PartnerDocument[] => [
  { id: 'aadhaar', name: 'Owner Aadhaar', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'aadhaar.jpg' },
  { id: 'pan', name: 'PAN card', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'pan.jpg' },
  { id: 'gst', name: 'GST certificate', required: cats.some((c) => ['spare_parts', 'tyres', 'battery', 'accessories'].includes(c)), status: ok ? 'Verified' : 'Missing', file: ok ? 'gst-certificate.pdf' : undefined },
  { id: 'shop', name: 'Shop / office photo', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'shop-front.jpg' },
  { id: 'cheque', name: 'Cancelled cheque', required: true, status: ok ? 'Verified' : 'Missing', file: ok ? 'cancelled-cheque.jpg' : undefined },
];

const bank = (holder: string, name: string, last4: string, ifsc: string, autoUpdate = true) => ({ holder, bank: name, accountLast4: last4, ifsc, autoUpdate });

/** Demo businesses. Log in with any of these numbers and OTP 123456. */
export const DEMO_PARTNERS: PartnerProfile[] = [
  {
    id: 'BP201', name: 'Shree Auto Parts', owner: 'Mahesh Agrawal', phone: '9415012345', type: 'Supplier / Distributor',
    categories: ['spare_parts'], address: '14, Maidagin Road', city: 'Varanasi', pincode: '221001', serviceRadiusKm: 25,
    rating: 4.6, ratingCount: 212, verification: 'Verified', online: true, gstin: '09ABCDE1234F1Z5', pan: 'ABCDE1234F',
    documents: baseDocuments(['spare_parts'], true), photoProofRequired: false,
    bank: bank('Shree Auto Parts', 'HDFC Bank', '4471', 'HDFC0001234'), joinedAt: ago(60 * 24 * 140), whiteLabelId: 'WL01',
  },
  {
    id: 'BP203', name: 'Speed Motors Garage', owner: 'Imran Khan', phone: '9415023456', type: 'Garage / Mechanic',
    categories: ['garage', 'battery'], specialist: 'Engine & AC specialist', address: 'Plot 7, Sigra Crossing', city: 'Varanasi', pincode: '221010',
    serviceRadiusKm: 10, rating: 4.4, ratingCount: 98, verification: 'Verified', online: true, gstin: '09BBBCS4321L1Z9', pan: 'BBBCS4321L',
    documents: baseDocuments(['garage', 'battery'], true), photoProofRequired: false,
    bank: bank('Imran Khan', 'ICICI Bank', '9032', 'ICIC0002211'), joinedAt: ago(60 * 24 * 96),
  },
  {
    id: 'BP204', name: 'City Car Care', owner: 'Vinod Singh', phone: '9415034567', type: 'Washing centre',
    categories: ['garage', 'washing'], specialist: 'Denting & painting', address: '3, Lanka Main Road', city: 'Varanasi', pincode: '221005',
    serviceRadiusKm: 8, rating: 4.2, ratingCount: 61, verification: 'Verified', online: true, pan: 'CCCPS5566Q',
    documents: baseDocuments(['garage', 'washing'], true), photoProofRequired: true,
    bank: bank('Vinod Singh', 'SBI', '7720', 'SBIN0001122'), joinedAt: ago(60 * 24 * 80),
  },
  {
    id: 'BP206', name: 'Highway Rescue 24x7', owner: 'Harpreet Singh', phone: '9415045678', type: 'Towing & roadside',
    categories: ['towing'], address: 'NH-2 Bypass, Near Toll Plaza', city: 'Mirzapur', pincode: '231001', serviceRadiusKm: 50,
    rating: 4.7, ratingCount: 143, verification: 'Verified', online: true, pan: 'DDDPS8899R',
    documents: baseDocuments(['towing'], true), photoProofRequired: false,
    bank: bank('Harpreet Singh', 'Punjab National Bank', '3345', 'PUNB0123400'), joinedAt: ago(60 * 24 * 120),
  },
  {
    id: 'BP210', name: 'Easy RTO Seva', owner: 'Alok Srivastava', phone: '9415056789', type: 'RTO agent',
    categories: ['rto'], address: 'Opp. RTO Office, Babatpur Road', city: 'Varanasi', pincode: '221001', serviceRadiusKm: 40,
    rating: 4.5, ratingCount: 77, verification: 'Verified', online: true, pan: 'EEEPS2233T',
    documents: baseDocuments(['rto'], true), photoProofRequired: false,
    bank: bank('Alok Srivastava', 'Bank of Baroda', '6618', 'BARB0VARANA'), joinedAt: ago(60 * 24 * 70),
  },
  {
    id: 'BP211', name: 'Suraksha Insurance Desk', owner: 'Nidhi Kapoor', phone: '9415067890', type: 'Insurance advisor',
    categories: ['insurance', 'warranty'], address: '2nd floor, Sahara Plaza, Gomti Nagar', city: 'Lucknow', pincode: '226016', serviceRadiusKm: 50,
    rating: 4.8, ratingCount: 54, verification: 'Verified', online: false, pan: 'FFFPK4455U',
    documents: baseDocuments(['insurance', 'warranty'], true), photoProofRequired: false,
    bank: bank('Nidhi Kapoor', 'Axis Bank', '2290', 'UTIB0000456'), joinedAt: ago(60 * 24 * 60),
  },
];

/** Items per category with part numbers that match the customer app catalogue. */
export const ITEMS: Record<CategoryId, { name: string; price: [number, number]; partNumber?: string; brand?: string; mins?: number }[]> = {
  spare_parts: [
    { name: 'Front brake pads', price: [1250, 2400], partNumber: '55810M68K00', brand: 'Maruti Genuine' },
    { name: 'Oil filter', price: [180, 420], partNumber: '16510M68K00', brand: 'Maruti Genuine' },
    { name: 'Air filter', price: [320, 650], partNumber: '13780M68K00', brand: 'Maruti Genuine' },
    { name: 'Clutch plate set', price: [2800, 4800], partNumber: '22400M68K10', brand: 'Valeo' },
    { name: 'Headlamp assembly (LH)', price: [3200, 6200], partNumber: '35320M68K00', brand: 'Lumax' },
    { name: 'Spark plug (set of 4)', price: [600, 1400], partNumber: 'BKR6E-11', brand: 'NGK' },
  ],
  garage: [
    { name: 'General service', price: [2499, 4999], mins: 240 },
    { name: 'AC gas refill & check', price: [1499, 2499], mins: 90 },
    { name: 'Engine diagnosis', price: [499, 999], mins: 60 },
    { name: 'Denting & painting (1 panel)', price: [2200, 3800], mins: 480 },
  ],
  washing: [
    { name: 'Foam wash + interior vacuum', price: [399, 699], mins: 60 },
    { name: 'Full detailing', price: [1999, 3499], mins: 240 },
    { name: 'Ceramic coating', price: [8999, 15999], mins: 600 },
  ],
  tyres: [
    { name: 'Tyre 185/65 R15', price: [4200, 6200], brand: 'Apollo' },
    { name: 'Wheel alignment & balancing', price: [499, 899], mins: 45 },
  ],
  battery: [
    { name: 'Battery 35Ah (Exide/Amaron)', price: [4200, 5800], partNumber: 'EXIDE-ML38B20L', brand: 'Exide' },
    { name: 'Alternator repair', price: [1800, 3500], mins: 180 },
    { name: 'Jump start at location', price: [399, 599], mins: 30 },
  ],
  towing: [
    { name: 'Flatbed towing up to 20 km', price: [1800, 2800], mins: 45 },
    { name: 'Roadside flat tyre help', price: [399, 699], mins: 30 },
  ],
  rto: [
    { name: 'RC transfer', price: [1500, 3500], mins: 60 * 24 * 10 },
    { name: 'Duplicate RC', price: [900, 1800], mins: 60 * 24 * 7 },
    { name: 'NOC', price: [800, 1500], mins: 60 * 24 * 5 },
  ],
  insurance: [
    { name: 'Comprehensive renewal', price: [7800, 14500], mins: 60 },
    { name: 'Claim assistance', price: [499, 999], mins: 60 * 24 * 3 },
  ],
  warranty: [{ name: 'Extended warranty 2 years', price: [5999, 11999], mins: 60 }],
  accessories: [{ name: 'Seat covers', price: [2400, 5200] }],
};

const MODELS: Omit<Vehicle, 'plateNumber' | 'year'>[] = [
  { brand: 'Maruti Suzuki', model: 'Swift', variant: 'VXi', fuel: 'Petrol' },
  { brand: 'Maruti Suzuki', model: 'Baleno', variant: 'Zeta', fuel: 'Petrol' },
  { brand: 'Maruti Suzuki', model: 'Brezza', variant: 'ZXi', fuel: 'CNG' },
  { brand: 'Hyundai', model: 'Creta', variant: 'SX', fuel: 'Diesel' },
  { brand: 'Hyundai', model: 'i20', variant: 'Asta', fuel: 'Petrol' },
  { brand: 'Tata', model: 'Nexon', variant: 'Creative', fuel: 'Electric' },
  { brand: 'Tata', model: 'Punch', variant: 'Adventure', fuel: 'Petrol' },
  { brand: 'Mahindra', model: 'Scorpio-N', variant: 'Z8', fuel: 'Diesel' },
  { brand: 'Honda', model: 'City', variant: 'VX', fuel: 'Petrol' },
  { brand: 'Kia', model: 'Seltos', variant: 'HTX', fuel: 'Petrol' },
  { brand: 'Toyota', model: 'Innova Crysta', variant: 'VX', fuel: 'Diesel' },
];

const FIRST = ['Rahul', 'Amit', 'Priya', 'Sunita', 'Rohit', 'Neha', 'Vijay', 'Pooja', 'Arjun', 'Kavita', 'Sanjay', 'Anjali', 'Deepak', 'Ritu', 'Manoj', 'Sneha', 'Ankit', 'Meera'];
const LAST = ['Sharma', 'Verma', 'Singh', 'Gupta', 'Yadav', 'Kumar', 'Mishra', 'Patel', 'Pandey', 'Jaiswal', 'Tiwari'];
const AREAS = ['Lanka', 'Sigra', 'Bhelupur', 'Mahmoorganj', 'Cantt', 'Pandeypur', 'Shivpur', 'Sarnath', 'Chitaipur', 'Lahurabir'];
const PLATES = ['UP65', 'UP65', 'UP64', 'UP63', 'UP70'];
const RIDERS = [
  { name: 'Ravi Yadav', phone: '+91 98390 11223', vehicle: 'Hero Splendor · UP65 4412' },
  { name: 'Nitin Maurya', phone: '+91 97920 44556', vehicle: 'Honda Shine · UP65 7781' },
  { name: 'Suresh Pal', phone: '+91 94150 99812', vehicle: 'TVS Jupiter · UP65 2219' },
];

const NOTES: Partial<Record<CategoryId, string[]>> = {
  spare_parts: ['Need genuine part only', 'Please share part number', 'Car is at home, deliver by evening', ''],
  garage: ['Noise from front wheel while braking', 'AC not cooling for a week', 'Check engine light is on', ''],
  washing: ['Pickup from home if possible', 'Sunday morning slot preferred', ''],
  battery: ['Car not starting since morning', 'Battery is 3 years old', ''],
  tyres: ['Front left tyre has a cut', ''],
  towing: ['Car stopped on Chunar flyover, hazard lights on', 'Accident, front bumper damaged, needs flatbed', 'Clutch failed near toll plaza'],
  rto: ['Bought second-hand car, RC on old owner name', 'RC lost, FIR copy available', ''],
  insurance: ['Policy ends on 30 Dec, want zero dep', 'Rear bumper damage claim', ''],
  warranty: ['Car is 2 years old, want 2 more years', ''],
};

const DECLINE = ['Part not in stock', 'Outside my working hours', 'Too far for this job'];

interface PartnerData {
  leads: Lead[];
  orders: Order[];
  catalog: CatalogItem[];
  complaints: Complaint[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
}

const PROOF_FOR: Partial<Record<CategoryId, { kind: Order['proofs'][number]['kind']; name: string }[]>> = {
  washing: [{ kind: 'before', name: 'before-wash.mp4' }, { kind: 'after', name: 'after-wash.jpg' }],
  rto: [{ kind: 'document', name: 'form-29-30-signed.pdf' }, { kind: 'receipt', name: 'rto-receipt.pdf' }],
  insurance: [{ kind: 'policy', name: 'policy-schedule.pdf' }],
  warranty: [{ kind: 'certificate', name: 'warranty-certificate.pdf' }],
  garage: [{ kind: 'jobcard', name: 'job-card.pdf' }, { kind: 'bill', name: 'final-bill.pdf' }],
};

const by: Record<string, OrderEvent['by']> = {
  Received: 'customer', Accepted: 'partner', PaymentPending: 'system', Paid: 'customer',
  Processing: 'partner', OutForDelivery: 'partner', Completed: 'partner', Closed: 'system',
};

function timeline(status: OrderStatus, createdMins: number, rider: boolean, towing = false): OrderEvent[] {
  if (status === 'Cancelled') {
    return [
      { status: 'Received', at: ago(createdMins), by: 'customer' },
      { status: 'Cancelled', at: ago(createdMins - 12), by: 'customer', note: 'Customer cancelled before payment' },
    ];
  }
  const upto = ORDER_FLOW.indexOf(status);
  const step = Math.max(4, Math.floor(createdMins / (upto + 2)));
  // Towing has no payment step before dispatch: payment is taken at the drop.
  return ORDER_FLOW.slice(0, upto + 1).filter((s) => !towing || (s !== 'PaymentPending' && s !== 'Paid')).map((s, i) => ({
    status: s,
    at: ago(createdMins - i * step),
    by: s === 'OutForDelivery' && rider ? 'rider' : by[s],
  }));
}

/** Build a believable set of requests, orders, payouts... for one demo business. */
export function buildPartnerData(p: PartnerProfile): PartnerData {
  const { rnd, pick, int } = rng(p.id);
  const cats = p.categories;
  const isProduct = (c: CategoryId) => ['spare_parts', 'tyres', 'accessories'].includes(c);
  const customer = () => `${pick(FIRST)} ${pick(LAST)}`;
  const vehicle = (): Vehicle => ({
    ...pick(MODELS),
    year: int(2016, 2025),
    plateNumber: `${pick(PLATES)} ${String.fromCharCode(65 + int(0, 25))}${String.fromCharCode(65 + int(0, 25))} ${int(1000, 9999)}`,
  });

  // Catalogue: products with part number / brand / source / stock, services with time and price.
  const catalog: CatalogItem[] = [];
  let n = 1;
  for (const c of cats) {
    for (const it of ITEMS[c]) {
      const product = !!it.partNumber || (isProduct(c) && !it.mins) || (c === 'battery' && !it.mins);
      const sources: PartSource[] = product && c === 'spare_parts' ? ['OEM', 'Aftermarket'] : product ? ['OES'] : [];
      if (!sources.length) {
        catalog.push({ id: `CT${n++}`, kind: 'service', categoryId: c, name: it.name, fits: 'All cars', price: Math.round((it.price[0] + it.price[1]) / 2 / 10) * 10 - 1, durationMins: it.mins, warrantyMonths: c === 'garage' ? 1 : 0, active: true });
        continue;
      }
      for (const s of sources) {
        const oem = s === 'OEM';
        catalog.push({
          id: `CT${n++}`, kind: 'product', categoryId: c, name: it.name,
          partNumber: oem || s === 'OES' ? it.partNumber : `${pick(['BOSCH', 'MINDA', 'VALEO', 'RANE'])}-${int(10000, 99999)}`,
          brand: oem ? (c === 'spare_parts' ? 'Maruti Genuine' : it.brand) : s === 'OES' ? it.brand : pick(['Bosch', 'Minda', 'Valeo', 'Rane']),
          source: s, fits: c === 'spare_parts' ? 'Maruti Swift / Dzire 2017-2024' : 'Most hatchbacks & sedans',
          price: oem ? it.price[1] : it.price[0], stockQty: pick([0, 2, 6, 12, 24, 40]), warrantyMonths: oem ? 6 : c === 'battery' ? 36 : 3, active: true,
        });
      }
    }
  }

  // Requests (leads) from customers in the service area.
  const leads: Lead[] = [];
  const leadCount = 16;
  for (let i = 0; i < leadCount; i++) {
    const c = pick(cats);
    const it = pick(ITEMS[c]);
    const status: Lead['status'] = i < 5 ? 'New' : i < 9 ? 'Quoted' : i < 12 ? 'Won' : i < 14 ? 'Lost' : i < 15 ? 'Expired' : 'Declined';
    const created = status === 'New' ? (c === 'towing' ? int(2, 15) : int(2, 50)) : status === 'Quoted' ? int(30, 300) : int(400, 60 * 24 * 6);
    const urgent = c === 'towing';
    const expiresMins = urgent ? 20 : c === 'rto' || c === 'insurance' || c === 'warranty' ? 60 * 24 : 120;
    const product = c === 'spare_parts' || c === 'tyres' || (c === 'battery' && !!it.partNumber);
    const price = int(it.price[0], it.price[1]);
    const src: PartSource | undefined = product ? pick(['OEM', 'OES', 'Aftermarket'] as const) : undefined;
    const quote = status === 'New' || status === 'Declined' || status === 'Expired'
      ? undefined
      : {
          id: `QT${9100 + i}`, sentAt: ago(created - int(3, 25)), price, deliveryFee: product ? pick([0, 20, 40]) : 0,
          etaMins: urgent ? int(20, 45) : product ? int(45, 240) : it.mins ?? 120,
          partSource: src, partNumber: src ? it.partNumber : undefined, partBrand: src ? it.brand : undefined,
          stock: src ? 'in_stock' as const : undefined, stockQty: src ? int(2, 20) : undefined,
          warrantyMonths: src === 'OEM' ? 6 : product ? 3 : 0,
        };
    leads.push({
      id: `IQ${7800 + i}`,
      customerName: customer(),
      categoryId: c,
      vehicle: vehicle(),
      items: c === 'spare_parts' && rnd() < 0.3 ? [it.name, pick(ITEMS.spare_parts).name] : [it.name],
      note: (c === 'towing' ? (it.name.startsWith('Flatbed') ? pick(NOTES.towing!) : 'Flat tyre on the highway, spare wheel is also flat') : pick(NOTES[c] ?? [''])) || undefined,
      pincode: p.pincode.slice(0, 5) + int(0, 9),
      area: urgent ? pick(['Chunar flyover', 'NH-2 near Kachhawa', 'Mirzapur bypass', 'Ramnagar bridge']) : `${pick(AREAS)}, ${p.city}`,
      distanceKm: Math.min(p.serviceRadiusKm, Math.round((0.8 + rnd() * p.serviceRadiusKm * 0.8) * 10) / 10),
      createdAt: ago(created),
      expiresAt: ago(created - expiresMins),
      urgent,
      status,
      quote,
      otherQuotes: status === 'New' ? int(0, 2) : int(1, 4),
      declineReason: status === 'Declined' ? pick(DECLINE) : undefined,
    });
  }

  // Orders: won leads plus older history, spread over every status step.
  const STATUS_MIX: OrderStatus[] = ['Received', 'Accepted', 'PaymentPending', 'Paid', 'Processing', 'OutForDelivery', 'Completed', 'Completed', 'Closed', 'Closed', 'Closed', 'Closed', 'Closed', 'Cancelled', 'Closed', 'Completed'];
  const orders: Order[] = STATUS_MIX.map((mixStatus, i) => {
    const won = leads.filter((l) => l.status === 'Won')[i];
    const c = won?.categoryId ?? pick(cats);
    const status: OrderStatus = c === 'towing' && (mixStatus === 'PaymentPending' || mixStatus === 'Paid') ? 'Accepted' : mixStatus;
    const product = isProduct(c) || (c === 'battery' && rnd() < 0.5);
    const lines = (won?.items ?? [pick(ITEMS[c]).name]).map((name) => {
      const it = ITEMS[c].find((x) => x.name === name) ?? ITEMS[c][0];
      return { name, qty: 1, price: won?.quote?.price ?? int(it.price[0], it.price[1]), partNumber: it.partNumber, partBrand: it.brand, partSource: it.partNumber ? (pick(['OEM', 'OES', 'Aftermarket'] as const)) : undefined };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const deliveryFee = product ? pick([0, 20, 40]) : 0;
    const gst = Math.round(subtotal * 0.18);
    const createdMins = i < 7 ? int(10 + i * 20, 60 + i * 40) : int(60 * 24, 60 * 24 * 28);
    const useRider = product && ORDER_FLOW.indexOf(status as never) >= ORDER_FLOW.indexOf('OutForDelivery');
    const done = status === 'Completed' || status === 'Closed';
    const id = `AZ${482100 + hash(p.id + i) % 9000}`;
    const order: Order = {
      id,
      leadId: won?.id ?? `IQ${7600 + i}`,
      customerName: won?.customerName ?? customer(),
      customerPhone: `+91 9${int(100000000, 999999999)}`.replace(/(\d{5})(\d{5})$/, '$1 $2'),
      categoryId: c,
      vehicle: won?.vehicle ?? vehicle(),
      items: lines,
      subtotal,
      deliveryFee,
      gst,
      total: subtotal + deliveryFee + gst,
      status,
      timeline: timeline(status, createdMins, useRider, c === 'towing'),
      paymentMethod: pick(['upi', 'upi', 'upi', 'card', 'netbanking', ...(product ? ['cod' as const] : [])]),
      deliveryOtp: String(int(1000, 9999)),
      otpChecked: done,
      address: c === 'towing' ? `${pick(['Chunar flyover', 'NH-2 near Kachhawa'])} → ${p.name} yard` : `${int(1, 220)}, ${pick(AREAS)}, ${p.city} ${p.pincode}`,
      slot: !product && c !== 'towing' ? pick(['Today, 4-6 PM', 'Tomorrow, 10-12 AM', 'Sat, 9-11 AM']) : undefined,
      rider: useRider ? pick(RIDERS) : undefined,
      proofs: done ? (PROOF_FOR[c] ?? []).map((f) => ({ ...f, at: ago(createdMins - 60) })) : [],
      oldBatteryPicked: c === 'battery' && done ? true : undefined,
      createdAt: ago(createdMins),
      rating: status === 'Closed' ? pick([4, 5, 5, 5, 3]) : undefined,
      review: status === 'Closed' ? pick(['Quick and genuine part', 'Good work, fair price', 'Came on time', 'Slightly late but okay', undefined]) : undefined,
    };
    if (won) won.orderId = id;
    return order;
  }).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  // Payouts: settled for closed orders, pending for completed ones.
  // Pay-on-delivery orders are not paid out: the partner already collected the cash.
  const closed = orders.filter((o) => o.status === 'Closed' && o.paymentMethod !== 'cod');
  const completed = orders.filter((o) => o.status === 'Completed' && o.paymentMethod !== 'cod');
  const payout = (list: Order[]) => list.reduce((s, o) => s + o.subtotal + o.gst, 0);
  const settlements: Settlement[] = [];
  const weeks = [closed.slice(0, 3), closed.slice(3, 6), closed.slice(6)];
  weeks.forEach((w, k) => {
    if (!w.length) return;
    settlements.push({ id: `ST${600 + k}`, orderIds: w.map((o) => o.id), amount: payout(w), status: 'Settled', dueOn: ago(60 * 24 * (3 + k * 7)), settledAt: ago(60 * 24 * (2 + k * 7)), reference: `UTR${int(100000000, 999999999)}` });
  });
  if (completed.length) settlements.unshift({ id: 'ST599', orderIds: completed.map((o) => o.id), amount: payout(completed), status: 'Pending', dueOn: ago(-60 * 24 * 2) });

  const complaints: Complaint[] = orders.filter((o) => o.status === 'Completed' || o.status === 'Closed').slice(0, 3).map((o, i) => {
    const reasons: Record<string, [string, string]> = {
      spare_parts: ['Wrong part delivered', 'Ordered brake pads for Swift but received pads for Dzire. Need the right part.'],
      garage: ['Work not done properly', 'Car AC still not cooling after the service. Paid full amount.'],
      washing: ['Washing not as promised', 'Interior was not vacuumed, before/after photos missing.'],
      battery: ['Old battery not taken back', 'Technician left the old battery at home, exchange price was counted.'],
      towing: ['Late arrival', 'Was told 30 minutes, tow truck came after 1.5 hours.'],
      rto: ['Delay in RC', 'It has been 15 days, RC transfer status not updated.'],
      insurance: ['Wrong add-on in policy', 'I asked for zero depreciation but policy PDF does not show it.'],
      warranty: ['Certificate not received', 'Paid for extended warranty, certificate not shared yet.'],
      tyres: ['Late delivery', 'Delivery came 4 hours late.'],
      accessories: ['Damaged item', 'Seat cover stitching torn.'],
    };
    const [reason, details] = reasons[o.categoryId];
    const status: Complaint['status'] = i === 0 ? 'Open' : i === 1 ? 'InReview' : 'Resolved';
    const created = ago(int(60, 60 * 24 * 3));
    const updates: Complaint['updates'] = [{ status: 'Open', at: created, note: 'Complaint raised by customer', by: 'customer' }];
    if (status !== 'Open') updates.push({ status: 'InReview', at: ago(int(30, 50)), note: 'Autozo support asked you for photos and invoice', by: 'admin' });
    if (status === 'Resolved') updates.push({ status: 'Resolved', at: ago(int(5, 25)), note: 'Replaced at no cost. Customer confirmed.', by: 'partner' });
    return { id: `CP${3100 + i}`, orderId: o.id, customerName: o.customerName, categoryId: o.categoryId, reason, details, hasPhoto: i !== 1, status, createdAt: created, updates };
  });

  const newLeads = leads.filter((l) => l.status === 'New');
  const alerts: Alert[] = [
    ...newLeads.slice(0, 3).map((l, i) => ({ id: `AL${i + 1}`, type: 'request' as const, categoryId: l.categoryId, title: l.urgent ? 'Emergency request near you' : `New request: ${l.items[0]}`, body: `${l.vehicle.brand} ${l.vehicle.model} · ${l.area} · ${l.distanceKm} km away`, at: l.createdAt, read: false, link: `/requests?open=${l.id}` })),
    ...orders.filter((o) => o.status === 'Paid').map((o) => ({ id: `AL-P${o.id}`, type: 'payment' as const, categoryId: o.categoryId, title: 'Payment received', body: `${o.customerName} paid ${'₹' + o.total.toLocaleString('en-IN')} for ${o.id}. Start the work.`, at: o.timeline[o.timeline.length - 1].at, read: false, link: `/orders?open=${o.id}` })),
    { id: 'AL-C', type: 'complaint' as const, title: 'Complaint on an order', body: complaints[0] ? `${complaints[0].customerName}: ${complaints[0].reason}` : 'No complaints', at: complaints[0]?.createdAt ?? ago(300), read: false, link: '/complaints' },
    ...(settlements.find((s) => s.status === 'Settled') ? [{ id: 'AL-S', type: 'payout' as const, title: 'Payout sent to your bank', body: `${'₹' + settlements.find((s) => s.status === 'Settled')!.amount.toLocaleString('en-IN')} sent to ${p.bank.bank} ••${p.bank.accountLast4}`, at: settlements.find((s) => s.status === 'Settled')!.settledAt!, read: true, link: '/earnings' }] : []),
    { id: 'AL-A', type: 'admin' as const, title: 'Update your stock', body: 'Please mark out-of-stock parts so customers get correct quotes.', at: ago(60 * 50), read: true },
    { id: 'AL-B', type: 'admin' as const, title: 'Service area', body: 'You can set any area from 5 to 50 km in Profile.', at: ago(60 * 24 * 4), read: true },
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  const active = orders.filter((o) => ['Paid', 'Processing', 'OutForDelivery'].includes(o.status));
  const conversations: Conversation[] = [
    ...active.slice(0, 2).map((o, i) => ({
      id: `CV${i + 1}`, with: 'customer' as const, title: o.customerName, orderId: o.id, unread: i === 0 ? 1 : 0,
      messages: [
        { from: 'them' as const, text: i === 0 ? 'Hello, when will you reach? I am at home till 6 PM.' : 'Please call before coming.', at: ago(40) },
        ...(i === 1 ? [{ from: 'me' as const, text: 'Sure, will call 15 minutes before.', at: ago(30) }] : []),
      ],
    })),
    {
      id: 'CV-S', with: 'support', title: 'Autozo support', unread: 0,
      messages: [
        { from: 'me', text: 'Customer is not picking the call, should we hold the delivery?', at: ago(60 * 5) },
        { from: 'them', text: 'Yes, please hold for 30 minutes. We are calling the customer too.', at: ago(60 * 4.6) },
      ],
    },
  ];

  return { leads, orders, catalog, complaints, alerts, conversations, settlements };
}
