import { Schema, Types, model } from 'mongoose';

/**
 * One line in a customer's wallet (like a Paytm / Amazon Pay balance).
 *
 * - `deposit`: money the customer added online (Razorpay).
 * - `payment`: an order or service booking paid from the wallet.
 * - `refund`: a wallet-paid order or booking was cancelled, so the money came back.
 * - `adjustment`: the super admin added (or took back) money by hand.
 *
 * The running balance lives on the user (`walletBalance`) and is only ever
 * changed with an atomic `$inc`, so two payments at the same moment can never
 * spend the same rupee twice.
 */
export type UserWalletKind = 'deposit' | 'payment' | 'refund' | 'adjustment';

export interface IUserWalletTxn {
  user: Types.ObjectId;
  kind: UserWalletKind;
  /** Always positive; `direction` says which way the money moved. */
  amount: number;
  direction: 'credit' | 'debit';
  /** The balance right after this line. */
  balanceAfter: number;
  order?: Types.ObjectId;
  orderNumber?: string;
  booking?: Types.ObjectId;
  bookingNumber?: string;
  /** Razorpay payment id for a deposit, or the order/booking it settled. Unique per kind, so nothing is applied twice. */
  reference?: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IUserWalletTxn>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['deposit', 'payment', 'refund', 'adjustment'], required: true },
    amount: { type: Number, required: true, min: 0 },
    direction: { type: String, enum: ['credit', 'debit'], required: true },
    balanceAfter: { type: Number, required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    orderNumber: { type: String, trim: true },
    booking: { type: Schema.Types.ObjectId, ref: 'ServiceBooking' },
    bookingNumber: { type: String, trim: true },
    reference: { type: String, trim: true },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

schema.index({ user: 1, createdAt: -1 });
schema.index({ kind: 1, createdAt: -1 });
// A deposit, a refund or a payment reference is applied once.
schema.index({ kind: 1, reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: 'string' }, kind: { $in: ['deposit', 'refund', 'payment'] } } });

export const UserWalletTxn = model<IUserWalletTxn>('UserWalletTxn', schema);
