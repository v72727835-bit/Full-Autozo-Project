import type { CategoryId, FlowStatus, Order, OrderStatus, ProofFile } from './types';

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const now = () => Date.now();

export function timeAgo(iso: string) {
  const mins = Math.round((now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function timeLeft(iso: string) {
  const mins = Math.round((new Date(iso).getTime() - now()) / 60000);
  if (mins <= 0) return 'expired';
  if (mins < 60) return `${mins} min left`;
  const h = Math.floor(mins / 60);
  return h < 24 ? `${h} h ${mins % 60} min left` : `${Math.floor(h / 24)} ${h < 48 ? 'day' : 'days'} left`;
}

export const duration = (mins?: number) => {
  if (!mins) return '—';
  if (mins < 60) return `${mins} min`;
  if (mins < 60 * 24) return `${Math.round((mins / 60) * 10) / 10} h`;
  return `${Math.round(mins / 60 / 24)} days`;
};

export type Tone = 'green' | 'amber' | 'red' | 'violet' | 'blue' | 'grey' | 'mint';

export const toneFor = (s: string): Tone => {
  switch (s) {
    case 'Active': case 'Verified': case 'Settled': case 'Completed': case 'Closed': case 'Resolved': case 'Won': case 'in_stock': case 'Online':
      return 'green';
    case 'Pending': case 'PaymentPending': case 'InReview': case 'Quoted': case 'limited': case 'Uploaded':
      return 'amber';
    case 'Rejected': case 'Cancelled': case 'Open': case 'out_of_stock': case 'Missing': case 'Lost': case 'Expired': case 'Declined':
      return 'red';
    case 'New':
      return 'mint';
    case 'Accepted': case 'Received': case 'Processing': case 'Paid':
      return 'violet';
    case 'OutForDelivery':
      return 'blue';
    default:
      return 'grey';
  }
};

export const LABEL: Record<string, string> = {
  PaymentPending: 'Payment pending',
  OutForDelivery: 'Out for delivery',
  InReview: 'In review',
  in_stock: 'In stock',
  limited: 'Limited',
  out_of_stock: 'Out of stock',
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  cod: 'Pay on delivery',
  online: 'Online',
};

export type Kind = 'product' | 'service' | 'towing' | 'document';

export const kindOf = (c: CategoryId, order?: Order): Kind => {
  if (c === 'towing') return 'towing';
  if (['rto', 'insurance', 'warranty', 'finance', 'dealer'].includes(c)) return 'document';
  if (c === 'spare_parts' || c === 'tyres' || c === 'accessories') return 'product';
  if (c === 'battery' && order) return order.items.some((i) => i.partNumber) ? 'product' : 'service';
  return 'service';
};

/** What each step means for this kind of job (category status engine). */
export const STEP_LABEL: Record<Kind, Record<FlowStatus, string>> = {
  product: { Received: 'Booked', Accepted: 'Accepted', PaymentPending: 'Payment pending', Paid: 'Paid', Processing: 'Packing', OutForDelivery: 'Out for delivery', Completed: 'Delivered', Closed: 'Closed' },
  service: { Received: 'Booked', Accepted: 'Accepted', PaymentPending: 'Payment pending', Paid: 'Paid', Processing: 'Work started', OutForDelivery: 'Ready / on the way', Completed: 'Work done', Closed: 'Closed' },
  towing: { Received: 'SOS booked', Accepted: 'Accepted', PaymentPending: 'Payment pending', Paid: 'Paid', Processing: 'Truck dispatched', OutForDelivery: 'Vehicle on tow', Completed: 'Dropped', Closed: 'Closed' },
  document: { Received: 'Booked', Accepted: 'Accepted', PaymentPending: 'Payment pending', Paid: 'Paid', Processing: 'Documents submitted', OutForDelivery: 'In progress', Completed: 'Done', Closed: 'Closed' },
};

export const statusLabel = (o: Order, s: OrderStatus = o.status) =>
  s === 'Cancelled' ? 'Cancelled' : s === 'Paid' && o.paymentMethod === 'cod' ? 'Confirmed' : STEP_LABEL[kindOf(o.categoryId, o)][s];

/** Button text for the partner's next step on an order. */
export const NEXT_ACTION: Record<Kind, Partial<Record<FlowStatus, string>>> = {
  product: { Received: 'Accept order', Paid: 'Start packing', Processing: 'Hand over for delivery', OutForDelivery: 'Mark delivered' },
  service: { Received: 'Accept booking', Paid: 'Start work', Processing: 'Work ready / on the way', OutForDelivery: 'Mark work done' },
  towing: { Received: 'Accept SOS', Paid: 'Dispatch truck', Processing: 'Vehicle loaded', OutForDelivery: 'Mark dropped' },
  document: { Received: 'Accept request', Paid: 'Documents submitted', Processing: 'Mark in progress', OutForDelivery: 'Mark done' },
};

/** Category extra steps (same rules the Super Admin shows on Categories & Status). */
export const PROOF_RULES: Partial<Record<CategoryId, { kind: ProofFile['kind']; label: string; accept: string }[]>> = {
  washing: [
    { kind: 'before', label: 'Before photo / video', accept: 'image/*,video/*' },
    { kind: 'after', label: 'After photo / video', accept: 'image/*,video/*' },
  ],
  garage: [
    { kind: 'jobcard', label: 'Job card', accept: 'image/*,application/pdf' },
    { kind: 'bill', label: 'Final bill', accept: 'image/*,application/pdf' },
  ],
  rto: [
    { kind: 'document', label: 'Signed forms / documents', accept: 'image/*,application/pdf' },
    { kind: 'receipt', label: 'RTO receipt', accept: 'image/*,application/pdf' },
  ],
  insurance: [{ kind: 'policy', label: 'Policy PDF', accept: 'application/pdf' }],
  warranty: [{ kind: 'certificate', label: 'Warranty certificate', accept: 'application/pdf' }],
};

export const EXTRA_STEP: Partial<Record<CategoryId, string>> = {
  washing: 'Upload before and after photo or video before you mark it done.',
  towing: 'No payment step before dispatch; customer sees live status from Accepted.',
  rto: 'Upload documents when you submit them, and the RTO receipt at the end.',
  insurance: 'Share the policy PDF to finish.',
  warranty: 'Share the warranty certificate to finish.',
  battery: 'Note the old battery pickup when you finish.',
  garage: 'Upload the job card and final bill to finish.',
  spare_parts: 'Check part number and stock when you accept; delivery OTP at hand-over.',
  tyres: 'Fitting slot is booked when work starts.',
};

/** Document jobs finish without a hand-over OTP; every other job needs it. */
export const needsOtp = (o: Order) => kindOf(o.categoryId, o) !== 'document';

/** "1 order", "2 orders". */
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
