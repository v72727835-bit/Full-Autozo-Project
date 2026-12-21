/**
 * Demo data for the Rider panel.
 * Riders, shops and order ids line up with the Business Partner demo
 * (Ravi Yadav, Shree Auto Parts BP201...) so the panels tell one story.
 * Replace with API calls later (see src/services/api.ts).
 */
import type {
  Alert, CategoryId, Conversation, DeliveryJob, JobEvent, JobStatus, RiderDocument, RiderProfile, Settlement, Stop,
} from '../types';
import { JOB_FLOW } from '../types';

export const CATEGORY_NAME: Record<CategoryId, string> = {
  spare_parts: 'Spare Parts',
  tyres: 'Tyres & Wheels',
  battery: 'Battery & Alternator',
  accessories: 'Accessories',
};

/** Demo clock: the same as the Super Admin and Partner demos. */
export const NOW = new Date('2026-12-21T11:30:00+05:30').getTime();
export const ago = (mins: number) => new Date(NOW - mins * 60000).toISOString();

const hash = (s: string) => {
  let h = 7;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  return h || 1;
};

/** Small seeded random so each demo rider looks the same on every load. */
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

export const baseDocuments = (ok: boolean): RiderDocument[] => [
  { id: 'aadhaar', name: 'Aadhaar card', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'aadhaar.jpg' },
  { id: 'dl', name: 'Driving licence', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'driving-licence.jpg' },
  { id: 'rc', name: 'Vehicle RC', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'rc.jpg' },
  { id: 'insurance', name: 'Vehicle insurance', required: true, status: ok ? 'Verified' : 'Missing', file: ok ? 'insurance.pdf' : undefined },
  { id: 'photo', name: 'Your photo', required: true, status: ok ? 'Verified' : 'Uploaded', file: 'selfie.jpg' },
  { id: 'cheque', name: 'Cancelled cheque or passbook', required: true, status: ok ? 'Verified' : 'Missing', file: ok ? 'passbook.jpg' : undefined },
];

const bank = (holder: string, name: string, last4: string, ifsc: string, autoUpdate = true) => ({ holder, bank: name, accountLast4: last4, ifsc, autoUpdate });

/** Demo riders. Log in with any of these numbers and OTP 123456. */
export const DEMO_RIDERS: RiderProfile[] = [
  {
    id: 'RD301', name: 'Ravi Yadav', phone: '9839011223', vehicle: { type: 'Bike', model: 'Hero Splendor', plate: 'UP65 4412' },
    city: 'Varanasi', pincode: '221005', baseArea: 'Lanka', serviceRadiusKm: 15, rating: 4.8, ratingCount: 386,
    verification: 'Verified', online: true, documents: baseDocuments(true), bank: bank('Ravi Yadav', 'State Bank of India', '4471', 'SBIN0001234'), joinedAt: ago(60 * 24 * 140),
  },
  {
    id: 'RD302', name: 'Nitin Maurya', phone: '9792044556', vehicle: { type: 'Bike', model: 'Honda Shine', plate: 'UP65 7781' },
    city: 'Varanasi', pincode: '221010', baseArea: 'Sigra', serviceRadiusKm: 25, rating: 4.6, ratingCount: 151,
    verification: 'Verified', online: false, documents: baseDocuments(true), bank: bank('Nitin Maurya', 'Punjab National Bank', '0932', 'PUNB0123400', false), joinedAt: ago(60 * 24 * 70),
  },
  {
    id: 'RD303', name: 'Suresh Pal', phone: '9415099812', vehicle: { type: 'Electric scooter', model: 'TVS iQube', plate: 'UP65 2219' },
    city: 'Varanasi', pincode: '221001', baseArea: 'Maidagin', serviceRadiusKm: 8, rating: 4.9, ratingCount: 47,
    verification: 'Verified', online: true, documents: baseDocuments(true), bank: bank('Suresh Pal', 'Bank of Baroda', '5518', 'BARB0VARANA'), joinedAt: ago(60 * 24 * 20),
  },
  {
    id: 'RD311', name: 'Aman Gupta', phone: '9026677881', vehicle: { type: 'Scooter', model: 'Honda Activa', plate: 'UP65 9034' },
    city: 'Varanasi', pincode: '221002', baseArea: 'Cantt', serviceRadiusKm: 10, rating: 0, ratingCount: 0,
    verification: 'Pending', online: false, documents: baseDocuments(false), bank: bank('Aman Gupta', 'HDFC Bank', '2290', 'HDFC0000231'), joinedAt: ago(60 * 24 * 2),
  },
];

/** Shops that hand parts to riders (same as the Partner demo). */
const SHOPS: (Stop & { id: string; cats: CategoryId[] })[] = [
  { id: 'BP201', name: 'Shree Auto Parts', phone: '+91 94150 12345', address: '14, Maidagin Road', area: 'Maidagin', pincode: '221001', cats: ['spare_parts', 'accessories'] },
  { id: 'BP203', name: 'Speed Motors Garage', phone: '+91 94155 20311', address: 'Plot 7, Sigra Crossing', area: 'Sigra', pincode: '221010', cats: ['battery'] },
  { id: 'BP207', name: 'Kashi Tyre House', phone: '+91 93360 41870', address: '22, Pandeypur Chauraha', area: 'Pandeypur', pincode: '221002', cats: ['tyres'] },
  { id: 'BP208', name: 'Ganga Motor Spares', phone: '+91 97212 66090', address: 'B-12, Main Market', area: 'Lahurabir', pincode: '221001', cats: ['spare_parts'] },
];

const ITEMS: Record<CategoryId, { name: string; partNumber?: string }[]> = {
  spare_parts: [
    { name: 'Front brake pads', partNumber: '55810M68K00' },
    { name: 'Oil filter', partNumber: '16510M68K00' },
    { name: 'Air filter', partNumber: '13780M68K00' },
    { name: 'Clutch plate set', partNumber: '22400M75F10' },
    { name: 'Spark plug set', partNumber: 'BKR6E-11' },
    { name: 'Wiper blades pair', partNumber: '38340M55M00' },
  ],
  tyres: [{ name: 'Tubeless tyre 185/65 R15', partNumber: 'MRF-ZVTV-18565' }],
  battery: [{ name: 'Car battery 45Ah', partNumber: 'EXIDE-MLDIN45' }, { name: 'Alternator (repaired)', partNumber: 'LUCAS-ALT-70A' }],
  accessories: [{ name: 'Seat covers' }, { name: 'Car mobile holder' }],
};

const FIRST = ['Rahul', 'Amit', 'Priya', 'Sunita', 'Rohit', 'Neha', 'Vijay', 'Pooja', 'Arjun', 'Kavita', 'Sanjay', 'Anjali', 'Deepak', 'Ritu'];
const LAST = ['Sharma', 'Verma', 'Singh', 'Gupta', 'Yadav', 'Kumar', 'Mishra', 'Patel', 'Pandey', 'Jaiswal'];
const PLACES = [
  { area: 'Lanka', pincode: '221005', street: ['Near BHU Gate', 'Ravidas Gate Lane', 'Nagwa Road'] },
  { area: 'Sigra', pincode: '221010', street: ['Mahmoorganj Road', 'Sigra Stadium Road', 'Rathyatra Lane'] },
  { area: 'Bhelupur', pincode: '221010', street: ['Durgakund Road', 'Bhelupur Crossing'] },
  { area: 'Cantt', pincode: '221002', street: ['Mall Road', 'Station Road'] },
  { area: 'Sarnath', pincode: '221007', street: ['Ashok Marg', 'Singhpur Road'] },
  { area: 'Shivpur', pincode: '221003', street: ['Tarna Road', 'Shivpur Bypass'] },
  { area: 'Chitaipur', pincode: '221005', street: ['Chitaipur Chauraha', 'Sunderpur Road'] },
];
const CARS = ['Maruti Swift VXi 2019', 'Hyundai Creta SX 2021', 'Honda City V 2018', 'Tata Nexon XZ 2022', 'Maruti Baleno Delta 2020', 'Mahindra XUV300 W8 2021'];

/** Rider fee: base plus per km (demo numbers, Autozo sets the real rate). */
export const riderFee = (tripKm: number, toPickupKm: number) => Math.round((25 + tripKm * 7 + toPickupKm * 3) / 5) * 5;

const BY: Record<string, JobEvent['by']> = { Offered: 'system', Accepted: 'rider', AtPickup: 'rider', PickedUp: 'rider', AtDrop: 'rider', Delivered: 'customer', Returned: 'rider', Missed: 'system', Declined: 'rider' };
const NOTE: Partial<Record<JobStatus, string>> = {
  Offered: 'Offered to you',
  Accepted: 'You accepted. Shop told you are coming',
  AtPickup: 'Reached the shop',
  PickedUp: 'Shop handed over the parcel. Customer sees "Out for delivery"',
  AtDrop: 'Reached the customer',
  Delivered: 'Delivery OTP matched',
  Returned: 'Could not deliver, parcel taken back to the shop',
};

function timeline(status: JobStatus, startMins: number): JobEvent[] {
  const steps: JobStatus[] = ['Offered'];
  if (status === 'Returned') steps.push('Accepted', 'AtPickup', 'PickedUp', 'AtDrop', 'Returned');
  else if (status !== 'Offered') steps.push(...JOB_FLOW.slice(0, JOB_FLOW.indexOf(status as never) + 1));
  const gap = Math.max(4, Math.floor(startMins / (steps.length + 1)));
  return steps.map((s, i) => ({ status: s, at: ago(startMins - i * gap), by: BY[s], note: NOTE[s] }));
}

interface RiderData {
  jobs: DeliveryJob[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
}

/** Build a believable day of work for one rider. */
export function buildRiderData(r: RiderProfile): RiderData {
  const { pick, int, rnd } = rng(r.id);
  let n = 0;
  const customer = () => `${pick(FIRST)} ${pick(LAST)}`;
  const job = (status: JobStatus, startMins: number, over?: Partial<DeliveryJob>): DeliveryJob => {
    const shop = pick(SHOPS);
    const cat = pick(shop.cats);
    const place = pick(PLACES);
    const name = customer();
    const tripKm = Math.round((1.5 + rnd() * 11) * 10) / 10;
    const toPickupKm = Math.round((0.4 + rnd() * 5) * 10) / 10;
    const lines = [pick(ITEMS[cat])];
    if (cat === 'spare_parts' && rnd() < 0.35) lines.push(pick(ITEMS.spare_parts.filter((x) => x.name !== lines[0].name)));
    const pay = pick(['upi', 'upi', 'card', 'cod', 'cod', 'netbanking'] as const);
    const value = int(600, 6400);
    const id = `DJ${String(5100 + (hash(r.id) % 300) + n++)}`;
    const done = status === 'Delivered';
    return {
      id,
      orderId: `AZ${482100 + (hash(r.id + id) % 9000)}`,
      categoryId: cat,
      items: lines.map((l) => ({ ...l, qty: cat === 'tyres' ? int(1, 2) : 1 })),
      forVehicle: pick(CARS),
      partnerId: shop.id,
      pickup: { name: shop.name, phone: shop.phone, address: shop.address, area: shop.area, pincode: shop.pincode },
      drop: { name, phone: `+91 9${int(100000000, 999999999)}`.replace(/(\d{5})(\d{5})$/, '$1 $2'), address: `${int(2, 180)}, ${pick(place.street)}`, area: place.area, pincode: place.pincode },
      toPickupKm,
      tripKm,
      fee: riderFee(tripKm, toPickupKm),
      paymentMethod: pay,
      codAmount: pay === 'cod' ? Math.round(value * 1.18) : 0,
      cashCollected: pay === 'cod' && done,
      deliveryOtp: String(int(1000, 9999)),
      otpChecked: done,
      oldBatteryPickup: lines[0].name.startsWith('Car battery') ? true : undefined,
      oldBatteryPicked: lines[0].name.startsWith('Car battery') && done ? true : undefined,
      status,
      timeline: timeline(status, startMins),
      offeredAt: ago(startMins),
      offerExpiresAt: ago(startMins - 3),
      deliveredAt: done ? ago(startMins - 40) : undefined,
      rating: done && rnd() < 0.7 ? pick([4, 5, 5, 5]) : undefined,
      ...over,
    };
  };

  const jobs: DeliveryJob[] = [];
  if (r.verification === 'Verified') {
    // New offers: different distances so the 5-50 km work area filter shows.
    jobs.push(job('Offered', 1, { toPickupKm: 1.2 }));
    jobs.push(job('Offered', 2, { toPickupKm: 3.8 }));
    jobs.push(job('Offered', 1, { toPickupKm: 11.5, tripKm: 14.2, fee: riderFee(14.2, 11.5) }));
    jobs.push(job('Offered', 0, { toPickupKm: 22, tripKm: 9.4, fee: riderFee(9.4, 22) }));
    // One active job.
    jobs.push(job(r.id === 'RD303' ? 'PickedUp' : 'AtPickup', 18));
    // Done today and earlier.
    for (let i = 0; i < 9; i++) jobs.push(job('Delivered', 90 + i * 70 + (i > 4 ? 60 * 24 * (i - 4) : 0)));
    jobs.push(job('Returned', 60 * 26, { returnReason: 'Customer not answering, house locked' }));
    // Offers live a few minutes; keep them open in the demo.
    for (const j of jobs) if (j.status === 'Offered') j.offerExpiresAt = new Date(NOW + int(2, 4) * 60000 + 30000).toISOString();
  }

  const delivered = jobs.filter((j) => j.status === 'Delivered');
  const older = delivered.filter((j) => NOW - new Date(j.deliveredAt!).getTime() > 60 * 24 * 60000);
  const today = delivered.filter((j) => !older.includes(j));
  const settlements: Settlement[] = [];
  if (older.length) settlements.push({ id: `SR${700 + (hash(r.id) % 90)}`, jobIds: older.map((j) => j.id), amount: older.reduce((s, j) => s + j.fee, 0), status: 'Settled', dueOn: ago(60 * 24), settledAt: ago(60 * 20), reference: `UTR${int(100000000, 999999999)}` });
  if (today.length) settlements.push({ id: `SR${800 + (hash(r.id) % 90)}`, jobIds: today.map((j) => j.id), amount: today.reduce((s, j) => s + j.fee, 0), status: 'Pending', dueOn: ago(-60 * 24) });
  if (r.verification === 'Verified') settlements.push({ id: `SR${600 + (hash(r.id) % 90)}`, jobIds: [], amount: int(1800, 3600), status: 'Settled', dueOn: ago(60 * 24 * 8), settledAt: ago(60 * 24 * 7), reference: `UTR${int(100000000, 999999999)}` });

  const active = jobs.find((j) => (JOB_FLOW as readonly string[]).includes(j.status) && j.status !== 'Delivered');
  const offers = jobs.filter((j) => j.status === 'Offered');
  const alerts: Alert[] = r.verification === 'Verified' ? [
    ...offers.slice(0, 2).map((j, i) => ({ id: `AL${i + 1}`, type: 'job' as const, title: `New job: ${j.items[0].name}`, body: `${j.pickup.name} → ${j.drop.area} · ${j.tripKm} km · ₹${j.fee}`, at: j.offeredAt, read: false, link: `/jobs/${j.id}` })),
    ...(active ? [{ id: 'AL-A', type: 'delivery' as const, title: 'Parcel ready at the shop', body: `${active.pickup.name} packed ${active.orderId}. Show your rider id at the counter.`, at: ago(9), read: false, link: `/jobs/${active.id}` }] : []),
    ...settlements.filter((s) => s.status === 'Settled').slice(0, 1).map((s) => ({ id: `AL-S${s.id}`, type: 'payout' as const, title: 'Payout sent to your bank', body: `₹${s.amount.toLocaleString('en-IN')} sent to ${r.bank.bank} ••${r.bank.accountLast4}`, at: s.settledAt!, read: true, link: '/earnings' })),
    { id: 'AL-X', type: 'admin', title: 'Rain alert for Varanasi', body: 'Keep parcels in the rain cover today. Ride safe.', at: ago(60 * 5), read: true },
  ] : [
    { id: 'AL-W', type: 'account', title: 'Documents received', body: 'Autozo is checking your documents. You get jobs once you are verified.', at: ago(60 * 24), read: false },
  ];

  const conversations: Conversation[] = [];
  if (active) {
    conversations.push({ id: 'CV1', with: 'customer', title: active.drop.name, jobId: active.id, unread: 1, messages: [
      { from: 'them', text: 'Please call when you reach the gate', at: ago(6) },
    ] });
    conversations.push({ id: 'CV2', with: 'partner', title: active.pickup.name, jobId: active.id, unread: 0, messages: [
      { from: 'them', text: `${active.orderId} is packed and kept at the counter`, at: ago(9) },
      { from: 'me', text: 'Reaching in 5 minutes', at: ago(8) },
    ] });
  }
  conversations.push({ id: 'CV9', with: 'support', title: 'Autozo support', unread: 0, messages: r.verification === 'Verified' ? [
    { from: 'me', text: 'Payout for last week did not come yet', at: ago(60 * 24 * 7 + 30) },
    { from: 'them', text: 'It was sent today, check your bank in 2 hours.', at: ago(60 * 24 * 7) },
  ] : [] });

  settlements.sort((a, b) => (a.status === b.status ? ((a.settledAt ?? '') < (b.settledAt ?? '') ? 1 : -1) : a.status === 'Pending' ? -1 : 1));
  return { jobs, alerts, conversations, settlements };
}
