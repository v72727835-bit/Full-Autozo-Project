export type CategoryId =
  | 'spare_parts' | 'garage' | 'washing' | 'tyres' | 'battery'
  | 'towing' | 'rto' | 'insurance' | 'warranty' | 'accessories';

export type Gateway = 'Razorpay' | 'Cashfree' | 'PayU' | 'PhonePe' | 'Paytm';
export type PartSource = 'OEM' | 'OES' | 'Aftermarket';

export interface BankAccount {
  holder: string;
  bank: string;
  accountLast4: string;
  ifsc: string;
  /** When on, a bank change here is pushed to the store's own gateway settlement account by itself. */
  autoUpdate: boolean;
  updatedAt?: string;
}

/** One white label business and its own storefront. */
export interface Store {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  owner: string;
  ownerPhone: string;
  carePhone: string;
  address: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  /** Own logo: text mark + colour, or an uploaded logo file. */
  logoText: string;
  logoColor: string;
  logoFile?: string;
  categories: CategoryId[];
  /** Garage specialist line, e.g. "Engine & AC specialist". */
  specialist?: string;
  /** 5 to 50 km around the store. */
  serviceRadiusKm: number;
  /** Own payment gateway: customer money goes straight to the store's account. */
  gateway: Gateway;
  gatewayKeyId: string;
  gatewayConnected: boolean;
  codEnabled: boolean;
  /** Own tax. */
  gstin: string;
  taxPercent: number;
  /** Who pays the delivery rider: the store (own rider) or Autozo rider on its behalf. */
  riderPayment: 'business' | 'autozo';
  deliveryBase: number;
  deliveryPerKm: number;
  /** Washing stores: what proof the customer gets. */
  washProof?: 'photo' | 'photo_video';
  bank: BankAccount;
  status: 'Live' | 'Setup' | 'Paused';
}

export interface CatalogItem {
  id: string;
  storeId: string;
  category: CategoryId;
  kind: 'product' | 'service' | 'document';
  name: string;
  description: string;
  price: number;
  mrp?: number;
  // parts and tyres
  partNumber?: string;
  brand?: string;
  source?: PartSource;
  stock?: number;
  /** Vehicle keys this part fits (see VEHICLES). Empty = universal. */
  fits?: string[];
  // services
  durationMins?: number;
  includes?: string[];
  /** Battery: amount off when the old battery is given back. */
  oldBatteryExchange?: number;
  /** RTO: documents the customer must upload. */
  needsDocs?: string[];
  /** Done at the customer's address (doorstep) instead of at the shop. */
  doorstep?: boolean;
}

export interface Vehicle {
  key: string;
  brand: string;
  model: string;
  years: string;
  fuel: string;
  type: 'Car' | 'Bike';
}

export interface Place {
  pincode: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
}

export interface Customer {
  phone: string;
  name: string;
  address: string;
  pincode: string;
}

export type FlowKind = 'delivery' | 'service' | 'rto';

export interface OrderLine {
  itemId: string;
  name: string;
  qty: number;
  price: number;
  exchange?: boolean;
}

export interface Proof {
  stage: 'before' | 'after';
  type: 'photo' | 'video';
  file: string;
  at: string;
}

export interface OrderDoc {
  name: string;
  file?: string;
  status: 'Missing' | 'Uploaded' | 'Verified';
}

export interface Order {
  id: string;
  storeId: string;
  flow: FlowKind;
  step: number;
  cancelled?: boolean;
  customer: Customer;
  area: string;
  distanceKm: number;
  vehicle?: { plate?: string; label: string };
  slot?: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  tax: number;
  taxPercent: number;
  deliveryFee: number;
  total: number;
  payment: 'online' | 'cod';
  /** Gateway name and who received the money, frozen at order time. */
  gateway?: Gateway;
  paidTo: string;
  deliveryOtp?: string;
  rider?: { name: string; phone: string; paidBy: 'business' | 'autozo'; fee: number };
  proofs: Proof[];
  docs: OrderDoc[];
  timeline: { step: number; at: string; note?: string }[];
  createdAt: string;
}
