import { Business, CatalogItem, Category, CategoryId } from '../types/models';
import { palette } from '../theme/colors';

/** Categories the client named in the meeting. */
export const CATEGORIES: Category[] = [
  {
    id: 'spare_parts',
    name: 'Spare Parts',
    short: 'Parts',
    icon: 'construct',
    tint: palette.violet400,
    kind: 'product',
    description: 'OEM, dealer and distributor parts that fit your vehicle',
  },
  {
    id: 'garage',
    name: 'Garage & Mechanic',
    short: 'Garage',
    icon: 'build',
    tint: palette.mint400,
    kind: 'service',
    description: 'Book a verified workshop or specialist mechanic',
  },
  {
    id: 'washing',
    name: 'Washing & Detailing',
    short: 'Washing',
    icon: 'water',
    tint: palette.blue400,
    kind: 'service',
    description: 'Wash, polish and interior cleaning with photo proof',
  },
  {
    id: 'tyres',
    name: 'Tyres & Wheels',
    short: 'Tyres',
    icon: 'disc',
    tint: palette.grey300,
    kind: 'product',
    description: 'Tyres, alignment and balancing',
  },
  {
    id: 'battery',
    name: 'Battery & Alternator',
    short: 'Battery',
    icon: 'battery-charging',
    tint: palette.amber400,
    kind: 'product',
    description: 'New battery, jump start and alternator repair',
  },
  {
    id: 'towing',
    name: 'Towing & Roadside Help',
    short: 'Towing',
    icon: 'warning',
    tint: palette.red400,
    kind: 'emergency',
    description: 'Vehicle stopped on the road? Get help fast',
  },
  {
    id: 'rto',
    name: 'RTO Services',
    short: 'RTO',
    icon: 'document-text',
    tint: palette.pink,
    kind: 'document',
    description: 'Transfer, renewal, duplicate RC, NOC and more',
  },
  {
    id: 'insurance',
    name: 'Insurance',
    short: 'Insurance',
    icon: 'shield-checkmark',
    tint: palette.violet200,
    kind: 'document',
    description: 'Renew, compare and claim help',
  },
  {
    id: 'warranty',
    name: 'Extended Warranty',
    short: 'Warranty',
    icon: 'ribbon',
    tint: palette.lilac,
    kind: 'document',
    description: 'Extended warranty plans for your vehicle',
  },
  {
    id: 'accessories',
    name: 'Accessories',
    short: 'Accessory',
    icon: 'sparkles',
    tint: palette.mint200,
    kind: 'product',
    description: 'Seat covers, mats, music systems and more',
  },
];

export const categoryById = (id: CategoryId) =>
  CATEGORIES.find(c => c.id === id)!;

const item = (
  categoryId: CategoryId,
  id: string,
  name: string,
  group: string,
  priceFrom: number,
  priceTo: number,
  extra: Partial<CatalogItem> = {},
): CatalogItem => ({
  id,
  categoryId,
  name,
  group,
  priceFrom,
  priceTo,
  ...extra,
});

/** Fitment catalogue. The mock returns the same list for every vehicle; the real one is filtered per vehicle. */
export const CATALOG: CatalogItem[] = [
  item(
    'spare_parts',
    'p_brake_pad_f',
    'Front brake pads (set)',
    'Brakes',
    1450,
    2900,
    {
      partNumber: '55810M68P00',
      sources: ['OEM', 'OES', 'Aftermarket'],
      brands: ['Bosch', 'Brembo', 'TVS Girling'],
    },
  ),
  item(
    'spare_parts',
    'p_brake_disc',
    'Brake disc rotor',
    'Brakes',
    2200,
    3800,
    {
      partNumber: '55311M68P00',
      sources: ['OEM', 'OES', 'Aftermarket'],
      brands: ['Brembo', 'Bosch'],
    },
  ),
  item('spare_parts', 'p_oil_filter', 'Engine oil filter', 'Engine', 240, 520, {
    partNumber: '16510M68K00',
    sources: ['OEM', 'OES', 'Aftermarket'],
    brands: ['Bosch', 'Mann', 'Purolator'],
  }),
  item('spare_parts', 'p_air_filter', 'Air filter', 'Engine', 380, 760, {
    partNumber: '13780M68K00',
    sources: ['OEM', 'OES', 'Aftermarket'],
    brands: ['Mann', 'Bosch'],
  }),
  item(
    'spare_parts',
    'p_engine_oil',
    'Engine oil 5W-30 (3.5 L)',
    'Engine',
    1650,
    2600,
    {
      partNumber: '99000M21A00',
      sources: ['OEM', 'Aftermarket'],
      brands: ['Castrol', 'Mobil', 'Shell'],
    },
  ),
  item('spare_parts', 'p_coolant', 'Coolant (1 L)', 'Engine', 320, 640, {
    partNumber: '99000M24120',
    sources: ['OEM', 'Aftermarket'],
    brands: ['Castrol', 'Prestone'],
  }),
  item(
    'spare_parts',
    'p_clutch_kit',
    'Clutch kit (3-piece)',
    'Transmission',
    5600,
    8900,
    {
      partNumber: '22400M68P10',
      sources: ['OEM', 'OES', 'Aftermarket'],
      brands: ['Valeo', 'Exedy', 'LuK'],
    },
  ),
  item(
    'spare_parts',
    'p_headlamp',
    'Headlamp assembly (right)',
    'Body & Lights',
    4200,
    9800,
    {
      partNumber: '35120M68P00',
      sources: ['OEM', 'OES', 'Aftermarket'],
      brands: ['Lumax', 'Hella'],
    },
  ),
  item(
    'spare_parts',
    'p_wiper',
    'Wiper blades (pair)',
    'Body & Lights',
    450,
    990,
    {
      partNumber: '38340M68P00',
      sources: ['OEM', 'Aftermarket'],
      brands: ['Bosch', 'Valeo'],
    },
  ),
  item(
    'spare_parts',
    'p_shock',
    'Front shock absorber',
    'Suspension',
    2900,
    5200,
    {
      partNumber: '41602M68P00',
      sources: ['OEM', 'OES', 'Aftermarket'],
      brands: ['Gabriel', 'Monroe'],
    },
  ),

  item('garage', 's_general', 'General service', 'Service', 2499, 4499, {
    durationMins: 240,
    note: 'Oil, filters, 40-point check',
  }),
  item('garage', 's_ac', 'AC service & gas refill', 'Specialist', 1499, 2999, {
    durationMins: 120,
  }),
  item(
    'garage',
    's_engine',
    'Engine diagnosis & repair',
    'Specialist',
    999,
    15000,
    { durationMins: 180, note: 'Final price after diagnosis' },
  ),
  item(
    'garage',
    's_denting',
    'Denting & painting (per panel)',
    'Body',
    2200,
    3800,
    { durationMins: 1440 },
  ),
  item(
    'garage',
    's_electrical',
    'Electrical / wiring repair',
    'Specialist',
    499,
    4000,
    { durationMins: 90 },
  ),

  item('washing', 'w_basic', 'Exterior foam wash', 'Wash', 299, 499, {
    durationMins: 30,
    note: 'Before & after photos',
  }),
  item('washing', 'w_full', 'Full interior + exterior', 'Wash', 799, 1299, {
    durationMins: 90,
    note: 'Photo and video proof',
  }),
  item('washing', 'w_ceramic', 'Ceramic coating', 'Detailing', 8999, 18999, {
    durationMins: 480,
  }),

  item('tyres', 't_tyre', 'Tyre 185/65 R15', 'Tyres', 3900, 6200, {
    sources: ['OEM', 'Aftermarket'],
    brands: ['MRF', 'Apollo', 'CEAT', 'Bridgestone'],
  }),
  item('tyres', 't_align', 'Wheel alignment & balancing', 'Service', 499, 899, {
    durationMins: 45,
  }),
  item(
    'tyres',
    't_puncture',
    'Puncture repair (tubeless)',
    'Service',
    100,
    250,
    { durationMins: 20 },
  ),

  item(
    'battery',
    'b_battery',
    'Battery 35Ah (with exchange)',
    'Battery',
    3800,
    5600,
    {
      sources: ['OEM', 'Aftermarket'],
      brands: ['Amaron', 'Exide'],
      note: 'Old battery exchange price included',
    },
  ),
  item(
    'battery',
    'b_jump',
    'Jump start at your location',
    'Service',
    399,
    699,
    { durationMins: 30 },
  ),
  item('battery', 'b_alternator', 'Alternator repair', 'Service', 1200, 4800, {
    durationMins: 180,
  }),

  item(
    'accessories',
    'a_seat',
    'Seat covers (full set)',
    'Interior',
    2400,
    8900,
  ),
  item('accessories', 'a_mats', '7D floor mats', 'Interior', 1800, 4200),
  item(
    'accessories',
    'a_dashcam',
    'Dash camera (front + rear)',
    'Electronics',
    3500,
    9500,
  ),
  item(
    'accessories',
    'a_stereo',
    'Android music system',
    'Electronics',
    6500,
    18000,
  ),
];

export const BUSINESSES: Business[] = [
  {
    id: 'b1',
    name: 'Shree Auto Parts',
    type: 'Distributor',
    rating: 4.7,
    reviews: 312,
    distanceKm: 1.8,
    verified: true,
  },
  {
    id: 'b2',
    name: 'Maruti Arena Spares',
    type: 'Authorised dealer',
    rating: 4.8,
    reviews: 1204,
    distanceKm: 4.2,
    verified: true,
  },
  {
    id: 'b3',
    name: 'Speed Motors Garage',
    type: 'Garage',
    rating: 4.5,
    reviews: 268,
    distanceKm: 2.6,
    verified: true,
    specialist: 'Engine & AC specialist',
  },
  {
    id: 'b4',
    name: 'City Car Care',
    type: 'Garage',
    rating: 4.3,
    reviews: 97,
    distanceKm: 6.9,
    verified: false,
    specialist: 'Denting & painting',
  },
  {
    id: 'b5',
    name: 'Balaji Spare Mart',
    type: 'Retailer',
    rating: 4.1,
    reviews: 58,
    distanceKm: 3.3,
    verified: true,
  },
  {
    id: 'b6',
    name: 'Highway Rescue 24x7',
    type: 'Towing',
    rating: 4.6,
    reviews: 441,
    distanceKm: 5.1,
    verified: true,
  },
];

export const RTO_SERVICES = [
  'Ownership transfer',
  'RC renewal',
  'Duplicate RC',
  'NOC for other state',
  'Address change in RC',
  'Hypothecation removal',
  'Fitness certificate',
];

export const INSURANCE_SERVICES = [
  'Renew policy',
  'New policy',
  'Claim help',
  'Add-on cover',
];
export const WARRANTY_PLANS = [
  '1 year extended warranty',
  '2 year extended warranty',
  '3 year extended warranty',
];
export const ROADSIDE_PROBLEMS = [
  { id: 'tow', label: 'Need towing', icon: 'car' },
  { id: 'battery', label: 'Battery dead', icon: 'battery-dead' },
  { id: 'tyre', label: 'Flat tyre', icon: 'disc' },
  { id: 'fuel', label: 'Out of fuel', icon: 'water' },
  { id: 'lock', label: 'Key locked inside', icon: 'key' },
  { id: 'accident', label: 'Accident', icon: 'medkit' },
];
