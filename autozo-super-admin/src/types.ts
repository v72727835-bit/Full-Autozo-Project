/**
 * Data shapes for the Super Admin panel.
 * They follow the new customer app (autozo-customer/src/types/models.ts)
 * so both sides can share one backend later.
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
  | 'accessories';

export interface Category {
  id: CategoryId;
  name: string;
  kind: 'product' | 'service' | 'document' | 'emergency';
  enabled: boolean;
  /** Commission is not set here: it is for the client to decide later. */
  description: string;
}

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric' | 'Hybrid';
export type VehicleType = 'Car' | 'Bike' | 'Commercial';

export interface Vehicle {
  brand: string;
  model: string;
  variant: string;
  year: number;
  fuel: FuelType;
  plateNumber?: string;
}

export interface MasterModel {
  id: string;
  brand: string;
  model: string;
  type: VehicleType;
  yearFrom: number;
  yearTo: number;
  fuels: FuelType[];
  variants: string[];
  engine: string;
  partsMapped: number;
}

export type AccountStatus = 'Active' | 'Blocked';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  city: string;
  pincode: string;
  vehicles: Vehicle[];
  orders: number;
  spent: number;
  joinedAt: string;
  status: AccountStatus;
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

export interface Partner {
  id: string;
  name: string;
  owner: string;
  phone: string;
  type: string;
  categories: CategoryId[];
  specialist?: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  rating: number;
  orders: number;
  verification: Verification;
  status: AccountStatus;
  gstin?: string;
  documents: { name: string; ok: boolean }[];
  /** Washing partners must upload before / after photo or video. */
  photoProofRequired: boolean;
  bank: BankAccount;
  joinedAt: string;
  whiteLabelId?: string;
}

export type RiderStatus = 'Online' | 'Offline' | 'OnDelivery';

export interface Rider {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  city: string;
  status: RiderStatus;
  verification: Verification;
  rating: number;
  deliveries: number;
  earningsDue: number;
  earningsPaid: number;
  bank: BankAccount;
  joinedAt: string;
}

export type PartSource = 'OEM' | 'OES' | 'Aftermarket';
export type StockStatus = 'in_stock' | 'limited' | 'out_of_stock';

export interface Quote {
  id: string;
  partnerId: string;
  partnerName: string;
  price: number;
  deliveryFee: number;
  etaMins: number;
  partSource?: PartSource;
  partNumber?: string;
  partBrand?: string;
  stock?: StockStatus;
  stockQty?: number;
  warrantyMonths?: number;
  selected?: boolean;
}

export type InquiryStatus = 'Sent' | 'Quoted' | 'Booked' | 'Expired' | 'Cancelled';

export interface Inquiry {
  id: string;
  customerId: string;
  customerName: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: string[];
  pincode: string;
  status: InquiryStatus;
  createdAt: string;
  quotes: Quote[];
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

export type OrderStatus = (typeof ORDER_FLOW)[number] | 'Cancelled';

export interface OrderEvent {
  status: OrderStatus;
  at: string;
  note?: string;
  by: 'customer' | 'partner' | 'rider' | 'admin' | 'system';
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';

export interface Order {
  id: string;
  inquiryId: string;
  customerId: string;
  customerName: string;
  partnerId: string;
  partnerName: string;
  riderId?: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: { name: string; qty: number; price: number; partNumber?: string }[];
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  status: OrderStatus;
  timeline: OrderEvent[];
  paymentMethod: PaymentMethod;
  deliveryOtp: string;
  address: string;
  createdAt: string;
  whiteLabelId?: string;
}

export type PaymentStatus = 'Success' | 'Pending' | 'Failed' | 'Refunded';

export interface Payment {
  id: string;
  orderId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  gateway: string;
  status: PaymentStatus;
  at: string;
}

export type SettlementStatus = 'Pending' | 'Settled';

export interface Settlement {
  id: string;
  payee: 'partner' | 'rider';
  payeeId: string;
  payeeName: string;
  orderIds: string[];
  amount: number;
  status: SettlementStatus;
  dueOn: string;
  settledAt?: string;
  reference?: string;
}

export type ComplaintStatus = 'Open' | 'InReview' | 'Resolved';

export interface Complaint {
  id: string;
  orderId: string;
  customerName: string;
  partnerName: string;
  categoryId: CategoryId;
  reason: string;
  details: string;
  hasPhoto: boolean;
  status: ComplaintStatus;
  createdAt: string;
  updates: { status: ComplaintStatus; at: string; note: string }[];
}

export type Audience = 'All' | 'Customers' | 'Partners' | 'Riders';

export interface SentNotification {
  id: string;
  audience: Audience;
  title: string;
  body: string;
  sentAt: string;
  reach: number;
}

/** Messages that come back to admin (two-way notifications). */
export interface InboxMessage {
  id: string;
  from: string;
  role: 'Customer' | 'Partner' | 'Rider';
  text: string;
  at: string;
  read: boolean;
  replies: { text: string; at: string }[];
}

export type Gateway = 'Razorpay' | 'Cashfree' | 'PayU' | 'PhonePe' | 'Paytm';

export interface WhiteLabelBusiness {
  id: string;
  name: string;
  owner: string;
  phone: string;
  city: string;
  logoColor: string;
  logoText: string;
  categories: CategoryId[];
  serviceRadiusKm: number;
  gateway: Gateway;
  gatewayKeyId: string;
  gatewayConnected: boolean;
  gstin: string;
  taxPercent: number;
  /** Who pays the rider: the business itself or Autozo on its behalf. */
  riderPayment: 'business' | 'autozo';
  bank: BankAccount;
  status: 'Live' | 'Setup' | 'Paused';
  orders: number;
  createdAt: string;
}
