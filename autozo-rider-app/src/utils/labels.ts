import { colors, marks } from '../theme';
import type { CategoryId, FlowStep, JobStatus, VehicleType } from '../types';

/** What each step is called on screen. */
export const STEP_LABEL: Record<JobStatus, string> = {
  Offered: 'New job',
  Accepted: 'Going to shop',
  AtPickup: 'At shop',
  PickedUp: 'On the way',
  AtDrop: 'At customer',
  Delivered: 'Delivered',
  Returned: 'Returned to shop',
  Missed: 'Missed',
  Declined: 'Declined',
  Cancelled: 'Cancelled',
};

/** Button text for the next step. */
export const NEXT_ACTION: Partial<Record<JobStatus, string>> = {
  Accepted: 'Reached the shop',
  AtPickup: 'Parcel picked up',
  PickedUp: 'Reached the customer',
  AtDrop: 'Mark delivered',
} satisfies Partial<Record<FlowStep, string>>;

/** What the customer and the shop see at each step. */
export const ORDER_SEES: Partial<Record<JobStatus, string>> = {
  Accepted: 'Packing, rider assigned',
  AtPickup: 'Packing, rider at shop',
  PickedUp: 'Out for delivery',
  AtDrop: 'Out for delivery, rider at door',
};

export const CATEGORY_NAME: Record<CategoryId, string> = {
  spare_parts: 'Spare parts',
  tyres: 'Tyres and wheels',
  battery: 'Battery and alternator',
  accessories: 'Accessories',
};

export const VEHICLES: { type: VehicleType; note: string }[] = [
  { type: 'Bike', note: 'Parts, batteries, accessories' },
  { type: 'Scooter', note: 'Parts and accessories' },
  { type: 'Electric scooter', note: 'Parts and accessories' },
  { type: 'Three-wheeler', note: 'Tyres and big parcels too' },
];

export const DOCUMENTS = [
  { id: 'aadhaar', name: 'Aadhaar card' },
  { id: 'dl', name: 'Driving licence' },
  { id: 'rc', name: 'Vehicle RC' },
  { id: 'insurance', name: 'Vehicle insurance' },
  { id: 'photo', name: 'Your photo' },
  { id: 'cheque', name: 'Cancelled cheque or passbook' },
];

const STATUS_NAME: Record<string, string> = {
  Uploaded: 'Being checked',
  Pending: 'Pending',
  Settled: 'Paid',
};
export const statusName = (s: string) =>
  STEP_LABEL[s as JobStatus] ?? STATUS_NAME[s] ?? s;

/** Colour of the arrowhead in front of a status. */
export function markFor(s: string) {
  switch (s) {
    case 'Verified':
    case 'Settled':
    case 'Delivered':
    case 'Offered':
      return marks.success;
    case 'Pending':
    case 'Uploaded':
    case 'AtPickup':
    case 'AtDrop':
      return marks.warning;
    case 'Accepted':
    case 'PickedUp':
      return marks.info;
    case 'Rejected':
    case 'Missing':
    case 'Returned':
    case 'Missed':
    case 'Declined':
    case 'Cancelled':
      return marks.danger;
    default:
      return colors.textMuted;
  }
}
