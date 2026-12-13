export interface AdminUser {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'customer' | 'rider' | 'shop' | 'admin' | 'seller' | 'provider';
  warehouse?: string | { _id: string; name: string };
  /** Admins only: super admins can do everything; sub-admins are limited to `permissions`. */
  isSuperAdmin?: boolean;
  /** Normalised list from `/admin/me`. */
  permissions?: string[];
  /** Raw list from the login response. */
  adminPermissions?: string[];
}

/** One toggle in the Team screen; comes from GET /admin/permissions. */
export interface PermissionDef {
  key: string;
  label: string;
}

/** An admin account as the Team screen lists it. */
export interface TeamMember {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  isActive: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  lastLoginAt?: string;
  createdAt: string;
}

export const AD_PLACEMENTS = ['home_top', 'home_mid', 'home_bottom', 'category', 'sidebar'] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];

/** A paid third-party advertisement shown on the website. */
export interface AdCampaign {
  _id: string;
  advertiser: string;
  title: string;
  image: string;
  targetUrl: string;
  placement: AdPlacement;
  startAt?: string | null;
  endAt?: string | null;
  sortOrder: number;
  isActive: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export const PAGE_BLOCK_TYPES = ['heading', 'text', 'image'] as const;
export type PageBlockType = (typeof PAGE_BLOCK_TYPES)[number];

export interface PageBlock {
  type: PageBlockType;
  text?: string;
  image?: string;
  alt?: string;
}

/** A website content page (Terms, Privacy, …) written in the admin panel. */
export interface ContentPage {
  _id: string;
  slug: string;
  title: string;
  blocks: PageBlock[];
  metaDescription?: string;
  isPublished: boolean;
  updatedAt: string;
}

export interface ContentPageSummary {
  _id: string;
  slug: string;
  title: string;
  isPublished: boolean;
  updatedAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface Category {
  _id: string;
  name: string;
  nameHi?: string;
  slug: string;
  icon?: string;
  image?: string;
  tint?: string;
  parent: string | null;
  level: 1 | 2 | 3;
  sortOrder: number;
  isActive: boolean;
}

export type BannerPlacement = 'top' | 'between' | 'middle' | 'category';

export interface Banner {
  _id: string;
  title?: string;
  subtitle?: string;
  cta?: string;
  image: string;
  category?: { _id: string; name: string; slug: string; isActive?: boolean } | string | null;
  /**
   * `top`: the hero carousel. `between`: spread between home page sections. `middle`: the centre of the home page,
   * above a products row. `category`: the top of `category`'s page. Missing on older banners, which are `top`.
   */
  placement?: BannerPlacement;
  sortOrder: number;
  isActive: boolean;
}

export interface Shop {
  _id: string;
  name: string;
  slug: string;
  gstin?: string;
  description?: string;
  phone?: string;
  address: { line1?: string; city?: string; state?: string; pincode?: string };
  location: { type: 'Point'; coordinates: [number, number] };
  isOpen: boolean;
  isActive: boolean;
  deliveryRadiusKm: number;
  minOrderAmount: number;
  deliveryFee: number;
  rating: number;
  createdAt: string;
}

export interface StandardCategory {
  _id: string;
  name: string;
  nameHi?: string;
  position: 'top' | 'bottom';
  sortOrder: number;
  isActive: boolean;
  products?: number;
}

export interface Product {
  _id: string;
  hsn?: string;
  gstRate?: number | null;
  paymentMode?: 'both' | 'cod' | 'online';
  standardCategories?: string[];
  name: string;
  slug: string;
  brand?: string;
  description?: string;
  images: string[];
  /** Optional video: an uploaded file or a YouTube / Vimeo link. */
  video?: string;
  icon?: string;
  price: number;
  mrp: number;
  unit: string;
  stock: number;
  attributes: string[];
  foodType: 'veg' | 'nonveg' | '';
  tags: string[];
  isActive: boolean;
  rating: number;
  /** Shown instead of the rating count, e.g. "5L+". */
  ratingLabel?: string;
  /** Products sharing a group are sizes of one another. */
  variantGroup?: string;
  variantLabel?: string;
  soldCount: number;
  nameHi?: string;
  /** Hidden cart-points value (0-50) - customers never see it. */
  points?: number;
  /** Lower comes first; 1000000 (default) = A-Z after the sorted ones. */
  sortCode?: number | null;
  seller?: { _id: string; name: string; sellerId?: string; sellerProfile?: { firm?: string } } | string;
  shop: { _id: string; name: string } | string;
  shops?: Array<{ _id: string; name: string } | string>;
  productIds?: string[];
  warehouseCount?: number;
  category: { _id: string; name: string } | string;
  createdAt: string;
}

export const ORDER_STATUSES = [
  'placed',
  'accepted',
  'preparing',
  'ready_for_pickup',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'rejected',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Where an order may go next from the admin panel (mirrors the backend).
 * The store steps end at "ready for pickup"; a rider accepting the order is
 * what puts it out for delivery.
 */
export const ADMIN_NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  placed: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
};

export interface OrderItem {
  product: string;
  name: string;
  image?: string;
  icon?: string;
  unit: string;
  price: number;
  mrp: number;
  quantity: number;
  lineTotal: number;
}

export interface HandoverProof { kind: 'photo' | 'video'; url: string; at: string; by?: string }
export interface TripStart { lat: number; lng: number; at?: string }

export interface Order {
  _id: string;
  orderNumber: string;
  user: { _id: string; name: string; phone: string; email?: string } | string;
  shop: { _id: string; name: string; phone?: string } | string;
  rider?: { _id: string; name: string; phone?: string } | string;
  /** Orders still waiting for a rider: riders linked to the warehouse, those who see it in the app, and those online. */
  riderPool?: { linked: number; canSee: number; online: number };
  longDistance?: boolean;
  fulfillment?: 'rider' | 'shiprocket';
  shiprocket?: { orderId?: string; shipmentId?: string; awb?: string; courier?: string; labelUrl?: string; status?: string; syncedAt?: string };
  items: OrderItem[];
  address: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  paymentMethod: 'cod' | 'online';
  /** 'wallet' when the customer paid from their autozo wallet. */
  paidVia?: string;
  paymentStatus: string;
  status: OrderStatus;
  tripStart?: TripStart;
  handoverProof?: HandoverProof[];
  statusHistory: { status: OrderStatus; at: string; note?: string }[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  note?: string;
  createdAt: string;
}

export interface AppUser {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'customer' | 'rider' | 'shop' | 'admin';
  warehouse?: string | { _id: string; name: string };
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface TrendPoint {
  date: string;
  orders: number;
  revenue: number;
  delivered: number;
  cancelled: number;
}

export interface TopProduct {
  _id: string;
  name: string;
  soldCount: number;
  price: number;
  stock: number;
  unit: string;
  images: string[];
  icon?: string;
}

export interface LowStockProduct {
  _id: string;
  name: string;
  stock: number;
  unit: string;
  images: string[];
  icon?: string;
  shop?: { _id: string; name: string } | string;
}

export interface RoleCount {
  total: number;
  active: number;
}

export interface DashboardStats {
  products: { total: number; active: number; lowStock: number };
  categories: number;
  shops: number;
  customers: number;
  usersByRole: Record<string, RoleCount>;
  orders: { total: number; byStatus: Record<string, number> };
  revenue: number;
  today: { orders: number; revenue: number };
  yesterday: { orders: number; revenue: number };
  trend: TrendPoint[];
  topProducts: TopProduct[];
  lowStockList: LowStockProduct[];
  recentCustomers: { _id: string; name: string; phone: string; createdAt: string; lastLoginAt?: string }[];
  recentOrders: Order[];
}

export interface Coupon {
  _id: string;
  code: string;
  description?: string;
  discountType: 'percent' | 'flat';
  value: number;
  maxDiscount: number;
  minOrderAmount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  usageLimit: number;
  perUserLimit: number;
  usedCount: number;
  shops: ({ _id: string; name: string } | string)[];
  isActive: boolean;
  createdAt: string;
}

/* ---------------- settings, support, riders ---------------- */

export interface CategoryRef {
  _id: string;
  name: string;
  slug: string;
  level: 1 | 2 | 3;
}

export interface CompanyDetails {
  name?: string; tagline?: string; address?: string; phone?: string; email?: string; website?: string; gstin?: string; fssai?: string;
  logo?: string; signature?: string; seal?: string; signatoryName?: string; signatoryTitle?: string; declaration?: string; footerNote?: string;
}
export interface SocialLinks { facebook?: string; instagram?: string; youtube?: string; whatsapp?: string; x?: string; telegram?: string; linkedin?: string }

export interface Settings {
  /** Colours the super admin picked (#RRGGBB); empty = the built-in colours. */
  theme?: { brand?: string; accent?: string; darkBrand?: string };
  festival: {
    enabled: boolean;
    /** Menu label customers see, e.g. "Rakhi" or "Diwali". */
    name: string;
    banner?: string;
    sections: { title: string; category: CategoryRef | string }[];
  };
  sixDay: { days: number; categories: (CategoryRef | string)[] };
  cod: { disabledCategories: (CategoryRef | string)[]; message: string };
  riderCodLimit: number;
  riderPay?: {
    enabled: boolean;
    baseFare: number;
    slabs: { maxKm: number; pay: number }[];
    perKmBeyond: number;
    minPerOrder: number;
    minWithdraw: number;
  };
  sellerPay?: {
    commissionPct: number;
    minWithdraw: number;
  };
  providerPay?: {
    commissionPct: number;
    minWithdraw: number;
    dueLimit: number;
  };
  appLinks: { android?: string; ios?: string; rider?: string; warehouse?: string };
  company?: CompanyDetails;
  gst?: { defaultRate: number; deliveryRate: number; homeState: string };
  socialLinks?: SocialLinks;
  socialOther?: { label: string; url: string }[];
  imageMaxKb: number;
  supportPhone?: string;
  deliverySlots: { key: 'instant' | 'twoHour' | 'nextDay'; label: string; enabled: boolean }[];
  twoHourCharge: { enabled: boolean; amount: number };
  pricing: {
    handlingFee: number;
    bands: { upToKm: number; minOrder: number; freeAbove: number; fee: number; nextDay: boolean; redOrder: boolean }[];
    beyondDays: number;
    beyondMinOrder: number;
    /** Flat delivery charge that replaces the bands and the 1/2/3 day slots while on (missing = on, Rs 99 up to 20 km). */
    standard?: { enabled: boolean; fee: number; maxKm: number; minOrder: number };
  };
  filters: { key: string; label: string; kind: 'brand' | 'price' | 'discount' | 'rating' | 'diet' | 'stock'; enabled: boolean }[];
  priceSortEnabled: boolean;
  googleReviewUrl?: string;
  cartPoints: { enabled: boolean; target: number; suggestions: (string | { _id: string; name: string; unit?: string })[] };
}

export const ENQUIRY_LABELS: Record<string, string> = {
  city_manager: 'Contact with City manager',
  invest: 'Invest with us',
  delivery_partner: 'Delivery partner contact',
  seller: 'Sell your product with us',
  advertise: 'Advertise your brand',
  complaint: 'Complaint to City manager',
};

export type ServiceRequestStatus = 'new' | 'contacted' | 'in_progress' | 'completed' | 'cancelled';

export const SERVICE_REQUEST_STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  in_progress: 'Work in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/** "Request a service" from the website: the team contacts the customer and fulfils it. */
export interface ServiceRequest {
  _id: string;
  requestNumber: string;
  user?: { _id: string; name: string; phone?: string; email?: string } | string;
  fullName: string;
  mobile: string;
  email: string;
  otherPhone?: string;
  category?: { _id: string; name: string; slug: string } | string;
  serviceName: string;
  details: string;
  address?: string;
  city: string;
  pincode?: string;
  preferredDate?: string;
  preferredTime?: string;
  budget?: number;
  contactBy: 'call' | 'whatsapp' | 'email';
  status: ServiceRequestStatus;
  customerNote?: string;
  adminNote?: string;
  quotedPrice?: number;
  assignedTo?: string;
  history: { status: ServiceRequestStatus; note?: string; by?: string; at: string }[];
  contactLog: { via: 'call' | 'whatsapp' | 'email'; by?: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Enquiry {
  _id: string;
  kind: string;
  fullName: string;
  email: string;
  mobile: string;
  otherPhone?: string;
  reason: string;
  createdAt: string;
}

export interface SellerProfile {
  firm: string;
  address: string;
  mobile: string;
  aadhaar?: string;
  pan?: string;
  bankName: string;
  accountNumber: string;
  holderName: string;
  accountType: 'current' | 'savings';
  ifsc: string;
  locked: boolean;
  submittedAt: string;
}

export interface SellerRow {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  isActive: boolean;
  sellerId?: string;
  sellerProfile?: SellerProfile;
  sellerWarehouses?: { _id: string; name: string }[];
  listings: number;
  createdAt: string;
}

export interface SellerStats {
  liveListings: number;
  totalListings: number;
  orders: number;
  revenue: number;
  unseenOrders: number;
}

export interface Notice {
  _id: string;
  message: string;
  createdAt: string;
}

export interface TicketMessage {
  from: 'customer' | 'admin';
  text: string;
  at: string;
}

export interface Ticket {
  _id: string;
  user: { _id: string; name: string; phone: string; email?: string } | string;
  phone: string;
  query: string;
  status: 'open' | 'closed';
  messages: TicketMessage[];
  adminUnread: number;
  customerUnread: number;
  lastMessageAt: string;
  createdAt: string;
}

export interface StockAlert {
  _id: string;
  product: { _id: string; name: string; unit: string; stock: number; images?: string[]; icon?: string } | string;
  user?: { _id: string; name: string } | string;
  phone: string;
  notified: boolean;
  createdAt: string;
}

export interface RiderRow {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  warehouse?: { _id: string; name: string } | string;
  warehouses?: { _id: string; name: string }[];
  isActive: boolean;
  online: boolean;
  paused: boolean;
  lastSeenAt?: string | null;
  codPending: number;
  codCollected: number;
  deliveredCount: number;
  cancelledCount: number;
  longDistance?: boolean;
}

export interface RiderTotals {
  totals: { codPending: number; codCollected: number; online: number };
  codLimit: number;
}

export interface AdminAlert {
  _id: string;
  type: 'rider_paused' | 'warehouse_registered' | 'provider_registered' | 'service_request';
  message: string;
  rider?: { _id: string; name: string; email?: string } | string;
  read: boolean;
  createdAt: string;
}

export interface WarehouseApplication {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  sellerStatus: 'pending' | 'approved' | 'rejected';
  sellerRejectReason?: string;
  warehouseApplication?: {
    shopName: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    lat: number;
    lng: number;
    gst?: string;
    note?: string;
    submittedAt: string;
  };
  createdAt: string;
}

export interface MediaItem {
  _id: string;
  kind: 'photo' | 'video';
  title: string;
  caption?: string;
  url: string;
  thumbnail?: string;
  /** Videos only: how the website plays the link, and its cover. */
  videoType?: 'youtube' | 'vimeo' | 'file';
  embedUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

/* ---------- Services vertical ---------- */
export interface ProviderApplication {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  providerId?: string;
  isActive?: boolean;
  providerStatus: 'pending' | 'approved' | 'rejected';
  providerRejectReason?: string;
  /** How far this provider serves: the radius set for the whole account (null = per-service), and the range their services use. */
  serviceArea?: { radiusKm: number | null; services: number; minKm: number | null; maxKm: number | null };
  providerApplication?: {
    firm: string;
    category?: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    lat: number;
    lng: number;
    about?: string;
    submittedAt: string;
  };
  createdAt: string;
}

export interface ServiceCategoryRow {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  image?: string;
  isActive: boolean;
  sort: number;
}

export interface ServiceRow {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  images: string[];
  video?: string;
  price: number;
  mrp?: number;
  priceUnit: 'fixed' | 'hourly' | 'visit' | 'per_km';
  includedKm?: number;
  perKmRate?: number;
  durationMins: number;
  serviceRadiusKm: number;
  availability: { day: string; open: string; close: string }[];
  isActive: boolean;
  rating: number;
  ratingCount: number;
  bookingCount: number;
  category: { _id: string; name: string; slug: string } | string;
}

export type BookingStatus =
  | 'requested' | 'accepted' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled' | 'rejected' | 'expired';

export interface ServiceBookingRow {
  _id: string;
  bookingNumber: string;
  status: BookingStatus;
  price: number;
  paymentMethod: string;
  paidVia?: string;
  paymentStatus: string;
  scheduledAt?: string;
  tripStart?: TripStart;
  handoverProof?: HandoverProof[];
  note?: string;
  completionOtp?: string;
  distanceKm?: number;
  snapshot: { title: string; image?: string; price: number; priceUnit: string; durationMins: number; includedKm?: number; perKmRate?: number };
  address: {
    name: string; phone: string; line1: string; line2?: string; landmark?: string;
    city: string; state: string; pincode: string; location?: { lat: number; lng: number };
  };
  customer?: { _id: string; name: string; phone?: string } | string;
  provider?: { _id: string; name: string; phone?: string; providerId?: string } | string;
  service?: { _id: string; title: string } | string;
  statusHistory?: { status: BookingStatus; at: string; by?: string; note?: string }[];
  rating?: number;
  createdAt: string;
}

export interface RingItem {
  dispatchId: string;
  kind: string;
  bookingId?: string;
  orderId?: string;
  since: string;
}
