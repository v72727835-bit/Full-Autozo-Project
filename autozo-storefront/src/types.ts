export type Gateway = 'Razorpay' | 'Cashfree';
export type PartSource = 'OEM' | 'OES' | 'Aftermarket';
export type DocStatus = 'Verified' | 'Uploaded' | 'Missing' | 'Rejected';
export type StoreStatus = 'Setup' | 'Review' | 'Live' | 'Paused';

export interface Point { lat: number; lng: number }

export interface Category { id: string; name: string; kind: 'product' | 'service' | 'document' | 'emergency'; description?: string }
export interface MasterModel { id: string; brand: string; model: string; type: string; yearFrom: number; yearTo: number; fuels: string[]; variants: string[]; engine?: string }

export interface Branch {
  id: string; name: string; kind: 'Shop' | 'Warehouse' | 'Service centre';
  address: string; pincode: string; city: string; phone: string; lat: number; lng: number; active: boolean;
}

/** What every visitor may see about a business. */
export interface Store {
  id: string;
  slug: string;
  domain?: string;
  name: string;
  tagline: string;
  carePhone: string;
  careEmail?: string;
  address: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  logoText: string;
  logoColor: string;
  logoUrl?: string;
  photoUrl?: string;
  categories: string[];
  specialist?: string;
  /** 5 to 50 km around the store and around each open branch. */
  serviceRadiusKm: number;
  gateway: Gateway | '';
  gatewayMode: 'own' | 'autozo';
  /** Online payment works for this store right now. */
  gatewayConnected: boolean;
  codEnabled: boolean;
  gstin: string;
  taxPercent: number;
  /** Who pays the delivery rider: the store, or änshpäth from the delivery charge. */
  riderPayment: 'business' | 'autozo';
  deliveryBase: number;
  deliveryPerKm: number;
  washProof?: 'photo' | 'photo_video';
  status: StoreStatus;
  branches: Branch[];
}

export interface StoreCard {
  id: string; slug: string; name: string; tagline: string; city: string; logoText: string; logoColor: string; logoUrl?: string;
  categories: string[]; specialist?: string; serviceRadiusKm: number; status: StoreStatus; items: number;
}

export interface BankAccount { holder: string; bank: string; accountLast4: string; ifsc: string; autoUpdate: boolean; updatedAt?: string; verified?: boolean }
export interface KycDoc { id: string; name: string; required: boolean; status: DocStatus; file?: string; url?: string; note?: string }

/** The business's own copy: settings that customers never see. */
export interface OwnStore extends Store {
  /** The free address, like my-store.anshpath.com. */
  webAddress: string;
  owner: string;
  ownerPhone: string;
  logoFile?: string;
  gatewayKeyId: string;
  sharedAllowed: boolean;
  /** Name of the shared gateway, or '' when there is none. */
  sharedGateway: string;
  onlineReady: boolean;
  pan?: string;
  bank: BankAccount;
  documents: KycDoc[];
  domainStatus?: 'Waiting' | 'Live';
  reviewNote?: string;
  checklist: { key: string; label: string; ok: boolean }[];
}

export interface CatalogItem {
  id: string;
  storeId: string;
  category: string;
  kind: 'product' | 'service' | 'document';
  name: string;
  description: string;
  price: number;
  mrp?: number;
  partNumber?: string;
  brand?: string;
  source?: PartSource;
  stock?: number;
  /** Ids of the vehicle models this part fits. Empty = fits all. */
  fits?: string[];
  durationMins?: number;
  includes?: string[];
  oldBatteryExchange?: number;
  needsDocs?: string[];
  doorstep?: boolean;
  active: boolean;
  photoUrl?: string;
}

export interface Customer { id: string; phone: string; name: string; email?: string; address: string; pincode: string }
export type FlowKind = 'delivery' | 'service' | 'rto';
export interface OrderLine { itemId: string; name: string; qty: number; price: number; exchange?: boolean }
export interface Proof { stage: 'before' | 'after'; type: 'photo' | 'video'; file: string; url?: string; at: string }
export interface OrderDoc { name: string; file?: string; url?: string; status: 'Missing' | 'Uploaded' | 'Verified' }

export interface Order {
  id: string;
  storeId: string;
  branchId?: string;
  flow: FlowKind;
  step: number;
  cancelled?: boolean;
  customer: { phone: string; name: string; address: string; pincode: string };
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
  paid: boolean;
  gateway?: string;
  paidTo: string;
  deliveryOtp?: string;
  payUrl?: string;
  rider?: { name: string; phone: string; paidBy: 'business' | 'autozo'; fee: number };
  /** The delivery trip once it is offered to riders. */
  job?: { id: string; status: string; own: boolean };
  riderAt?: Point & { at: string };
  refund?: { status: string; amount: number; note?: string; reference?: string };
  proofs: Proof[];
  docs: OrderDoc[];
  timeline: { step: number; at: string; note?: string }[];
  createdAt: string;
  rating?: number;
  commission?: number;
}

export interface Alert { id: string; type: string; title: string; body: string; at: string; read: boolean; link?: string; orderId?: string }
export interface Conversation { id: string; with: string; title: string; orderId?: string; unread: number; messages: { from: 'me' | 'them' | 'system'; text: string; at: string }[] }

export type ComplaintStatus = 'Open' | 'InReview' | 'Resolved';
export interface Complaint {
  id: string; orderId: string; customerName?: string; categoryId?: string; reason: string; details: string; photoUrl?: string; photoUri?: string; status: ComplaintStatus; createdAt: string;
  updates: { status: ComplaintStatus; at: string; note: string; by: string; url?: string }[];
}

export type StaffRole = 'owner' | 'manager' | 'orders' | 'accounts';
export type Section = 'orders' | 'items' | 'brand' | 'money' | 'riders' | 'staff' | 'setup';
export interface Staff { id: string; name: string; phone: string; role: StaffRole; branchId?: string; active: boolean }
export interface Rider {
  id: string; name: string; phone: string; vehicle: { type: string; model: string; plate: string }; pincode: string; verification: string;
  status: 'Active' | 'Blocked'; online: boolean; cashInHand: number; rating: number; bank: BankAccount;
}
export interface Refund { id: string; orderId: string; customerName: string; amount: number; reason: string; status: 'Requested' | 'Processing' | 'Refunded' | 'Rejected' | 'Failed'; note?: string; reference?: string; createdAt: string; decidedAt?: string }
export interface Payment { id: string; orderId: string; customerName: string; amount: number; method: string; gateway: string; account: string; status: 'Pending' | 'Success' | 'Failed' | 'Refunded'; at: string }
export interface Settlement { id: string; payer: string; payee: string; payeeId: string; payeeName: string; orderIds: string[]; amount: number; commission: number; status: 'Pending' | 'Settled'; dueOn: string; settledAt?: string; reference?: string }
export interface Due { id: string; type: 'commission' | 'subscription' | 'rider' | 'registration'; amount: number; orderId?: string; note: string; status: 'Due' | 'Paid'; at: string; paidAt?: string; reference?: string }
export interface Plan { id: string; name: string; price: number; months: number; registrationFee: number; commissionPercent: number }
export interface AccessEntry { id: string; actorName: string; action: string; note?: string; at: string }
