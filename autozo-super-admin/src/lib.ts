import type { OrderStatus } from './types';

export const inr = (n: number) =>
  '₹' + Math.round(n).toLocaleString('en-IN');

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Received: 'Received',
  Accepted: 'Accepted',
  PaymentPending: 'Payment pending',
  Paid: 'Paid',
  Processing: 'Processing',
  OutForDelivery: 'Out for delivery',
  Completed: 'Completed',
  Closed: 'Closed',
  Cancelled: 'Cancelled',
};

export type Tone = 'green' | 'amber' | 'red' | 'violet' | 'blue' | 'grey';

export const toneFor = (s: string): Tone => {
  switch (s) {
    case 'Active': case 'Verified': case 'Success': case 'Settled': case 'Completed': case 'Closed':
    case 'Resolved': case 'Live': case 'Online': case 'Booked': case 'in_stock':
      return 'green';
    case 'Pending': case 'PaymentPending': case 'InReview': case 'Setup': case 'Sent': case 'limited': case 'OnDelivery':
      return 'amber';
    case 'Blocked': case 'Rejected': case 'Failed': case 'Cancelled': case 'Open': case 'out_of_stock':
      return 'red';
    case 'Quoted': case 'Accepted': case 'Received': case 'Processing': case 'Paid':
      return 'violet';
    case 'OutForDelivery': case 'Refunded':
      return 'blue';
    default:
      return 'grey';
  }
};
