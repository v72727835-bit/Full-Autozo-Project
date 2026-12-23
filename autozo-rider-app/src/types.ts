/**
 * Data shapes of the rider side of anshpath-api, the same as in autozo-rider/src/types.ts.
 * A rider job is the delivery leg of a partner or store order.
 */

export type CategoryId = 'spare_parts' | 'tyres' | 'battery' | 'accessories';

export type Verification = 'Pending' | 'Verified' | 'Rejected';
export type DocStatus = 'Verified' | 'Uploaded' | 'Missing' | 'Rejected';

export interface RiderDocument {
  id: string;
  name: string;
  required: boolean;
  status: DocStatus;
  file?: string;
}

export interface BankAccount {
  holder: string;
  bank: string;
  accountLast4: string;
  ifsc: string;
  /** Payouts go to this account automatically when a payout is settled. */
  autoUpdate: boolean;
}

export type VehicleType =
  | 'Bike'
  | 'Scooter'
  | 'Electric scooter'
  | 'Three-wheeler';

export interface RiderVehicle {
  type: VehicleType;
  model: string;
  plate: string;
}

export interface RiderProfile {
  id: string;
  name: string;
  phone: string;
  vehicle: RiderVehicle;
  city: string;
  pincode: string;
  /** Where the rider starts the day; jobs are offered within the work area from here. */
  baseArea: string;
  /** Work area, 5 to 50 km. */
  serviceRadiusKm: number;
  rating: number;
  ratingCount: number;
  verification: Verification;
  /** Online = getting new delivery jobs. */
  online: boolean;
  documents: RiderDocument[];
  bank: BankAccount;
  /** Pay-on-delivery cash still to be handed in. */
  cashInHand: number;
  joinedAt: string;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'online' | 'cod';

/**
 * Rider steps for one delivery. Each step also moves the partner order
 * (status engine): Accepted keeps it at "Packing", PickedUp sets
 * "Out for delivery", Delivered sets "Delivered".
 */
export const JOB_FLOW = [
  'Accepted',
  'AtPickup',
  'PickedUp',
  'AtDrop',
  'Delivered',
] as const;
export type FlowStep = (typeof JOB_FLOW)[number];
export type JobStatus =
  | 'Offered'
  | FlowStep
  | 'Returned'
  | 'Missed'
  | 'Declined'
  | 'Cancelled';

export interface JobEvent {
  status: JobStatus;
  at: string;
  note?: string;
  by: 'rider' | 'partner' | 'store' | 'customer' | 'admin' | 'system';
}

export interface Stop {
  name: string;
  phone: string;
  address: string;
  area: string;
  pincode: string;
  /** 0 until the job is accepted. */
  lat: number;
  lng: number;
}

export interface DeliveryJob {
  id: string;
  /** The partner order this delivery belongs to (same id in Partner and Super Admin). */
  orderId: string;
  categoryId: CategoryId;
  items: { name: string; qty: number; partNumber?: string }[];
  /** Customer vehicle the part is for, shown so the rider can check the right box. */
  forVehicle: string;
  partnerId: string;
  pickup: Stop;
  drop: Stop;
  /** From the rider to the shop, when the job was offered. */
  toPickupKm: number;
  /** From the shop to the customer. */
  tripKm: number;
  /** What the rider earns for this job. */
  fee: number;
  paymentMethod: PaymentMethod;
  /** Cash to collect at the door for pay-on-delivery orders. */
  codAmount: number;
  cashCollected: boolean;
  /** The customer reads a 4-digit code from their app at hand-over; the server checks it. */
  otpChecked: boolean;
  /** Battery jobs: bring the old battery back to the shop. */
  oldBatteryPickup?: boolean;
  oldBatteryPicked?: boolean;
  status: JobStatus;
  timeline: JobEvent[];
  offeredAt: string;
  /** An offer goes to the next rider after this. */
  offerExpiresAt: string;
  returnReason?: string;
  deliveredAt?: string;
  rating?: number;
}

/** One-way alerts from the team (new job, payout, account...). */
export interface Alert {
  id: string;
  type: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  link?: string;
}

/** Two-way chat with the customer or the shop on a job, or with the team support. */
export interface Conversation {
  id: string;
  with: 'customer' | 'partner' | 'store' | 'support';
  title: string;
  jobId?: string;
  messages: { from: 'me' | 'them' | 'system'; text: string; at: string }[];
  unread: number;
}

export type SettlementStatus = 'Pending' | 'Settled';

/** Rider payment: delivery fees for completed jobs, paid to the bank. */
export interface Settlement {
  id: string;
  jobIds: string[];
  amount: number;
  status: SettlementStatus;
  dueOn: string;
  settledAt?: string;
  reference?: string;
}

/** One answer of the server with everything the rider may see. */
export interface RiderState {
  rider: RiderProfile | null;
  jobs: DeliveryJob[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
  /** The phone is proved by OTP but the rider is not registered yet. */
  isNew?: boolean;
  phone?: string;
}

export interface Point {
  lat: number;
  lng: number;
}

export interface Place extends Point {
  pincode: string;
  city: string;
  area: string;
  state: string;
}
