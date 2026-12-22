/** Shapes stored in the database. Panels get trimmed copies of these (see state.ts), never the raw record. */
export type Role = 'admin' | 'partner' | 'rider' | 'store' | 'customer';
export type Verification = 'Pending' | 'Verified' | 'Rejected';
export type Kind = 'product' | 'service' | 'document' | 'emergency';
export type DocStatus = 'Verified' | 'Uploaded' | 'Missing' | 'Rejected';

export interface Category { id: string; name: string; kind: Kind; enabled: boolean; description: string }
export interface Vehicle { brand: string; model: string; variant: string; year: number; fuel: string; plateNumber?: string; vin?: string; type?: string; engine?: string; transmission?: string; id?: string; color?: string }

export interface Bank { holder: string; bank: string; accountLast4: string; ifsc: string; autoUpdate: boolean; updatedAt?: string; sealed?: string; verified?: boolean }
export interface Kyc { id: string; name: string; required: boolean; status: DocStatus; file?: string; fileId?: string }

export interface AdminUser { id: string; email: string; name: string; role: string; pass: string; active: boolean; createdAt: string }

/** kind says what the login may do; storeId is set for store staff and for a store's own customers. */
export interface Session { id: string; role: Role; subject: string; storeId?: string; expiresAt: string }
export interface Otp { id: string; hash: string; expiresAt: string; tries: number; sentAt: string; sends: number; dayStart: string }

export interface Customer { id: string; tenant: string; phone: string; name: string; email?: string; address: string; pincode: string; city: string; vehicles: Vehicle[]; status: 'Active' | 'Blocked'; joinedAt: string; quiet?: boolean }

export interface Partner {
  id: string; name: string; owner: string; phone: string; type: string; categories: string[]; pendingCategories: string[];
  specialist?: string; address: string; city: string; pincode: string; lat: number; lng: number; serviceRadiusKm: number;
  verification: Verification; status: 'Active' | 'Blocked'; online: boolean; gstin?: string; pan?: string;
  documents: Kyc[]; photoProofRequired: boolean; bank: Bank; joinedAt: string; ratingSum: number; ratingCount: number; whiteLabelId?: string;
}

export interface Rider {
  id: string; tenant: string; name: string; phone: string; vehicle: { type: string; model: string; plate: string };
  city: string; pincode: string; baseArea: string; lat: number; lng: number; serviceRadiusKm: number;
  verification: Verification; status: 'Active' | 'Blocked'; online: boolean; documents: Kyc[]; bank: Bank; joinedAt: string;
  ratingSum: number; ratingCount: number; cashInHand: number; at?: { lat: number; lng: number; at: string };
}

export interface Branch { id: string; name: string; kind: 'Shop' | 'Warehouse' | 'Service centre'; address: string; pincode: string; city: string; phone: string; lat: number; lng: number; active: boolean }
export interface Store {
  id: string; slug: string; domain?: string; domainStatus?: 'Waiting' | 'Live'; name: string; tagline: string; owner: string; ownerPhone: string; carePhone: string; careEmail?: string;
  address: string; city: string; pincode: string; lat: number; lng: number; logoText: string; logoColor: string; logoFile?: string; logoFileId?: string; photoFileId?: string;
  categories: string[]; specialist?: string; serviceRadiusKm: number;
  gatewayMode: 'own' | 'autozo'; gateway: string; gatewayKeyId: string; gatewaySealed?: string; gatewayConnected: boolean; sharedAllowed: boolean;
  codEnabled: boolean; gstin: string; pan?: string; taxPercent: number; riderPayment: 'business' | 'autozo'; deliveryBase: number; deliveryPerKm: number;
  washProof?: 'photo' | 'photo_video'; bank: Bank; documents: Kyc[]; branches: Branch[];
  status: 'Setup' | 'Review' | 'Live' | 'Paused'; reviewNote?: string;
  subscription: { planId?: string; renewsAt?: string; status: 'None' | 'Active' | 'Due' };
  commissionPercent?: number; apiEnabled: boolean; createdAt: string;
}
export interface StoreStaff { id: string; storeId: string; phone: string; name: string; role: 'owner' | 'manager' | 'orders' | 'accounts'; branchId?: string; active: boolean }

export interface Item {
  id: string; owner: string; category: string; kind: 'product' | 'service' | 'document'; name: string; description: string; price: number; mrp?: number;
  partNumber?: string; brand?: string; source?: string; stock?: number; fits?: string[]; fitsText?: string; durationMins?: number; warrantyMonths?: number;
  includes?: string[]; oldBatteryExchange?: number; needsDocs?: string[]; doorstep?: boolean; active: boolean; photoId?: string;
}

export interface QuoteInput { price: number; deliveryFee: number; etaMins: number; partSource?: string; partNumber?: string; partBrand?: string; stock?: string; stockQty?: number; warrantyMonths: number; note?: string }
export interface Quote extends QuoteInput { id: string; sentAt: string }
export interface Inquiry {
  id: string; customerId: string; customerName: string; categoryId: string; vehicle: Vehicle; items: { id: string; name: string; partNumber?: string; priceFrom: number; priceTo: number; group: string; categoryId: string }[];
  note?: string; fulfilment: string; pincode: string; area: string; lat: number; lng: number; status: 'Sent' | 'Quoted' | 'Booked' | 'Expired' | 'Cancelled';
  createdAt: string; expiresAt: string; abandonedAt?: string;
}
export interface Lead { id: string; inquiryId: string; partnerId: string; distanceKm: number; status: 'New' | 'Quoted' | 'Won' | 'Lost' | 'Expired' | 'Declined'; quote?: Quote; declineReason?: string; orderId?: string; createdAt: string }

export const ORDER_FLOW = ['Received', 'Accepted', 'PaymentPending', 'Paid', 'Processing', 'OutForDelivery', 'Completed', 'Closed'] as const;
export type OrderStatus = (typeof ORDER_FLOW)[number] | 'Cancelled';
export type By = 'customer' | 'partner' | 'rider' | 'admin' | 'system';
export interface Proof { kind: string; name: string; fileId: string; at: string; type?: 'photo' | 'video' }

/** Marketplace order: booked from a quote in the customer app. */
export interface Order {
  id: string; inquiryId: string; leadId: string; customerId: string; customerName: string; customerPhone: string; partnerId: string; partnerName: string;
  categoryId: string; vehicle: Vehicle; items: { name: string; qty: number; price: number; partNumber?: string; partBrand?: string; partSource?: string }[];
  subtotal: number; deliveryFee: number; gst: number; total: number; status: OrderStatus; timeline: { status: OrderStatus; at: string; by: By; note?: string }[];
  paymentMethod: string; paid: boolean; deliveryOtp: string; otpTries: number; otpChecked: boolean; address: string; area: string; pincode: string; lat: number; lng: number; distanceKm: number;
  slot?: string; jobId?: string; riderId?: string; proofs: Proof[]; oldBatteryPicked?: boolean; createdAt: string; rating?: number; review?: string; commission: number; selfDelivery?: boolean; settled?: boolean;
  /** Pieces taken from the partner's list when they accepted. They go back if the order is cancelled. */
  taken?: { itemId: string; qty: number }[];
}

export type Flow = 'delivery' | 'service' | 'rto';
/** Order on a white label store. */
export interface StoreOrder {
  id: string; storeId: string; branchId?: string; customerId: string; flow: Flow; step: number; cancelled?: boolean;
  customer: { phone: string; name: string; address: string; pincode: string }; area: string; lat: number; lng: number; distanceKm: number;
  vehicle?: { plate?: string; label: string }; slot?: string; lines: { itemId: string; name: string; qty: number; price: number; exchange?: boolean }[];
  subtotal: number; discount: number; tax: number; taxPercent: number; deliveryFee: number; total: number; payment: 'online' | 'cod'; paid: boolean; gateway?: string; gatewayMode?: 'own' | 'autozo'; paidTo: string;
  deliveryOtp?: string; otpTries: number; jobId?: string; rider?: { name: string; phone: string; paidBy: 'business' | 'autozo'; fee: number };
  proofs: { stage: 'before' | 'after'; type: 'photo' | 'video'; file: string; fileId: string; at: string }[];
  docs: { name: string; file?: string; fileId?: string; status: 'Missing' | 'Uploaded' | 'Verified' }[];
  timeline: { step: number; at: string; note?: string }[]; createdAt: string; commission: number; rating?: number; settled?: boolean;
}

export const JOB_FLOW = ['Accepted', 'AtPickup', 'PickedUp', 'AtDrop', 'Delivered'] as const;
export type JobStatus = 'Offered' | (typeof JOB_FLOW)[number] | 'Returned' | 'Cancelled';
export interface Stop { name: string; phone: string; address: string; area: string; pincode: string; lat: number; lng: number }
export interface Job {
  id: string; source: 'market' | 'store'; orderId: string; tenant: string; ownerId: string; categoryId: string; items: { name: string; qty: number; partNumber?: string }[]; forVehicle: string;
  pickup: Stop; drop: Stop; tripKm: number; fee: number; feePaidBy: 'business' | 'autozo'; paymentMethod: string; codAmount: number; cashCollected: boolean; otpChecked: boolean;
  oldBatteryPickup: boolean; oldBatteryPicked: boolean; status: JobStatus; riderId?: string; onlyRiderId?: string; declinedBy: string[];
  timeline: { status: string; at: string; by: string; note?: string }[]; offeredAt: string; returnReason?: string; deliveredAt?: string; rating?: number;
}

export interface Payment {
  id: string; tenant: string; source: 'market' | 'store'; orderId: string; customerName: string; amount: number; method: string; gateway: string; account: string;
  linkId?: string; url?: string; gatewayPaymentId?: string; status: 'Pending' | 'Success' | 'Failed' | 'Refunded'; at: string;
}
export interface Refund {
  id: string; tenant: string; source: 'market' | 'store'; orderId: string; customerId: string; customerName: string; amount: number; reason: string; requestedBy: string; status: 'Requested' | 'Processing' | 'Refunded' | 'Rejected' | 'Failed';
  note?: string; reference?: string; createdAt: string; decidedAt?: string; decidedBy?: string;
}
export interface Settlement {
  id: string; payer: string; payee: 'partner' | 'rider' | 'store'; payeeId: string; payeeName: string; orderIds: string[]; amount: number; commission: number;
  status: 'Pending' | 'Settled'; dueOn: string; settledAt?: string; reference?: string; settledBy?: string;
}
/** What a store owes Autozo: commission, subscription, Autozo rider fees. */
export interface Due { id: string; storeId: string; type: 'commission' | 'subscription' | 'rider' | 'registration'; amount: number; orderId?: string; note: string; status: 'Due' | 'Paid'; at: string; paidAt?: string; reference?: string }

export interface Complaint {
  id: string; tenant: string; source: 'market' | 'store'; orderId: string; customerId: string; customerName: string; partnerId: string; partnerName: string; categoryId: string; reason: string; details: string; photoId?: string;
  status: 'Open' | 'InReview' | 'Resolved'; createdAt: string; updates: { status: string; at: string; note: string; by: string; fileId?: string }[];
}
export interface Alert { id: string; to: string; type: string; categoryId?: string; title: string; body: string; at: string; read: boolean; link?: string; orderId?: string; inquiryId?: string; status?: string }

/** members are addresses like "partner:BP1001"; readAt keeps each side's last read time. */
export interface Chat { id: string; members: string[]; key: string; source?: string; orderId?: string; jobId?: string; tenant: string; names: Record<string, string>; readAt: Record<string, string>; lastAt: string }
export interface Message { id: string; chatId: string; from: string; text: string; at: string }

export interface FileRec { id: string; owner: string; name: string; mime: string; size: number; at: string; isPublic?: boolean }
export interface Audit { id: string; actor: string; actorName: string; action: string; target: string; note?: string; at: string }
export interface Plan { id: string; name: string; price: number; months: number; registrationFee: number; commissionPercent: number; active: boolean }
export interface Sent { id: string; audience: string; title: string; body: string; sentAt: string; reach: number }
export interface MasterModel { id: string; brand: string; model: string; type: string; yearFrom: number; /** 0 = still sold. */ yearTo: number; fuels: string[]; variants: string[]; engine: string; partsMapped: number }
export interface Access { id: string; adminId: string; storeId: string; reason: string; until: string }

export interface Settings {
  defaultGst: number; minRadiusKm: number; maxRadiusKm: number; quoteExpiryHours: number; riderPayPerDelivery: number; riderPayPerKm: number; freeDeliveryAbove: number; deliveryFee: number; otpLength: number;
  commissionPercent: number; commissionByCategory: Record<string, number>; settleAfterDays: number; supportPhone: string; supportEmail: string; hindiDefault: boolean; maintenanceMode: boolean;
}
export interface Integrations {
  gateway: string; gatewayKeyId: string; gatewaySealed: string;
  smsProvider: '' | 'msg91' | 'twilio'; smsId: string; smsSender: string; smsOtpTemplate: string; smsAlertTemplate: string; smsSealed: string;
  waPhoneId: string; waTemplate: string; waLang: string; waSealed: string;
  vehicleUrl: string; vehicleSealed: string;
  testNumbers: { phone: string; otp: string }[];
}
