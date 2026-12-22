/**
 * Inquiry → quotes → booking → payment → tracking → invoice → rating.
 * Mock implementation backed by an in-memory store. Each exported function maps
 * one-to-one to a backend endpoint (noted above it) so the swap is mechanical.
 */
import {
  AppNotification,
  Complaint,
  PartSource,
  CatalogItem,
  CategoryId,
  ChatMessage,
  Inquiry,
  Order,
  OrderStatus,
  PaymentMethod,
  Quote,
  Vehicle,
} from '../types/models';
import { BUSINESSES, categoryById } from '../mocks/catalog';
import { ApiError, delay, uid } from './api/client';

const GST_RATE = 0.18;
/** Demo speed: how often a paid order moves to its next status. */
const STEP_MS = 12000;

export const STATUS_FLOW: OrderStatus[] = [
  'Received',
  'Accepted',
  'PaymentPending',
  'Paid',
  'Processing',
  'OutForDelivery',
  'Completed',
  'Closed',
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Received: 'Received',
  Accepted: 'Accepted',
  PaymentPending: 'Payment pending',
  Paid: 'Paid',
  Processing: 'Processing',
  OutForDelivery: 'On the way',
  Completed: 'Completed',
  Closed: 'Closed',
  Cancelled: 'Cancelled',
};

/** Category-specific wording for the "Processing" and "On the way" steps. */
export const statusLabelFor = (status: OrderStatus, categoryId: CategoryId) => {
  const kind = categoryById(categoryId).kind;
  if (status === 'Processing') {
    if (kind === 'service') return 'Work in progress';
    if (kind === 'document') return 'Paperwork in progress';
    if (kind === 'emergency') return 'Help dispatched';
    return 'Packing';
  }
  if (status === 'OutForDelivery') {
    if (kind === 'product') return 'Out for delivery';
    if (kind === 'emergency') return 'Help arriving';
    return 'Ready';
  }
  return STATUS_LABEL[status];
};

const db = {
  inquiries: [] as Inquiry[],
  quotes: {} as Record<string, Quote[]>,
  orders: [] as Order[],
  paidAt: {} as Record<string, number>,
  notifications: [] as AppNotification[],
  chats: {} as Record<string, ChatMessage[]>,
};

const now = () => new Date().toISOString();

function notify(n: Omit<AppNotification, 'id' | 'at' | 'read'>) {
  db.notifications.unshift({ ...n, id: uid('n'), at: now(), read: false });
}

// ---------- Inquiry ----------

/** POST /inquiries */
export async function createInquiry(input: {
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: CatalogItem[];
  note?: string;
  fulfilment: Inquiry['fulfilment'];
}): Promise<Inquiry> {
  await delay(900);
  const inquiry: Inquiry = {
    ...input,
    id: uid('inq'),
    status: 'Sent',
    createdAt: now(),
    quoteCount: 0,
  };
  db.inquiries.unshift(inquiry);
  db.quotes[inquiry.id] = makeQuotes(inquiry);
  inquiry.quoteCount = db.quotes[inquiry.id].length;
  inquiry.status = 'Quoted';
  notify({
    categoryId: inquiry.categoryId,
    title: `${inquiry.quoteCount} quotes received`,
    body: `Nearby partners replied to your ${categoryById(
      inquiry.categoryId,
    ).name.toLowerCase()} request.`,
    status: 'Quote',
    inquiryId: inquiry.id,
  });
  return inquiry;
}

const QUOTE_SOURCES: PartSource[] = ['OES', 'OEM', 'OEM', 'OEM', 'Aftermarket'];

function partBrandFor(source: PartSource, item?: CatalogItem) {
  if (source === 'OEM') return 'Genuine';
  const brands = item?.brands ?? [];
  return source === 'OES'
    ? brands[0] ?? 'Bosch'
    : brands[1] ?? brands[0] ?? 'Valeo';
}

function partNumberFor(
  source: PartSource,
  item: CatalogItem | undefined,
  i: number,
) {
  const oem = item?.partNumber;
  if (source === 'OEM') return oem ?? `OE-${1000 + i}`;
  const prefix = source === 'OES' ? 'BO' : 'AM';
  return `${prefix}-${(oem ?? 'GEN0000').slice(0, 6)}${i}`;
}

function makeQuotes(inq: Inquiry): Quote[] {
  const firstItem = inq.items[0];
  const base =
    inq.items.reduce((s, i) => s + (i.priceFrom + i.priceTo) / 2, 0) || 1500;
  const kind = categoryById(inq.categoryId).kind;
  const pool =
    kind === 'emergency'
      ? BUSINESSES.filter(b => b.type === 'Towing').concat(
          BUSINESSES.slice(2, 4),
        )
      : BUSINESSES;
  return pool.slice(0, 5).map((b, i) => {
    const factor = [0.86, 1.08, 0.94, 1.17, 0.9][i];
    return {
      id: uid('q'),
      inquiryId: inq.id,
      business: b,
      price: Math.round((base * factor) / 10) * 10,
      deliveryFee: kind === 'product' ? [0, 49, 29, 0, 39][i] : 0,
      etaMins: kind === 'emergency' ? 20 + i * 8 : [45, 120, 60, 180, 90][i],
      partSource: kind === 'product' ? QUOTE_SOURCES[i] : undefined,
      partBrand:
        kind === 'product'
          ? partBrandFor(QUOTE_SOURCES[i], firstItem)
          : undefined,
      partNumber:
        kind === 'product'
          ? partNumberFor(QUOTE_SOURCES[i], firstItem, i)
          : undefined,
      stock:
        kind === 'product'
          ? (
              [
                'in_stock',
                'in_stock',
                'limited',
                'out_of_stock',
                'in_stock',
              ] as const
            )[i]
          : undefined,
      stockQty: kind === 'product' ? [12, 30, 2, 0, 8][i] : undefined,
      warrantyMonths:
        kind === 'product'
          ? [6, 12, 12, 12, 3][i]
          : kind === 'service'
          ? [1, 3, 1, 6, 1][i]
          : undefined,
      note:
        i === 1
          ? 'Genuine part with bill'
          : i === 4
          ? 'Same-day fitting available'
          : undefined,
    };
  });
}

/** GET /inquiries */
export async function listInquiries(): Promise<Inquiry[]> {
  await delay(400);
  return [...db.inquiries];
}

/** GET /inquiries/:id/quotes */
export async function getQuotes(
  inquiryId: string,
): Promise<{ inquiry: Inquiry; quotes: Quote[] }> {
  await delay(700);
  const inquiry = db.inquiries.find(i => i.id === inquiryId);
  if (!inquiry) throw new ApiError('Request not found');
  return { inquiry, quotes: db.quotes[inquiryId] ?? [] };
}

/** Called when a customer leaves without booking: the client asked that vendors still get an alert. */
export async function markInquiryAbandoned(inquiryId: string) {
  const inq = db.inquiries.find(i => i.id === inquiryId);
  if (!inq || inq.status === 'Booked') return;
  // TODO(backend): POST /inquiries/:id/abandoned → push alert to the vendors who quoted
}

// ---------- Booking & payment ----------

/** POST /orders (book a quote) */
export async function bookQuote(input: {
  quote: Quote;
  address: string;
  slot?: string;
}): Promise<Order> {
  await delay(900);
  const inquiry = db.inquiries.find(i => i.id === input.quote.inquiryId);
  if (!inquiry) throw new ApiError('Request not found');
  const subtotal = input.quote.price;
  const gst = Math.round(subtotal * GST_RATE);
  const order: Order = {
    id: `AZ${String(Date.now()).slice(-6)}`,
    inquiryId: inquiry.id,
    categoryId: inquiry.categoryId,
    vehicle: inquiry.vehicle,
    business: input.quote.business,
    items: inquiry.items.length
      ? inquiry.items.map(it => ({ name: it.name, qty: 1, price: subtotal }))
      : [
          {
            name: categoryById(inquiry.categoryId).name,
            qty: 1,
            price: subtotal,
          },
        ],
    subtotal,
    deliveryFee: input.quote.deliveryFee,
    gst,
    total: subtotal + gst + input.quote.deliveryFee,
    status: 'PaymentPending',
    timeline: [
      { status: 'Received', at: now() },
      { status: 'Accepted', at: now() },
      { status: 'PaymentPending', at: now() },
    ],
    deliveryOtp: String(1000 + Math.floor(Math.random() * 9000)),
    address: input.address,
    slot: input.slot,
    createdAt: now(),
  };
  // Split the quoted price across items for a readable invoice.
  if (order.items.length > 1) {
    const each = Math.floor(subtotal / order.items.length);
    order.items = order.items.map((it, i) => ({
      ...it,
      price: i === 0 ? subtotal - each * (order.items.length - 1) : each,
    }));
  }
  inquiry.status = 'Booked';
  db.orders.unshift(order);
  db.chats[order.id] = [
    {
      id: uid('m'),
      from: 'system',
      text: `Booking ${order.id} created with ${order.business.name}.`,
      at: now(),
    },
    {
      id: uid('m'),
      from: 'business',
      text: 'Namaste! We have your request. Please complete payment and we will start right away.',
      at: now(),
    },
  ];
  notify({
    categoryId: order.categoryId,
    title: 'Booking accepted',
    body: `${order.business.name} accepted. Complete payment to confirm.`,
    status: 'PaymentPending',
    orderId: order.id,
  });
  return order;
}

/** POST /payments/verify. Real flow: create Razorpay order on backend → checkout → verify signature. */
export async function payOrder(
  orderId: string,
  method: PaymentMethod,
): Promise<Order> {
  await delay(1400);
  const order = db.orders.find(o => o.id === orderId);
  if (!order) throw new ApiError('Booking not found');
  order.paymentMethod = method;
  order.status = 'Paid';
  order.timeline.push({ status: 'Paid', at: now() });
  db.paidAt[order.id] = Date.now();
  notify({
    categoryId: order.categoryId,
    title: 'Payment received',
    body: `₹${order.total} paid for booking ${order.id}.`,
    status: 'Paid',
    orderId: order.id,
  });
  return order;
}

/** Mock only: moves a paid order through the status flow over time so tracking looks live. */
function advance(order: Order) {
  const paidAt = db.paidAt[order.id];
  if (!paidAt || order.status === 'Closed' || order.status === 'Cancelled')
    return;
  const steps = Math.floor((Date.now() - paidAt) / STEP_MS);
  const after: OrderStatus[] = ['Processing', 'OutForDelivery', 'Completed'];
  const target = after[Math.min(steps, after.length) - 1];
  if (!target) return;
  const targetIdx = STATUS_FLOW.indexOf(target);
  while (STATUS_FLOW.indexOf(order.status) < targetIdx) {
    const next: OrderStatus =
      STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1];
    order.status = next;
    order.timeline.push({ status: next, at: now() });
    if (next === 'OutForDelivery' && !order.rider) {
      order.rider = {
        name: 'Ravi Kumar',
        phone: '9000000000',
        vehicle: 'MH12 RK 4521',
        rating: 4.8,
      };
    }
    notify({
      categoryId: order.categoryId,
      title: statusLabelFor(next, order.categoryId),
      body:
        next === 'OutForDelivery'
          ? `Share OTP ${order.deliveryOtp} only when you receive it.`
          : `Booking ${order.id} is now ${statusLabelFor(
              next,
              order.categoryId,
            ).toLowerCase()}.`,
      status: next,
      orderId: order.id,
    });
  }
}

/** GET /orders */
export async function listOrders(): Promise<Order[]> {
  await delay(500);
  db.orders.forEach(advance);
  return db.orders.map(o => ({ ...o, timeline: [...o.timeline] }));
}

/** GET /orders/:id */
export async function getOrder(orderId: string): Promise<Order> {
  await delay(350);
  const order = db.orders.find(o => o.id === orderId);
  if (!order) throw new ApiError('Booking not found');
  advance(order);
  return { ...order, timeline: [...order.timeline] };
}

/** POST /orders/:id/cancel */
export async function cancelOrder(orderId: string): Promise<Order> {
  await delay(700);
  const order = db.orders.find(o => o.id === orderId);
  if (!order) throw new ApiError('Booking not found');
  if (['OutForDelivery', 'Completed', 'Closed'].includes(order.status))
    throw new ApiError('This booking can no longer be cancelled');
  order.status = 'Cancelled';
  order.timeline.push({ status: 'Cancelled', at: now() });
  delete db.paidAt[order.id];
  notify({
    categoryId: order.categoryId,
    title: 'Booking cancelled',
    body: `Booking ${order.id} was cancelled.`,
    status: 'Cancelled',
    orderId: order.id,
  });
  return { ...order };
}

/** POST /orders/:id/rating */
export async function rateOrder(
  orderId: string,
  stars: number,
  _comment: string,
): Promise<void> {
  await delay(600);
  const order = db.orders.find(o => o.id === orderId);
  if (!order) throw new ApiError('Booking not found');
  order.rated = stars;
  if (order.status === 'Completed') {
    order.status = 'Closed';
    order.timeline.push({ status: 'Closed', at: now() });
  }
}

// ---------- Notifications ----------

/** GET /notifications */
export async function listNotifications(): Promise<AppNotification[]> {
  await delay(400);
  db.orders.forEach(advance);
  return [...db.notifications];
}

export async function markAllRead() {
  db.notifications.forEach(n => (n.read = true));
}

export const unreadCount = () => db.notifications.filter(n => !n.read).length;

// ---------- Two-way chat ----------

/** GET /orders/:id/messages */
export async function getMessages(orderId: string): Promise<ChatMessage[]> {
  await delay(250);
  return [...(db.chats[orderId] ?? [])];
}

/** POST /orders/:id/messages */
export async function sendMessage(
  orderId: string,
  text: string,
): Promise<ChatMessage[]> {
  await delay(300);
  const list = (db.chats[orderId] ??= []);
  list.push({ id: uid('m'), from: 'me', text, at: now() });
  // Mock partner reply.
  setTimeout(() => {
    list.push({
      id: uid('m'),
      from: 'business',
      text: 'Ji, noted. We will update you shortly.',
      at: now(),
    });
  }, 2500);
  return [...list];
}

// ---------- Complaints ----------

const complaints: Complaint[] = [];
/** Demo speed: an open complaint moves to "In review" after this long. */
const REVIEW_AFTER_MS = 20000;

export const COMPLAINT_REASONS = [
  'Wrong part',
  'Damaged part',
  'Part does not fit',
  'Late delivery',
  'Poor service work',
  'Charged extra',
  'Rude behaviour',
  'Other',
];

function advanceComplaint(c: Complaint) {
  if (
    c.status === 'Open' &&
    Date.now() - new Date(c.createdAt).getTime() > REVIEW_AFTER_MS
  ) {
    c.status = 'InReview';
    c.updates.push({
      status: 'InReview',
      at: now(),
      note: 'Autozo support is checking this with the partner.',
    });
    notify({
      categoryId: c.categoryId,
      title: 'Complaint in review',
      body: `Complaint ${c.id} is being checked.`,
      status: 'Reminder',
      orderId: c.orderId,
    });
  }
}

/** POST /complaints (multipart with optional photo) */
export async function createComplaint(input: {
  orderId: string;
  reason: string;
  details: string;
  photoUri?: string;
}): Promise<Complaint> {
  await delay(900);
  const order = db.orders.find(o => o.id === input.orderId);
  if (!order) throw new ApiError('Booking not found');
  const c: Complaint = {
    id: `CMP${String(Date.now()).slice(-5)}`,
    orderId: order.id,
    categoryId: order.categoryId,
    businessName: order.business.name,
    reason: input.reason,
    details: input.details,
    photoUri: input.photoUri,
    status: 'Open',
    createdAt: now(),
    updates: [
      {
        status: 'Open',
        at: now(),
        note: 'Complaint received. We reply within 24 hours.',
      },
    ],
  };
  complaints.unshift(c);
  (db.chats[order.id] ??= []).push({
    id: uid('m'),
    from: 'system',
    text: `Complaint ${c.id} raised: ${c.reason}.`,
    at: now(),
  });
  notify({
    categoryId: c.categoryId,
    title: 'Complaint received',
    body: `We got complaint ${c.id} for booking ${order.id}.`,
    status: 'Reminder',
    orderId: order.id,
  });
  return { ...c };
}

/** GET /complaints */
export async function listComplaints(): Promise<Complaint[]> {
  await delay(400);
  complaints.forEach(advanceComplaint);
  return complaints.map(c => ({ ...c, updates: [...c.updates] }));
}

/** GET /complaints/:id */
export async function getComplaint(id: string): Promise<Complaint> {
  await delay(300);
  const c = complaints.find(x => x.id === id);
  if (!c) throw new ApiError('Complaint not found');
  advanceComplaint(c);
  return { ...c, updates: [...c.updates] };
}
