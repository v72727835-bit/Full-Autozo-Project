/**
 * Data shapes for the Business Partner panel.
 * Names and fields follow the Super Admin (autozo-super-admin/src/types.ts)
 * and the new customer app, so all three can share one backend later.
 */

export type CategoryId =
  | 'spare_parts'
  | 'garage'
  | 'washing'
  | 'tyres'
  | 'battery'
  | 'towing'
  | 'rto'
  | 'insurance'
  | 'warranty'
  | 'accessories'
  | 'finance'
  | 'dealer';

export interface Category {
  id: CategoryId;
  name: string;
  kind: 'product' | 'service' | 'document' | 'emergency';
  description: string;
}

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric' | 'Hybrid';

export interface Vehicle {
  brand: string;
  model: string;
  variant: string;
  year: number;
  fuel: FuelType;
  plateNumber?: string;
  vin?: string;
}

export type Verification = 'Pending' | 'Verified' | 'Rejected';

export interface BankAccount {
  holder: string;
  bank: string;
  accountLast4: string;
  ifsc: string;
  /** Payouts go to this account automatically when an order is settled. */
  autoUpdate: boolean;
}

export type DocStatus = 'Verified' | 'Uploaded' | 'Missing' | 'Rejected';

export interface PartnerDocument {
  id: string;
  name: string;
  required: boolean;
  status: DocStatus;
  file?: string;
}

export interface PartnerProfile {
  id: string;
  name: string;
  owner: string;
  phone: string;
  type: string;
  categories: CategoryId[];
  specialist?: string;
  address: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  rating: number;
  ratingCount: number;
  verification: Verification;
  /** Online = receiving new customer requests. */
  online: boolean;
  gstin?: string;
  pan?: string;
  documents: PartnerDocument[];
  /** Washing partners must upload before / after photo or video. */
  photoProofRequired: boolean;
  bank: BankAccount;
  joinedAt: string;
  /** Categories asked for after joining; the team admin approves them. */
  pendingCategories?: CategoryId[];
  /** Set when this business also runs its own white-label store. */
  whiteLabelId?: string;
}

export type PartSource = 'OEM' | 'OES' | 'Aftermarket';
export type StockStatus = 'in_stock' | 'limited' | 'out_of_stock';

export interface QuoteInput {
  price: number;
  deliveryFee: number;
  etaMins: number;
  partSource?: PartSource;
  partNumber?: string;
  partBrand?: string;
  stock?: StockStatus;
  stockQty?: number;
  warrantyMonths: number;
  note?: string;
}

export interface Quote extends QuoteInput {
  id: string;
  sentAt: string;
}

/** A customer inquiry that reached this partner (5-50 km area, matching category). */
export type LeadStatus = 'New' | 'Quoted' | 'Won' | 'Lost' | 'Expired' | 'Declined';

export interface Lead {
  id: string;
  customerName: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: string[];
  note?: string;
  pincode: string;
  area: string;
  distanceKm: number;
  createdAt: string;
  expiresAt: string;
  /** Emergency request (towing / roadside): stuck vehicle, answer fast. */
  urgent?: boolean;
  status: LeadStatus;
  quote?: Quote;
  /** How many other partners quoted (shown without names or prices). */
  otherQuotes: number;
  declineReason?: string;
  orderId?: string;
}

/** Category status engine: the same steps for every category. */
export const ORDER_FLOW = [
  'Received',
  'Accepted',
  'PaymentPending',
  'Paid',
  'Processing',
  'OutForDelivery',
  'Completed',
  'Closed',
] as const;

export type FlowStatus = (typeof ORDER_FLOW)[number];
export type OrderStatus = FlowStatus | 'Cancelled';

export interface OrderEvent {
  status: OrderStatus;
  at: string;
  note?: string;
  by: 'customer' | 'partner' | 'rider' | 'admin' | 'system';
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'online' | 'cod';

/** Proof files the category asks for (photo / video / PDF). */
export interface ProofFile {
  kind: 'before' | 'after' | 'document' | 'receipt' | 'policy' | 'certificate' | 'jobcard' | 'bill';
  name: string;
  at: string;
  url?: string;
}

export interface Order {
  id: string;
  leadId: string;
  customerName: string;
  /** Shown after payment, so the partner can reach the customer. */
  customerPhone: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: { name: string; qty: number; price: number; partNumber?: string; partBrand?: string; partSource?: PartSource }[];
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  status: OrderStatus;
  timeline: OrderEvent[];
  paymentMethod: PaymentMethod;
  otpChecked: boolean;
  address: string;
  slot?: string;
  rider?: { name: string; phone: string; vehicle: string };
  /** The änshpäth rider job for this order, when one was asked for. */
  job?: { id: string; status: string; fee: number };
  proofs: ProofFile[];
  /** Battery: old battery taken back. */
  oldBatteryPicked?: boolean;
  createdAt: string;
  rating?: number;
  review?: string;
}

export interface CatalogItem {
  id: string;
  kind: 'product' | 'service';
  categoryId: CategoryId;
  name: string;
  partNumber?: string;
  brand?: string;
  source?: PartSource;
  fits: string;
  price: number;
  stockQty?: number;
  durationMins?: number;
  warrantyMonths: number;
  active: boolean;
}

export type ComplaintStatus = 'Open' | 'InReview' | 'Resolved';

export interface Complaint {
  id: string;
  orderId: string;
  customerName: string;
  categoryId: CategoryId;
  reason: string;
  details: string;
  hasPhoto: boolean;
  photoUrl?: string;
  status: ComplaintStatus;
  createdAt: string;
  updates: { status: ComplaintStatus; at: string; note: string; by: 'customer' | 'partner' | 'admin'; url?: string }[];
}

/** One-way alerts from the team (new request, payment, payout...). */
export interface Alert {
  id: string;
  type: 'request' | 'order' | 'payment' | 'payout' | 'complaint' | 'admin';
  categoryId?: CategoryId;
  title: string;
  body: string;
  at: string;
  read: boolean;
  link?: string;
}

/** Two-way: chat with a customer on an order, or with the team support. */
export interface Conversation {
  id: string;
  with: 'customer' | 'rider' | 'support';
  title: string;
  orderId?: string;
  messages: { from: 'me' | 'them' | 'system'; text: string; at: string }[];
  unread: number;
}

export type SettlementStatus = 'Pending' | 'Settled';

export interface Settlement {
  id: string;
  orderIds: string[];
  /** What the bank gets: order value with GST, less commission and cash already collected. */
  amount: number;
  status: SettlementStatus;
  dueOn: string;
  settledAt?: string;
  reference?: string;
}
