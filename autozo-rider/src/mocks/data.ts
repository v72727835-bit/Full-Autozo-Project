/** Fixed lists: category names and the papers a rider needs. */
import type { CategoryId, RiderDocument } from '../types';

export const CATEGORY_NAME: Record<CategoryId, string> = {
  spare_parts: 'Spare Parts',
  tyres: 'Tyres & Wheels',
  battery: 'Battery & Alternator',
  accessories: 'Accessories',
};

export const baseDocuments: RiderDocument[] = [
  { id: 'aadhaar', name: 'Aadhaar card', required: true, status: 'Missing' },
  { id: 'dl', name: 'Driving licence', required: true, status: 'Missing' },
  { id: 'rc', name: 'Vehicle RC', required: true, status: 'Missing' },
  { id: 'insurance', name: 'Vehicle insurance', required: true, status: 'Missing' },
  { id: 'photo', name: 'Your photo', required: true, status: 'Missing' },
  { id: 'cheque', name: 'Cancelled cheque or passbook', required: true, status: 'Missing' },
];
