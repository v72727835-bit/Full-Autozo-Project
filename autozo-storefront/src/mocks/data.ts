/**
 * Demo data for the white label storefront. WL01-WL03 are the same
 * businesses the Super Admin demo shows; WL04 and WL05 are extra demo
 * stores so every category the client asked for (garage specialist,
 * battery & alternator, washing proof, RTO) has a store to try.
 */
import type { CatalogItem, Customer, Order, Place, Store, Vehicle } from '../types';

/** Fixed demo clock: 21 Dec 2026, 11:30 AM India time. */
export const NOW = Date.UTC(2026, 11, 21, 6, 0, 0);
const ago = (mins: number) => new Date(NOW - mins * 60000).toISOString();

export const DEMO_OTP = '123456';

export const CATEGORY_NAME: Record<string, string> = {
  spare_parts: 'Spare parts',
  garage: 'Garage & mechanic',
  washing: 'Washing & detailing',
  tyres: 'Tyres & wheels',
  battery: 'Battery & alternator',
  towing: 'Towing',
  rto: 'RTO services',
  insurance: 'Insurance',
  warranty: 'Extended warranty',
  accessories: 'Accessories',
};

export const CATEGORY_ICON: Record<string, string> = {
  spare_parts: '⚙', garage: '🔧', washing: '🫧', tyres: '◎', battery: '🔋',
  towing: '🛻', rto: '📄', insurance: '🛡', warranty: '✓', accessories: '★',
};

export const STORES: Store[] = [
  {
    id: 'WL01', slug: 'shree-auto-parts', name: 'Shree Auto Parts', tagline: 'Genuine parts for Maruti, Hyundai, Honda and Hero',
    owner: 'Mahesh Agrawal', ownerPhone: '9415012345', carePhone: '+91 9415012345',
    address: 'D-47 Maidagin Road', city: 'Varanasi', pincode: '221001', lat: 25.3109, lng: 83.0107,
    logoText: 'SA', logoColor: '#F59E0B', categories: ['spare_parts'], serviceRadiusKm: 25,
    gateway: 'Cashfree', gatewayKeyId: 'CF_LIVE_8F3A••••2C91', gatewayConnected: true, codEnabled: true,
    gstin: '09ABCDE1234F1Z5', taxPercent: 18, riderPayment: 'business', deliveryBase: 30, deliveryPerKm: 6,
    bank: { holder: 'Shree Auto Parts', bank: 'HDFC Bank', accountLast4: '4471', ifsc: 'HDFC0001234', autoUpdate: true },
    status: 'Live',
  },
  {
    id: 'WL02', slug: 'balaji-spare-mart', name: 'Balaji Spare Mart', tagline: 'Parts and tyres for cars and bikes in Sonbhadra',
    owner: 'Gopal Gupta', ownerPhone: '9839012345', carePhone: '+91 9839012345',
    address: 'Main Market, Station Road', city: 'Robertsganj', pincode: '231216', lat: 24.6886, lng: 83.0680,
    logoText: 'BS', logoColor: '#10B981', categories: ['spare_parts', 'tyres'], serviceRadiusKm: 15,
    gateway: 'PayU', gatewayKeyId: 'PAYU_7KQ2••••91AB', gatewayConnected: true, codEnabled: true,
    gstin: '09CCCBG7788M1Z1', taxPercent: 18, riderPayment: 'autozo', deliveryBase: 25, deliveryPerKm: 5,
    bank: { holder: 'Gopal Gupta', bank: 'SBI', accountLast4: '0912', ifsc: 'SBIN0004567', autoUpdate: false },
    status: 'Live',
  },
  {
    id: 'WL03', slug: 'prime-car-wash', name: 'Prime Car Wash Studio', tagline: 'Foam wash and detailing with before and after video',
    owner: 'Ankit Seth', ownerPhone: '9792012345', carePhone: '+91 9792012345',
    address: 'Vibhuti Khand, Gomti Nagar', city: 'Lucknow', pincode: '226010', lat: 26.8600, lng: 81.0000,
    logoText: 'PC', logoColor: '#3B82F6', categories: ['washing'], serviceRadiusKm: 5,
    gateway: 'Razorpay', gatewayKeyId: '', gatewayConnected: false, codEnabled: false,
    gstin: '', taxPercent: 18, riderPayment: 'business', deliveryBase: 0, deliveryPerKm: 0, washProof: 'photo_video',
    bank: { holder: 'Ankit Seth', bank: 'ICICI Bank', accountLast4: '3388', ifsc: 'ICIC0007788', autoUpdate: true },
    status: 'Setup',
  },
  {
    id: 'WL04', slug: 'speed-motors-garage', name: 'Speed Motors Garage', tagline: 'Engine and AC specialist, battery and alternator work',
    owner: 'Imran Khan', ownerPhone: '9450012345', carePhone: '+91 9450012345',
    address: 'Sundarpur Chauraha', city: 'Varanasi', pincode: '221010', lat: 25.2810, lng: 82.9930,
    logoText: 'SM', logoColor: '#F43F5E', categories: ['garage', 'battery'], specialist: 'Engine & AC specialist',
    serviceRadiusKm: 10, gateway: 'PhonePe', gatewayKeyId: 'PHPE_M22Q••••7DD1', gatewayConnected: true, codEnabled: true,
    gstin: '09BBBCS4321L1Z9', taxPercent: 18, riderPayment: 'business', deliveryBase: 40, deliveryPerKm: 8,
    bank: { holder: 'Imran Khan', bank: 'Axis Bank', accountLast4: '6620', ifsc: 'UTIB0000911', autoUpdate: true },
    status: 'Live',
  },
  {
    id: 'WL05', slug: 'easy-rto-seva', name: 'Easy RTO Seva', tagline: 'RC transfer, renewal and NOC without RTO visits',
    owner: 'Alok Srivastava', ownerPhone: '9935012345', carePhone: '+91 9935012345',
    address: 'Near RTO Office, Babatpur Road', city: 'Varanasi', pincode: '221001', lat: 25.3300, lng: 82.9900,
    logoText: 'ER', logoColor: '#A78BFA', categories: ['rto'], serviceRadiusKm: 40,
    gateway: 'Paytm', gatewayKeyId: 'PTM_RTO1••••0A9C', gatewayConnected: true, codEnabled: false,
    gstin: '09AAKPS5566R1Z0', taxPercent: 18, riderPayment: 'business', deliveryBase: 0, deliveryPerKm: 0,
    bank: { holder: 'Alok Srivastava', bank: 'Bank of Baroda', accountLast4: '2205', ifsc: 'BARB0VARANA', autoUpdate: false },
    status: 'Live',
  },
];

export const VEHICLES: Vehicle[] = [
  { key: 'swift-18', brand: 'Maruti', model: 'Swift', years: '2018-2024', fuel: 'Petrol', type: 'Car' },
  { key: 'baleno-19', brand: 'Maruti', model: 'Baleno', years: '2019-2024', fuel: 'Petrol', type: 'Car' },
  { key: 'creta-20', brand: 'Hyundai', model: 'Creta', years: '2020-2024', fuel: 'Diesel', type: 'Car' },
  { key: 'i20-20', brand: 'Hyundai', model: 'i20', years: '2020-2024', fuel: 'Petrol', type: 'Car' },
  { key: 'city-17', brand: 'Honda', model: 'City', years: '2017-2023', fuel: 'Petrol', type: 'Car' },
  { key: 'splendor-19', brand: 'Hero', model: 'Splendor Plus', years: '2019-2024', fuel: 'Petrol', type: 'Bike' },
  { key: 'activa-6g', brand: 'Honda', model: 'Activa 6G', years: '2020-2024', fuel: 'Petrol', type: 'Bike' },
];

/** Demo number plate lookup. The real app asks the licensed vehicle data provider. */
export const PLATES: Record<string, string> = {
  UP65AB1234: 'swift-18',
  UP65CK7788: 'creta-20',
  UP64BT4521: 'splendor-19',
  UP32HX9090: 'city-17',
};

export const PLACES: Place[] = [
  { pincode: '221001', area: 'Chowk', city: 'Varanasi', lat: 25.3109, lng: 83.0107 },
  { pincode: '221002', area: 'Sigra', city: 'Varanasi', lat: 25.3176, lng: 82.9739 },
  { pincode: '221005', area: 'Lanka', city: 'Varanasi', lat: 25.2677, lng: 82.9913 },
  { pincode: '221010', area: 'Sundarpur', city: 'Varanasi', lat: 25.2810, lng: 82.9930 },
  { pincode: '221104', area: 'Babatpur', city: 'Varanasi', lat: 25.4500, lng: 82.8600 },
  { pincode: '231001', area: 'Mirzapur City', city: 'Mirzapur', lat: 25.1460, lng: 82.5690 },
  { pincode: '231216', area: 'Robertsganj', city: 'Sonbhadra', lat: 24.6886, lng: 83.0680 },
  { pincode: '231225', area: 'Chopan', city: 'Sonbhadra', lat: 24.5200, lng: 83.0300 },
  { pincode: '231217', area: 'Renukoot', city: 'Sonbhadra', lat: 24.2100, lng: 83.0300 },
  { pincode: '226010', area: 'Gomti Nagar', city: 'Lucknow', lat: 26.8500, lng: 81.0050 },
  { pincode: '226016', area: 'Indira Nagar', city: 'Lucknow', lat: 26.8800, lng: 80.9950 },
  { pincode: '226001', area: 'Hazratganj', city: 'Lucknow', lat: 26.8500, lng: 80.9470 },
  { pincode: '226012', area: 'Alambagh', city: 'Lucknow', lat: 26.8100, lng: 80.9000 },
];

let n = 0;
const item = (storeId: string, x: Omit<CatalogItem, 'id' | 'storeId'>): CatalogItem => ({ id: `IT${String(++n).padStart(3, '0')}`, storeId, ...x });

export const CATALOG: CatalogItem[] = [
  // Shree Auto Parts
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Front brake pads', description: 'Front disc brake pad set', price: 1450, mrp: 1690, partNumber: '55810M68K00', brand: 'Maruti Genuine', source: 'OEM', stock: 14, fits: ['swift-18', 'baleno-19'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Front brake pads', description: 'Front disc brake pad set', price: 980, mrp: 1150, partNumber: 'BP-1121', brand: 'Bosch', source: 'OES', stock: 22, fits: ['swift-18', 'baleno-19'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Oil filter', description: 'Engine oil filter', price: 240, mrp: 290, partNumber: '16510M68K00', brand: 'Maruti Genuine', source: 'OEM', stock: 40, fits: ['swift-18', 'baleno-19'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Air filter', description: 'Engine air filter element', price: 395, mrp: 450, partNumber: '28113-C9000', brand: 'Hyundai Mobis', source: 'OEM', stock: 9, fits: ['creta-20', 'i20-20'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Clutch plate set', description: 'Clutch plate, pressure plate and bearing', price: 3650, mrp: 4100, partNumber: '3000951137', brand: 'Valeo', source: 'Aftermarket', stock: 3, fits: ['city-17'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Spark plug (set of 4)', description: 'Iridium spark plugs', price: 1180, mrp: 1360, partNumber: 'BKR6EIX-11', brand: 'NGK', source: 'OES', stock: 18, fits: ['swift-18', 'baleno-19', 'i20-20', 'city-17'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Clutch cable', description: 'Clutch cable assembly', price: 210, mrp: 260, partNumber: '22870-KTE-900', brand: 'Hero Genuine', source: 'OEM', stock: 25, fits: ['splendor-19'] }),
  item('WL01', { category: 'spare_parts', kind: 'product', name: 'Headlamp assembly (left)', description: 'Halogen headlamp, left side', price: 4200, mrp: 4800, partNumber: '35320M68K00', brand: 'Maruti Genuine', source: 'OEM', stock: 0, fits: ['swift-18'] }),
  // Balaji Spare Mart
  item('WL02', { category: 'spare_parts', kind: 'product', name: 'Engine oil 10W-30 (1 L)', description: 'Synthetic blend for bikes', price: 410, mrp: 460, partNumber: 'HP-RACER4', brand: 'HP Racer4', source: 'Aftermarket', stock: 30, fits: ['splendor-19', 'activa-6g'] }),
  item('WL02', { category: 'spare_parts', kind: 'product', name: 'Brake shoe set', description: 'Rear drum brake shoes', price: 260, mrp: 320, partNumber: '06430-KTE-910', brand: 'Hero Genuine', source: 'OEM', stock: 12, fits: ['splendor-19'] }),
  item('WL02', { category: 'spare_parts', kind: 'product', name: 'Wiper blade pair', description: 'Front wiper blades', price: 520, mrp: 640, partNumber: 'AW-1814', brand: 'Bosch', source: 'OES', stock: 8, fits: ['swift-18', 'creta-20', 'i20-20'] }),
  item('WL02', { category: 'tyres', kind: 'product', name: 'Tyre 185/65 R15', description: 'Tubeless car tyre, fitting free at shop', price: 5200, mrp: 5850, partNumber: 'ZVTV-1856515', brand: 'MRF ZVTV', source: 'Aftermarket', stock: 6, fits: ['baleno-19', 'city-17', 'i20-20'] }),
  item('WL02', { category: 'tyres', kind: 'product', name: 'Tyre 215/60 R17', description: 'Tubeless SUV tyre', price: 8400, mrp: 9200, partNumber: 'APT-2156017', brand: 'Apollo Alnac', source: 'Aftermarket', stock: 4, fits: ['creta-20'] }),
  item('WL02', { category: 'tyres', kind: 'product', name: 'Bike rear tyre 2.75-18', description: 'Tube type rear tyre', price: 1650, mrp: 1850, partNumber: 'CEAT-27518', brand: 'CEAT', source: 'Aftermarket', stock: 10, fits: ['splendor-19'] }),
  // Prime Car Wash Studio
  item('WL03', { category: 'washing', kind: 'service', name: 'Exterior foam wash', description: 'Foam wash, tyre shine, glass clean', price: 399, durationMins: 40, includes: ['Foam wash', 'Tyre shine', 'Glass clean'] }),
  item('WL03', { category: 'washing', kind: 'service', name: 'Foam wash + interior', description: 'Outside and inside clean', price: 699, durationMins: 70, includes: ['Foam wash', 'Vacuum', 'Dashboard polish', 'Mat wash'] }),
  item('WL03', { category: 'washing', kind: 'service', name: 'Full detailing', description: 'Deep clean, polish and wax', price: 2499, durationMins: 240, includes: ['Clay bar', 'Machine polish', 'Wax', 'Interior shampoo'] }),
  item('WL03', { category: 'washing', kind: 'service', name: 'Doorstep wash', description: 'We come to your parking with water and power', price: 549, durationMins: 50, includes: ['Foam wash', 'Glass clean'], doorstep: true }),
  item('WL03', { category: 'washing', kind: 'service', name: 'Bike wash', description: 'Foam wash and chain lube', price: 149, durationMins: 25, includes: ['Foam wash', 'Chain lube'] }),
  // Speed Motors Garage
  item('WL04', { category: 'garage', kind: 'service', name: 'General service', description: 'Oil, filters, 40-point check', price: 3499, durationMins: 240, includes: ['Engine oil', 'Oil and air filter', '40-point check', 'Free pick-up within 10 km'] }),
  item('WL04', { category: 'garage', kind: 'service', name: 'AC gas refill and check', description: 'Leak test, gas top up, cooling check', price: 1899, durationMins: 90, includes: ['Leak test', 'Gas refill', 'Vent temperature check'] }),
  item('WL04', { category: 'garage', kind: 'service', name: 'Engine diagnosis', description: 'Scanner check and road test by our engine specialist', price: 699, durationMins: 45, includes: ['OBD scan', 'Road test', 'Written report'] }),
  item('WL04', { category: 'battery', kind: 'product', name: 'Amaron 35Ah car battery', description: 'Fitted at your address, 48 month warranty', price: 4650, mrp: 5200, brand: 'Amaron', partNumber: 'AAM-PR-00042B20L', source: 'Aftermarket', stock: 7, oldBatteryExchange: 700, doorstep: true, fits: ['swift-18', 'baleno-19', 'i20-20'] }),
  item('WL04', { category: 'battery', kind: 'product', name: 'Exide Mileage 45Ah battery', description: 'Fitted at your address, 36 month warranty', price: 5350, mrp: 5990, brand: 'Exide', partNumber: 'MI45L', source: 'Aftermarket', stock: 4, oldBatteryExchange: 800, doorstep: true, fits: ['city-17', 'creta-20'] }),
  item('WL04', { category: 'battery', kind: 'service', name: 'Alternator check and repair', description: 'Charging test, brushes and regulator repair', price: 1299, durationMins: 120, includes: ['Charging test', 'Brush and regulator check', 'Repair estimate before work'] }),
  item('WL04', { category: 'battery', kind: 'service', name: 'Jump start at home', description: 'Mechanic comes with a booster pack', price: 349, durationMins: 30, includes: ['Jump start', 'Battery health test'], doorstep: true }),
  // Easy RTO Seva
  item('WL05', { category: 'rto', kind: 'document', name: 'RC transfer (ownership)', description: 'Change owner name on the RC', price: 2500, durationMins: 60 * 24 * 15, needsDocs: ['Old RC', 'Form 29 and 30', 'Insurance copy', 'PUC', 'Buyer Aadhaar'] }),
  item('WL05', { category: 'rto', kind: 'document', name: 'RC renewal', description: 'Renew registration after 15 years', price: 1800, durationMins: 60 * 24 * 10, needsDocs: ['Old RC', 'Insurance copy', 'PUC', 'Fitness certificate'] }),
  item('WL05', { category: 'rto', kind: 'document', name: 'Duplicate RC', description: 'When the RC is lost or damaged', price: 1500, durationMins: 60 * 24 * 7, needsDocs: ['FIR or lost report', 'Form 26', 'Insurance copy', 'Owner Aadhaar'] }),
  item('WL05', { category: 'rto', kind: 'document', name: 'NOC for other state', description: 'No objection certificate to move the vehicle', price: 2200, durationMins: 60 * 24 * 10, needsDocs: ['RC', 'Form 28', 'Insurance copy', 'PUC'] }),
  item('WL05', { category: 'rto', kind: 'document', name: 'Driving licence renewal', description: 'Renew DL online, no RTO visit', price: 900, durationMins: 60 * 24 * 7, needsDocs: ['Old DL', 'Medical certificate (Form 1A)', 'Photo'] }),
];

export const CUSTOMERS: Customer[] = [
  { phone: '9876543210', name: 'Rahul Sharma', address: 'B-12 Durgakund Road', pincode: '221005' },
  { phone: '9455011223', name: 'Pooja Verma', address: 'Shivaji Nagar, Ward 4', pincode: '231216' },
  { phone: '9919011223', name: 'Karan Mehrotra', address: '2/118 Vikas Nagar', pincode: '226016' },
];

const OTP = () => String(1000 + Math.floor(Math.random() * 9000));

function base(o: Partial<Order> & Pick<Order, 'id' | 'storeId' | 'flow' | 'step' | 'customer' | 'area' | 'distanceKm' | 'lines' | 'deliveryFee' | 'payment' | 'createdAt'>): Order {
  const store = STORES.find((s) => s.id === o.storeId)!;
  const subtotal = o.lines.reduce((s, l) => s + l.price * l.qty, 0);
  const discount = o.discount ?? 0;
  const tax = Math.round(((subtotal - discount) * store.taxPercent) / 100);
  const timeline = Array.from({ length: o.step + 1 }, (_, i) => ({ step: i, at: new Date(new Date(o.createdAt).getTime() + i * 22 * 60000).toISOString() }));
  return {
    proofs: [], docs: [], timeline, discount, subtotal, tax, taxPercent: store.taxPercent,
    total: subtotal - discount + tax + o.deliveryFee,
    gateway: o.payment === 'online' ? store.gateway : undefined,
    paidTo: o.payment === 'online' ? `${store.name} (${store.gateway})` : o.flow === 'delivery' ? 'Cash to rider' : 'Pay at the store',
    ...o,
  } as Order;
}

export const ORDERS: Order[] = [
  base({ id: 'SA48211', storeId: 'WL01', flow: 'delivery', step: 3, customer: CUSTOMERS[0], area: 'Lanka', distanceKm: 4.8, vehicle: { plate: 'UP65AB1234', label: 'Maruti Swift 2018-2024 Petrol' },
    lines: [{ itemId: 'IT001', name: 'Front brake pads · Maruti Genuine', qty: 1, price: 1450 }, { itemId: 'IT003', name: 'Oil filter · Maruti Genuine', qty: 1, price: 240 }],
    deliveryFee: 59, payment: 'online', deliveryOtp: '4821', rider: { name: 'Ravi Patel', phone: '9839011223', paidBy: 'business', fee: 59 }, createdAt: ago(75) }),
  base({ id: 'SA48207', storeId: 'WL01', flow: 'delivery', step: 0, customer: { name: 'Neha Singh', phone: '9450077112', address: 'C-4 Sigra Colony', pincode: '221002' }, area: 'Sigra', distanceKm: 3.7, vehicle: { label: 'Hyundai i20 2020-2024 Petrol' },
    lines: [{ itemId: 'IT004', name: 'Air filter · Hyundai Mobis', qty: 1, price: 395 }, { itemId: 'IT006', name: 'Spark plug (set of 4) · NGK', qty: 1, price: 1180 }],
    deliveryFee: 52, payment: 'cod', deliveryOtp: OTP(), createdAt: ago(12) }),
  base({ id: 'SA48190', storeId: 'WL01', flow: 'delivery', step: 4, customer: CUSTOMERS[0], area: 'Lanka', distanceKm: 4.8, vehicle: { plate: 'UP65AB1234', label: 'Maruti Swift 2018-2024 Petrol' },
    lines: [{ itemId: 'IT006', name: 'Spark plug (set of 4) · NGK', qty: 1, price: 1180 }], deliveryFee: 59, payment: 'online', deliveryOtp: '7710',
    rider: { name: 'Ravi Patel', phone: '9839011223', paidBy: 'business', fee: 59 }, createdAt: ago(60 * 26) }),
  base({ id: 'BS22104', storeId: 'WL02', flow: 'delivery', step: 1, customer: CUSTOMERS[1], area: 'Robertsganj', distanceKm: 1.2, vehicle: { plate: 'UP64BT4521', label: 'Hero Splendor Plus 2019-2024 Petrol' },
    lines: [{ itemId: 'IT009', name: 'Engine oil 10W-30 (1 L) · HP Racer4', qty: 1, price: 410 }, { itemId: 'IT014', name: 'Bike rear tyre 2.75-18 · CEAT', qty: 1, price: 1650 }],
    deliveryFee: 31, payment: 'online', deliveryOtp: OTP(), createdAt: ago(40) }),
  base({ id: 'PC10021', storeId: 'WL03', flow: 'service', step: 2, customer: CUSTOMERS[2], area: 'Indira Nagar', distanceKm: 3.4, vehicle: { plate: 'UP32HX9090', label: 'Honda City 2017-2023 Petrol' }, slot: 'Today, 11:00 AM',
    lines: [{ itemId: 'IT016', name: 'Foam wash + interior', qty: 1, price: 699 }], deliveryFee: 0, payment: 'cod', createdAt: ago(55),
    proofs: [{ stage: 'before', type: 'photo', file: 'before-front.jpg', at: ago(30) }, { stage: 'before', type: 'video', file: 'before-walkaround.mp4', at: ago(29) }] }),
  base({ id: 'SM30544', storeId: 'WL04', flow: 'service', step: 1, customer: CUSTOMERS[0], area: 'Lanka', distanceKm: 1.7, vehicle: { plate: 'UP65AB1234', label: 'Maruti Swift 2018-2024 Petrol' }, slot: 'Tomorrow, 10:00 AM',
    lines: [{ itemId: 'IT023', name: 'Amaron 35Ah car battery', qty: 1, price: 4650 }, { itemId: 'IT023x', name: 'Old battery exchange', qty: 1, price: -700, exchange: true }],
    deliveryFee: 54, payment: 'online', createdAt: ago(35) }),
  base({ id: 'SM30539', storeId: 'WL04', flow: 'service', step: 0, customer: { name: 'Vivek Rai', phone: '9026011887', address: 'Sundarpur Colony', pincode: '221010' }, area: 'Sundarpur', distanceKm: 0.4, vehicle: { label: 'Hyundai Creta 2020-2024 Diesel' }, slot: 'Today, 4:00 PM',
    lines: [{ itemId: 'IT021', name: 'AC gas refill and check', qty: 1, price: 1899 }], deliveryFee: 0, payment: 'cod', createdAt: ago(18) }),
  base({ id: 'ER70012', storeId: 'WL05', flow: 'rto', step: 1, customer: CUSTOMERS[0], area: 'Lanka', distanceKm: 7.5, vehicle: { plate: 'UP65CK7788', label: 'Hyundai Creta 2020-2024 Diesel' },
    lines: [{ itemId: 'IT027', name: 'RC transfer (ownership)', qty: 1, price: 2500 }], deliveryFee: 0, payment: 'online', createdAt: ago(60 * 30),
    docs: [{ name: 'Old RC', file: 'rc-front.jpg', status: 'Verified' }, { name: 'Form 29 and 30', file: 'form29-30.pdf', status: 'Verified' }, { name: 'Insurance copy', file: 'policy.pdf', status: 'Uploaded' }, { name: 'PUC', status: 'Missing' }, { name: 'Buyer Aadhaar', file: 'aadhaar.pdf', status: 'Verified' }] }),
];
