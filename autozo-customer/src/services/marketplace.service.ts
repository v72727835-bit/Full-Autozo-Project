/** Request, quotes, booking, payment, tracking, bill, rating and complaints, all from our server. */
import {
  CatalogItem,
  CategoryId,
  ChatMessage,
  Conversation,
  GeoLocation,
  Inquiry,
  Order,
  OrderStatus,
  PaymentMethod,
  Quote,
  Vehicle,
} from '../types/models';
import { categoryById } from '../data/catalog';
import { ApiError, uploadPhoto } from './api/client';
import { CustomerState, refresh, run } from './live';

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
export const statusLabelFor = (
  status: OrderStatus,
  categoryId: CategoryId,
  payment?: PaymentMethod,
) => {
  // Pay on delivery: the booking is fixed, the money comes at the end.
  if (status === 'Paid' && payment === 'cod') return 'Confirmed';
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

/* ---- requests and quotes ---- */

export async function createInquiry(input: {
  categoryId: CategoryId;
  vehicle: Vehicle;
  items: CatalogItem[];
  note?: string;
  fulfilment: Inquiry['fulfilment'];
  location: GeoLocation | null;
}): Promise<{ id: string; asked: number }> {
  const { location, vehicle, items, ...rest } = input;
  if (!location) throw new ApiError('Set your location first');
  const { result } = await run<{ id: string; asked: number }>('createInquiry', {
    ...rest,
    vehicle,
    items: items.map(i => ({
      id: i.id.slice(0, 80),
      name: i.name,
      partNumber: i.partNumber,
      priceFrom: i.priceFrom,
      priceTo: i.priceTo,
      group: i.group,
      categoryId: i.categoryId,
    })),
    pincode: location.pincode,
    // Only GPS is exact. For a typed pincode the server uses its own middle point.
    at:
      location.source === 'gps'
        ? { lat: location.latitude, lng: location.longitude }
        : undefined,
  });
  return result;
}

export const listInquiries = async (): Promise<Inquiry[]> =>
  (await refresh()).inquiries;

export async function getQuotes(
  inquiryId: string,
): Promise<{ inquiry: Inquiry; quotes: Quote[] }> {
  const q = (await refresh()).inquiries.find(i => i.id === inquiryId);
  if (!q) throw new ApiError('Request not found');
  return { inquiry: q, quotes: q.quotes };
}

/** The customer left without booking. Partners get a reminder that they can offer better. */
export const markInquiryAbandoned = (id: string) =>
  run('markAbandoned', { id }).catch(() => {});

export const cancelInquiry = (id: string) => run('cancelInquiry', { id });

/* ---- bookings ---- */

const orderIn = (s: CustomerState, id: string): Order => {
  const o = s.orders.find(x => x.id === id);
  if (!o) throw new ApiError('Booking not found');
  return o;
};

export async function bookQuote(input: {
  quote: Quote;
  address: string;
  slot?: string;
}): Promise<{ id: string }> {
  const { result } = await run<{ id: string }>('bookQuote', {
    quoteId: input.quote.id,
    address: input.address,
    slot: input.slot,
  });
  return result;
}

export const listOrders = async (): Promise<Order[]> =>
  (await refresh()).orders;

export const getOrder = async (id: string): Promise<Order> =>
  orderIn(await refresh(), id);

export const cancelOrder = async (orderId: string, reason = '') =>
  orderIn((await run('cancelOrder', { orderId, reason })).state, orderId);

export const rateOrder = (
  orderId: string,
  stars: number,
  comment: string,
  riderStars?: number,
) => run('rateOrder', { orderId, stars, comment, riderStars });

/* ---- payment ---- */

export const payOnDelivery = (orderId: string) =>
  run('choosePayment', { orderId, method: 'cod' });

/** Address of the bank gateway page where the customer pays. */
export const startPayment = async (orderId: string) =>
  (await run<{ url: string }>('startPayment', { orderId })).result.url;

/** Our server asks the gateway. Only its answer counts as paid. */
export const checkPayment = async (orderId: string) =>
  (await run<{ paid: boolean }>('checkPayment', { orderId })).result.paid;

/* ---- alerts ---- */

export const listNotifications = async () => (await refresh()).notifications;
export const markAllRead = () => run('markAlertRead').catch(() => {});

/* ---- chat with the partner, or with support when there is no booking ---- */

export const openChat = async (orderId?: string): Promise<string> =>
  (await run<{ id: string }>('openChat', { orderId })).result.id;

const messagesIn = (s: CustomerState, chatId: string): ChatMessage[] =>
  (s.conversations.find(c => c.id === chatId)?.messages ?? []).map((m, i) => ({
    ...m,
    id: `${chatId}-${i}`,
  }));

export async function getMessages(chatId: string): Promise<ChatMessage[]> {
  let s = await refresh();
  const unread = (c: Conversation) => c.id === chatId && c.unread > 0;
  if (s.conversations.some(unread))
    s = (await run('markConversationRead', { id: chatId })).state;
  return messagesIn(s, chatId);
}

export const sendMessage = async (chatId: string, text: string) =>
  messagesIn((await run('sendMessage', { id: chatId, text })).state, chatId);

/* ---- complaints ---- */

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

export async function createComplaint(input: {
  orderId: string;
  reason: string;
  details: string;
  photoUri?: string;
}): Promise<{ id: string }> {
  const { photoUri, ...rest } = input;
  const photoId = photoUri ? await uploadPhoto(photoUri) : undefined;
  return (await run<{ id: string }>('raiseComplaint', { ...rest, photoId }))
    .result;
}

export const listComplaints = async () => (await refresh()).complaints;

export async function getComplaint(id: string) {
  const c = (await refresh()).complaints.find(x => x.id === id);
  if (!c) throw new ApiError('Complaint not found');
  return c;
}
