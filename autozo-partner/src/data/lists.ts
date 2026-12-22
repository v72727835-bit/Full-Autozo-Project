/** Fixed lists: categories, business types and the papers each one needs. */
import type { Category, CategoryId, PartnerDocument } from '../types';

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
  { id: 'finance', name: 'Vehicle Finance', kind: 'document', description: 'New and used vehicle loans, refinance' },
  { id: 'dealer', name: 'Car & Bike Dealers', kind: 'document', description: 'Buy, sell or exchange a vehicle' },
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
  { type: 'Accessories shop', categories: ['accessories'] },
  { type: 'RTO agent', categories: ['rto'] },
  { type: 'Insurance advisor', categories: ['insurance', 'warranty'] },
  { type: 'Loan / finance agent', categories: ['finance'] },
  { type: 'Car / bike dealer', categories: ['dealer'] },
];

export const baseDocuments = (cats: CategoryId[]): PartnerDocument[] => [
  { id: 'aadhaar', name: 'Owner Aadhaar', required: true, status: 'Missing' },
  { id: 'pan', name: 'PAN card', required: true, status: 'Missing' },
  { id: 'gst', name: 'GST certificate', required: cats.some((c) => ['spare_parts', 'tyres', 'battery', 'accessories'].includes(c)), status: 'Missing' },
  { id: 'shop', name: 'Shop / office photo', required: true, status: 'Missing' },
  { id: 'cheque', name: 'Cancelled cheque', required: true, status: 'Missing' },
];
