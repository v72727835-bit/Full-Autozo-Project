/** Shapes the common backend sends to the Super Admin panel (see anshpath-api/src/admin.ts). */
export type CategoryId = string;
export type Kind = 'product' | 'service' | 'document' | 'emergency';
export interface Category { id: CategoryId; name: string; kind: Kind; enabled: boolean; description: string }

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric' | 'Hybrid';
export type VehicleType = 'Car' | 'Bike' | 'Commercial';
export interface Vehicle { brand: string; model: string; variant: string; year: number; fuel: string; plateNumber?: string }
export interface MasterModel { id: string; brand: string; model: string; type: VehicleType; yearFrom: number; yearTo: number; fuels: string[]; variants: string[]; engine: string; partsMapped: number }

export type AccountStatus = 'Active' | 'Blocked';
export type Verification = 'Pending' | 'Verified' | 'Rejected';
export interface Customer { id: string; name: string; phone: string; city: string; pincode: string; vehicles: Vehicle[]; orders: number; spent: number; joinedAt: string; status: AccountStatus }

/** Only the last four digits come here. The full number is opened with a reason, and that is logged. */
export interface BankAccount { holder: string; bank: string; accountLast4: string; ifsc: string; autoUpdate: boolean; verified?: boolean; updatedAt?: string }
export interface Doc { id: string; name: string; required: boolean; status: 'Verified' | 'Uploaded' | 'Missing' | 'Rejected'; file?: string; url?: string }
export type PayeeKind = 'partner' | 'rider' | 'store';

export interface Partner {
  id: string; name: string; owner: string; phone: string; type: string; categories: CategoryId[]; pendingCategories: CategoryId[]; specialist?: string; address: string; city: string; pincode: string; serviceRadiusKm: number;
  rating: number; ratingCount: number; orders: number; verification: Verification; status: AccountStatus; online: boolean; gstin?: string; pan?: string; documents: Doc[]; photoProofRequired: boolean; bank: BankAccount; joinedAt: string; whiteLabelId?: string;
}
export type RiderStatus = 'Online' | 'Offline' | 'OnDelivery';
export interface Rider {
  id: string; name: string; phone: string; vehicle: string; city: string; pincode: string; status: RiderStatus; account: AccountStatus; verification: Verification; rating: number; ratingCount: number; deliveries: number;
  earningsDue: number; earningsPaid: number; cashInHand: number; serviceRadiusKm: number; documents: Doc[]; bank: BankAccount; joinedAt: string;
}

export interface Quote { id: string; partnerId: string; partnerName: string; price: number; deliveryFee: number; etaMins: number; partSource?: string; partNumber?: string; partBrand?: string; stock?: string; stockQty?: number; warrantyMonths?: number; selected?: boolean }
export type InquiryStatus = 'Sent' | 'Quoted' | 'Booked' | 'Expired' | 'Cancelled';
export interface Inquiry { id: string; customerId: string; customerName: string; categoryId: CategoryId; vehicle: Vehicle; items: string[]; note?: string; pincode: string; area: string; status: InquiryStatus; createdAt: string; expiresAt: string; quotes: Quote[]; asked: number }

/** Category status engine: the same steps for every category. */
export const ORDER_FLOW = ['Received', 'Accepted', 'PaymentPending', 'Paid', 'Processing', 'OutForDelivery', 'Completed', 'Closed'] as const;
export type OrderStatus = (typeof ORDER_FLOW)[number] | 'Cancelled';
export interface OrderEvent { status: OrderStatus; at: string; note?: string; by: string }
export interface Job { id: string; status: string; fee: number; rider?: { id: string; name: string; phone: string }; nearby: string[] }
export interface Order {
  id: string; inquiryId: string; customerId: string; customerName: string; customerPhone: string; partnerId: string; partnerName: string; categoryId: CategoryId; vehicle: Vehicle;
  items: { name: string; qty: number; price: number; partNumber?: string; partBrand?: string; partSource?: string }[]; subtotal: number; deliveryFee: number; gst: number; total: number; commission: number; status: OrderStatus; timeline: OrderEvent[];
  paymentMethod: string; paid: boolean; address: string; area: string; pincode: string; distanceKm: number; slot?: string; createdAt: string; otpLocked: boolean; job?: Job; riderId?: string; rating?: number; review?: string;
  proofs: { kind: string; name: string; at: string; type?: string; url?: string }[];
}

export type PaymentStatus = 'Success' | 'Pending' | 'Failed' | 'Refunded';
export interface Payment { id: string; tenant: string; orderId: string; customerName: string; amount: number; method: string; gateway: string; status: PaymentStatus; at: string; gatewayPaymentId?: string }
export interface Refund { id: string; tenant: string; orderId: string; customerName: string; amount: number; reason: string; requestedBy: string; status: 'Requested' | 'Processing' | 'Refunded' | 'Rejected' | 'Failed'; note?: string; reference?: string; createdAt: string; decidedAt?: string; decidedBy?: string }
export interface Settlement { id: string; payee: PayeeKind; payeeId: string; payeeName: string; orderIds: string[]; amount: number; commission: number; status: 'Pending' | 'Settled'; dueOn: string; settledAt?: string; reference?: string; settledBy?: string }
export interface Due { id: string; storeId: string; type: 'commission' | 'subscription' | 'rider' | 'registration'; amount: number; orderId?: string; note: string; status: 'Due' | 'Paid'; at: string; paidAt?: string; reference?: string }

export type ComplaintStatus = 'Open' | 'InReview' | 'Resolved';
export interface Complaint { id: string; orderId: string; customerName: string; partnerName: string; categoryId: CategoryId; reason: string; details: string; hasPhoto: boolean; photoUrl?: string; status: ComplaintStatus; createdAt: string; updates: { status: string; at: string; note: string; by?: string; url?: string }[] }

export type Audience = 'All' | 'Customers' | 'Partners' | 'Riders' | 'Stores';
export interface SentNotification { id: string; audience: Audience; title: string; body: string; sentAt: string; reach: number }
export interface InboxMessage { id: string; from: string; role: string; text: string; at: string; read: boolean; messages: { mine: boolean; text: string; at: string }[] }
export interface AlertItem { id: string; type: string; title: string; body: string; at: string; read: boolean; link?: string }

export interface Branch { id: string; name: string; kind: string; address: string; city: string; pincode: string; phone: string; active: boolean }
export interface WhiteLabelBusiness {
  id: string; slug: string; domain?: string; domainStatus?: 'Waiting' | 'Live'; name: string; tagline: string; owner: string; phone: string; carePhone: string; careEmail?: string; address: string; city: string; pincode: string; logoText: string; logoColor: string; logoUrl?: string;
  categories: CategoryId[]; specialist?: string; serviceRadiusKm: number; gateway: string; gatewayMode: 'own' | 'autozo'; gatewayConnected: boolean; codEnabled: boolean; gstin: string; pan?: string; taxPercent: number; riderPayment: 'business' | 'autozo';
  bank: BankAccount; documents: Doc[]; checklist: { key: string; label: string; ok: boolean }[]; reviewNote?: string; status: 'Setup' | 'Review' | 'Live' | 'Paused'; subscription: { planId?: string; renewsAt?: string; status: 'None' | 'Active' | 'Due' };
  commissionPercent?: number; sharedAllowed: boolean; branches: Branch[]; orders: number; sales: number; createdAt: string;
}
/** A store's private data. It is here only for the hour after someone wrote why they need it. */
export interface StoreData {
  until: string; reason: string; customers: { id: string; name: string; phone: string; city: string }[]; complaints: { id: string; orderId: string; reason: string; details: string; status: string; createdAt: string }[];
  orders: { id: string; createdAt: string; customer: string; phone: string; status: string; items: string; total: number; payment: string; paid: boolean; otpLocked: boolean }[]; payments: { id: string; orderId: string; amount: number; gateway: string; status: string; at: string }[];
}
export interface Plan { id: string; name: string; price: number; months: number; registrationFee: number; commissionPercent: number; active: boolean }

export interface Settings {
  defaultGst: number; minRadiusKm: number; maxRadiusKm: number; quoteExpiryHours: number; riderPayPerDelivery: number; riderPayPerKm: number; deliveryFee: number; commissionPercent: number; commissionByCategory: Record<string, number>; settleAfterDays: number;
  supportPhone: string; supportEmail: string; maintenanceMode: boolean;
}
/** What Firebase shows for a web app. */
export interface FirebaseKeys { apiKey: string; authDomain: string; projectId: string; appId: string }
export interface Integrations {
  gatewayReady: boolean; firebaseReady: boolean; whatsappReady: boolean; vehicleReady: boolean; gateway?: string; gatewayKeyId?: string; firebase?: FirebaseKeys | null; otpPage?: string;
  waPhoneId?: string; waTemplate?: string; waLang?: string; vehicleUrl?: string; testNumbers: { phone: string; otp: string }[];
}
export type Section = 'people' | 'orders' | 'support' | 'money' | 'stores' | 'master' | 'settings' | 'staff';
export type Perms = Partial<Record<Section, 'view' | 'edit'>>;
export interface AdminUser { id: string; name: string; email: string; role: string; active: boolean; createdAt: string }
export interface Audit { id: string; actorName: string; action: string; target: string; note?: string; at: string }

export interface AdminDb {
  me: { id: string; name: string; role: string; perms: Perms }; roles: { id: string; name: string; perms: Perms }[]; categories: Category[]; vehicleMaster: MasterModel[]; customers: Customer[]; partners: Partner[]; riders: Rider[]; orders: Order[]; payments: Payment[];
  settlements: Settlement[]; refunds: Refund[]; dues: Due[]; inquiries: Inquiry[]; complaints: Complaint[]; sent: SentNotification[]; inbox: InboxMessage[]; alerts: AlertItem[]; whiteLabels: WhiteLabelBusiness[]; storeData: Record<string, StoreData>; plans: Plan[];
  settings: Settings; integrations: Integrations; admins: AdminUser[]; audit: Audit[]; system: { startedAt: string; requests: number; errors: number; averageMs: number; slowestMs: number };
}
