export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric' | 'Hybrid';
export type VehicleType = 'Car' | 'Bike' | 'Commercial';

export interface UserProfile {
  id: string;
  phone: string;
  name: string;
  email?: string;
  /** true = no WhatsApp or SMS about bookings, only in the app. */
  quiet?: boolean;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  pincode: string;
  area: string;
  city: string;
  state: string;
  source: 'gps' | 'manual';
}

export interface Address {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  line1: string;
  line2?: string;
  pincode: string;
  city: string;
  state: string;
  isDefault?: boolean;
}

/** One vehicle as decoded from the vehicle master database (plate / VIN / brand-model-year). */
export interface Vehicle {
  id: string;
  type: VehicleType;
  brand: string;
  model: string;
  variant: string;
  year: number;
  fuel: FuelType;
  engine?: string;
  transmission?: 'Manual' | 'Automatic';
  plateNumber?: string;
  vin?: string;
  color?: string;
}

export interface SavedVehicle extends Vehicle {
  nickname?: string;
  isDefault?: boolean;
}

export type SearchMode = 'plate' | 'vin' | 'bmy';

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

/** Paperwork services: they share one screen. */
export type DocumentCategory = Extract<
  CategoryId,
  'rto' | 'insurance' | 'warranty' | 'finance' | 'dealer'
>;

export interface Category {
  id: CategoryId;
  name: string;
  short: string;
  icon: string;
  tint: string;
  /** product = parts delivered, service = work done by a partner, document = RTO/insurance style paperwork */
  kind: 'product' | 'service' | 'document' | 'emergency';
  description: string;
}

/**
 * Part quality, as the blueprint compares it.
 * OEM = genuine, carmaker-branded. OES = same factory supplier, own brand. Aftermarket = other brands.
 * Who sells it (dealer, distributor, retailer) is the business type, not this.
 */
export type PartSource = 'OEM' | 'OES' | 'Aftermarket';

export type StockStatus = 'in_stock' | 'limited' | 'out_of_stock';

/** A part or service that fits the selected vehicle (fitment). */
export interface CatalogItem {
  id: string;
  categoryId: CategoryId;
  name: string;
  group: string;
  partNumber?: string;
  priceFrom: number;
  priceTo: number;
  sources?: PartSource[];
  /** Part brands available, e.g. Bosch, Castrol. Used by text search. */
  brands?: string[];
  durationMins?: number;
  note?: string;
  /** How many shops near the customer sell it. Missing for common requests. */
  shops?: number;
}

export interface Business {
  id: string;
  name: string;
  type: string;
  rating: number;
  reviews: number;
  distanceKm: number;
  verified: boolean;
  specialist?: string;
}

export interface Quote {
  id: string;
  inquiryId: string;
  business: Business;
  price: number;
  deliveryFee: number;
  etaMins: number;
  partSource?: PartSource;
  /** Part number the partner will supply (OEM number, or the brand's own number for OES/aftermarket). */
  partNumber?: string;
  partBrand?: string;
  stock?: StockStatus;
  stockQty?: number;
  warrantyMonths?: number;
  note?: string;
}

export type InquiryStatus =
  | 'Sent'
  | 'Quoted'
  | 'Booked'
  | 'Expired'
  | 'Cancelled';

export interface Inquiry {
  id: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: CatalogItem[];
  note?: string;
  fulfilment: 'delivery' | 'pickup' | 'at_location' | 'visit';
  status: InquiryStatus;
  createdAt: string;
  quoteCount: number;
  /** Partners the request went to. */
  askedCount: number;
  expiresAt: string;
}

/** Category status engine from the meeting: the same steps for every category. */
export type OrderStatus =
  | 'Received'
  | 'Accepted'
  | 'PaymentPending'
  | 'Paid'
  | 'Processing'
  | 'OutForDelivery'
  | 'Completed'
  | 'Closed'
  | 'Cancelled';

export interface OrderEvent {
  status: OrderStatus;
  at?: string;
  note?: string;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';

export interface MapPoint {
  lat: number;
  lng: number;
}

export interface Proof {
  kind: string;
  name: string;
  at: string;
  type?: 'photo' | 'video';
  url?: string;
}

export interface Order extends MapPoint {
  id: string;
  inquiryId: string;
  categoryId: CategoryId;
  vehicle: Vehicle;
  business: Business;
  items: { name: string; qty: number; price: number }[];
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  status: OrderStatus;
  timeline: OrderEvent[];
  paymentMethod?: PaymentMethod;
  deliveryOtp: string;
  /** `at` is the rider's live position, sent only while they carry this order. */
  rider?: {
    name: string;
    phone: string;
    vehicle: string;
    rating: number;
    at?: MapPoint;
  };
  paid: boolean;
  businessPhone?: string;
  businessAddress?: string;
  gstin?: string;
  proofs: Proof[];
  refund?: {
    status: string;
    amount: number;
    note?: string;
    reference?: string;
  };
  address: string;
  slot?: string;
  createdAt: string;
  rated?: number;
}

export interface AppNotification {
  id: string;
  type?: string;
  /** Missing for alerts that are not about one service, such as a refund. */
  categoryId?: CategoryId;
  title: string;
  body: string;
  status?: OrderStatus | 'Quote' | 'Reminder';
  orderId?: string;
  inquiryId?: string;
  at: string;
  read: boolean;
}

export interface Conversation {
  id: string;
  with: 'support' | 'partner';
  title: string;
  orderId?: string;
  unread: number;
  messages: ChatMessage[];
}

export interface ChatMessage {
  id: string;
  from: 'me' | 'business' | 'system';
  text: string;
  at: string;
}

export type ComplaintStatus = 'Open' | 'InReview' | 'Resolved';

export interface Complaint {
  id: string;
  orderId: string;
  categoryId: CategoryId;
  businessName: string;
  reason: string;
  details: string;
  photoUri?: string;
  status: ComplaintStatus;
  createdAt: string;
  updates: {
    status: ComplaintStatus;
    at: string;
    note: string;
    url?: string;
  }[];
}
