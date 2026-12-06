import { Schema, Types, model } from 'mongoose';

/**
 * Money a customer or a service provider adds to their autozo wallet, online.
 * The Razorpay order is created first; once the payment is verified (or found
 * captured by the sync) it is credited exactly once.
 */
export interface IWalletDeposit {
  user: Types.ObjectId;
  role: 'customer' | 'provider';
  /** Rupees. */
  amount: number;
  razorpayOrderId: string;
  status: 'created' | 'paid' | 'failed';
  paymentId?: string;
  /** Set once the money is in the wallet. */
  creditedAt?: Date;
  /** Short lock while crediting, so two confirmations cannot both credit. */
  creditingAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IWalletDeposit>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['customer', 'provider'], required: true },
    amount: { type: Number, required: true, min: 1 },
    razorpayOrderId: { type: String, required: true, unique: true },
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created', index: true },
    paymentId: String,
    creditedAt: Date,
    creditingAt: Date,
  },
  { timestamps: true },
);
schema.index({ user: 1, createdAt: -1 });

export const WalletDeposit = model<IWalletDeposit>('WalletDeposit', schema);
