import { CatalogItem, Category, CategoryId } from '../types/models';
import { palette } from '../theme/colors';

/** How each service looks in the app. Which ones are open comes from the server. */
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
  {
    id: 'finance',
    name: 'Vehicle Finance',
    short: 'Finance',
    icon: 'cash',
    tint: palette.mint200,
    kind: 'document',
    description: 'Loan for a new or used vehicle, and refinance',
  },
  {
    id: 'dealer',
    name: 'Car & Bike Dealers',
    short: 'Dealers',
    icon: 'key',
    tint: palette.violet200,
    kind: 'document',
    description: 'Buy, sell or exchange a new or used vehicle',
  },
];

export const categoryById = (id: CategoryId) =>
  CATEGORIES.find(c => c.id === id) ?? CATEGORIES[0];

/**
 * What people usually ask for. These carry no price or part number on purpose:
 * prices come only from real shops (see catalog.service) and from quotes.
 */
const COMMON: Partial<Record<CategoryId, Record<string, string[]>>> = {
  spare_parts: {
    Brakes: [
      'Front brake pads (set)',
      'Rear brake shoes (set)',
      'Brake disc rotor',
    ],
    Engine: [
      'Engine oil',
      'Engine oil filter',
      'Air filter',
      'Coolant',
      'Spark plugs',
    ],
    Clutch: ['Clutch kit (3-piece)'],
    'Body and lights': [
      'Headlamp',
      'Tail lamp',
      'Side mirror',
      'Wiper blades (pair)',
    ],
    Suspension: ['Front shock absorber', 'Rear shock absorber'],
  },
  garage: {
    Service: ['General service', 'Oil change'],
    'Specialist work': [
      'AC service and gas refill',
      'Engine check and repair',
      'Electrical and wiring repair',
      'Clutch and gearbox repair',
    ],
    Body: ['Denting and painting'],
  },
  washing: {
    Wash: ['Outside foam wash', 'Full wash, inside and outside'],
    Detailing: [
      'Rubbing and polish',
      'Ceramic coating',
      'Interior deep cleaning',
    ],
  },
  tyres: {
    Tyres: ['New tyre', 'Tube', 'Alloy wheel'],
    Work: ['Wheel alignment and balancing', 'Puncture repair'],
  },
  battery: {
    Battery: ['New battery', 'New battery with old battery exchange'],
    Work: ['Jump start at my place', 'Alternator repair'],
  },
  accessories: {
    Interior: ['Seat covers (full set)', 'Floor mats'],
    Electronics: ['Dash camera', 'Music system', 'Reverse camera'],
    Outside: ['Body cover', 'Helmet'],
  },
};

export const COMMON_ITEMS: CatalogItem[] = Object.entries(COMMON).flatMap(
  ([categoryId, groups]) =>
    Object.entries(groups ?? {}).flatMap(([group, names]) =>
      names.map(name => ({
        id: `${categoryId}:${name}`,
        categoryId: categoryId as CategoryId,
        name,
        group,
        priceFrom: 0,
        priceTo: 0,
      })),
    ),
);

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
export const FINANCE_SERVICES = [
  'New vehicle loan',
  'Used vehicle loan',
  'Loan against my vehicle',
  'Move my loan to another bank',
];
export const DEALER_SERVICES = [
  'Buy a new vehicle',
  'Buy a used vehicle',
  'Sell my vehicle',
  'Exchange my vehicle',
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
