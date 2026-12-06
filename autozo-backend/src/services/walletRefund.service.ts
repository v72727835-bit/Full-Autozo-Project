import { Types } from 'mongoose';
import { Order } from '../models/Order';
import { ServiceBooking } from '../models/ServiceBooking';
import { refundToWallet } from './wallet.service';

/**
 * A cancelled or rejected order that was paid from the wallet gets its money
 * back in the wallet at once (no gateway involved). Safe to call again: the
 * refund is keyed to the order, so it is never paid twice.
 */
export async function refundWalletOrder(order: { _id: Types.ObjectId; user: Types.ObjectId; orderNumber: string; total: number; paidVia?: string; paymentStatus: string }) {
  if (order.paidVia !== 'wallet' || !['paid', 'refund_pending'].includes(order.paymentStatus)) return false;
  await refundToWallet(order.user, order.total, { reference: `order:${String(order._id)}`, order: order._id, orderNumber: order.orderNumber, note: `Refund for order ${order.orderNumber}` });
  await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: 'refunded' } });
  (order as { paymentStatus: string }).paymentStatus = 'refunded';
  return true;
}

/** The same for a service booking paid from the wallet. */
export async function refundWalletBooking(booking: { _id: Types.ObjectId; customer: Types.ObjectId; bookingNumber: string; price: number; paidVia?: string; paymentStatus: string }) {
  if (booking.paidVia !== 'wallet' || !['paid', 'refund_pending'].includes(booking.paymentStatus)) return false;
  await refundToWallet(booking.customer, booking.price, { reference: `booking:${String(booking._id)}`, booking: booking._id, bookingNumber: booking.bookingNumber, note: `Refund for booking ${booking.bookingNumber}` });
  await ServiceBooking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'refunded' } });
  (booking as { paymentStatus: string }).paymentStatus = 'refunded';
  return true;
}
