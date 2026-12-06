import { Types } from 'mongoose';
import { ProviderTxn } from '../models/ProviderTxn';
import { User } from '../models/User';
import { UserWalletKind, UserWalletTxn } from '../models/UserWalletTxn';
import { IWalletDeposit, WalletDeposit } from '../models/WalletDeposit';
import { ApiError } from '../utils/ApiError';
import { capturedPaymentFor, createRazorpayOrder, razorpayEnabled, razorpayKeys, verifyRazorpaySignature } from './razorpay.service';

/**
 * The autozo wallet (like Paytm / Amazon Pay): customers and service providers
 * deposit money online and keep it; customers pay orders and bookings from it,
 * providers pay commission dues and plans from it.
 *
 * Customer balance: `User.walletBalance`, moved only with atomic `$inc` (a debit
 * only succeeds while the balance covers it), with one `UserWalletTxn` line per move.
 * Provider balance: the existing provider ledger (`ProviderTxn`), with `deposit` lines.
 */
export const WALLET_MIN_DEPOSIT = 10;
export const WALLET_MAX_DEPOSIT = 50_000;
/** A customer wallet can hold at most this much (keeps it a small prepaid balance). */
export const WALLET_MAX_BALANCE = 100_000;

const round2 = (n: number) => Math.round(n * 100) / 100;

export type WalletRole = 'customer' | 'provider';
export const walletRole = (role?: string): WalletRole => {
  if (role === 'customer' || role === 'provider') return role;
  throw new ApiError(403, 'The wallet is for customers and service providers.');
};

type Meta = { order?: Types.ObjectId | string; orderNumber?: string; booking?: Types.ObjectId | string; bookingNumber?: string; reference?: string; note?: string };

/** Adds money to a customer's wallet and writes the passbook line. */
export async function creditCustomer(userId: Types.ObjectId | string, amount: number, kind: Exclude<UserWalletKind, 'payment'>, meta: Meta = {}) {
  const amt = round2(amount);
  if (!(amt > 0)) throw new ApiError(400, 'Amount must be more than ₹0.');
  // A reference (payment id, order) is applied once: a repeat is a no-op.
  if (meta.reference && (await UserWalletTxn.exists({ kind, reference: meta.reference }))) return null;
  const user = await User.findOneAndUpdate({ _id: userId }, { $inc: { walletBalance: amt } }, { new: true }).select('walletBalance').lean();
  if (!user) throw new ApiError(404, 'Account not found');
  try {
    return await UserWalletTxn.create({ user: userId, kind, amount: amt, direction: 'credit', balanceAfter: round2(user.walletBalance ?? 0), ...meta });
  } catch (e) {
    // Lost a race with an identical credit: undo ours.
    if ((e as { code?: number }).code === 11000) {
      await User.updateOne({ _id: userId }, { $inc: { walletBalance: -amt } });
      return null;
    }
    throw e;
  }
}

/** Takes money from a customer's wallet, only if the balance covers it. */
export async function debitCustomer(userId: Types.ObjectId | string, amount: number, meta: Meta = {}) {
  const amt = round2(amount);
  if (!(amt > 0)) throw new ApiError(400, 'Amount must be more than ₹0.');
  const user = await User.findOneAndUpdate(
    { _id: userId, walletBalance: { $gte: amt } },
    { $inc: { walletBalance: -amt } },
    { new: true },
  ).select('walletBalance').lean();
  if (!user) {
    const me = await User.findById(userId).select('walletBalance').lean();
    throw new ApiError(400, `Your wallet has ₹${round2(me?.walletBalance ?? 0)}. Add ₹${Math.ceil(amt - (me?.walletBalance ?? 0))} more or choose another way to pay.`, { code: 'wallet_low' });
  }
  return UserWalletTxn.create({ user: userId, kind: 'payment', amount: amt, direction: 'debit', balanceAfter: round2(user.walletBalance ?? 0), ...meta });
}

/** Money paid from the wallet for an order or booking goes back to the wallet (once per reference). */
export async function refundToWallet(userId: Types.ObjectId | string, amount: number, meta: Meta & { reference: string }) {
  return creditCustomer(userId, amount, 'refund', { note: 'Refund to wallet', ...meta });
}

export async function customerWallet(userId: string) {
  const [me, txns, online] = await Promise.all([
    User.findById(userId).select('walletBalance').lean(),
    UserWalletTxn.find({ user: userId }).sort({ createdAt: -1 }).limit(40).lean(),
    razorpayEnabled(),
  ]);
  return { balance: round2(me?.walletBalance ?? 0), txns, canDeposit: online, minDeposit: WALLET_MIN_DEPOSIT, maxDeposit: WALLET_MAX_DEPOSIT };
}

/* ---------- deposits (Razorpay) ---------- */

export async function startDeposit(userId: string, role: WalletRole, amount: number) {
  if (!(await razorpayEnabled())) throw new ApiError(503, 'Online payment is not switched on, so money cannot be added right now. Please contact autozo.');
  const amt = round2(amount);
  if (!(amt >= WALLET_MIN_DEPOSIT)) throw new ApiError(400, `Add at least ₹${WALLET_MIN_DEPOSIT}.`);
  if (amt > WALLET_MAX_DEPOSIT) throw new ApiError(400, `You can add at most ₹${WALLET_MAX_DEPOSIT.toLocaleString('en-IN')} at a time.`);
  if (role === 'customer') {
    const me = await User.findById(userId).select('walletBalance').lean();
    if ((me?.walletBalance ?? 0) + amt > WALLET_MAX_BALANCE) throw new ApiError(400, `A wallet can hold at most ₹${WALLET_MAX_BALANCE.toLocaleString('en-IN')}.`);
  }
  const order = await createRazorpayOrder(amt, `wallet-${Date.now()}`, { user: userId, kind: 'wallet_deposit' });
  await WalletDeposit.create({ user: userId, role, amount: amt, razorpayOrderId: order.id });
  return { razorpayOrderId: order.id, amount: order.amount, currency: order.currency, keyId: (await razorpayKeys())!.keyId, rupees: amt };
}

/** Puts a paid deposit into the wallet. Safe to run again. */
async function credit(dep: IWalletDeposit & { _id: Types.ObjectId }): Promise<void> {
  if (dep.creditedAt) return;
  // Only one caller applies the money. A lock older than two minutes belongs to a crashed attempt and is retaken.
  const lock = await WalletDeposit.findOneAndUpdate(
    { _id: dep._id, creditedAt: { $exists: false }, $or: [{ creditingAt: { $exists: false } }, { creditingAt: { $lt: new Date(Date.now() - 120_000) } }] },
    { $set: { creditingAt: new Date() } },
  ).lean();
  if (!lock) return;
  const ref = dep.paymentId ?? dep.razorpayOrderId;
  if (dep.role === 'customer') {
    await creditCustomer(dep.user, dep.amount, 'deposit', { reference: ref, note: 'Money added (online)' });
  } else if (!(await ProviderTxn.exists({ provider: dep.user, kind: 'deposit', reference: ref }))) {
    await ProviderTxn.create({ provider: dep.user, kind: 'deposit', amount: dep.amount, method: 'online', reference: ref, status: 'completed', note: 'Money added to wallet (online)' });
  }
  await WalletDeposit.updateOne({ _id: dep._id }, { $set: { creditedAt: new Date() } });
}

async function claimAndCredit(filter: Record<string, unknown>, paymentId: string): Promise<boolean> {
  const claimed = await WalletDeposit.findOneAndUpdate({ ...filter, status: 'created' }, { $set: { status: 'paid', paymentId } }, { new: true }).lean();
  if (!claimed) return false;
  await credit(claimed as IWalletDeposit & { _id: Types.ObjectId });
  return true;
}

/** The pay page says the deposit went through: verify the signature, then credit (once). */
export async function confirmDeposit(userId: string, ids: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  if (!(await verifyRazorpaySignature(ids.razorpay_order_id, ids.razorpay_payment_id, ids.razorpay_signature))) {
    throw new ApiError(400, 'We could not verify this payment. If money was deducted, contact autozo with the payment id.');
  }
  const filter = { razorpayOrderId: ids.razorpay_order_id, user: userId };
  if (await claimAndCredit(filter, ids.razorpay_payment_id)) return;
  const existing = await WalletDeposit.findOne(filter).lean();
  if (!existing) throw new ApiError(404, 'Payment not found.');
  if (existing.status === 'paid') await credit(existing as IWalletDeposit & { _id: Types.ObjectId });
}

/** Credits deposits whose confirmation never arrived (the app closed, the network dropped). */
export async function syncDeposits(userId: string): Promise<number> {
  let credited = 0;
  const open = await WalletDeposit.find({ user: userId, status: 'created', createdAt: { $gt: new Date(Date.now() - 3 * 86400_000) } }).sort({ createdAt: -1 }).limit(10).lean();
  for (const d of open) {
    const paymentId = await capturedPaymentFor(d.razorpayOrderId).catch(() => null);
    if (paymentId && (await claimAndCredit({ _id: d._id }, paymentId))) credited++;
  }
  for (const d of await WalletDeposit.find({ user: userId, status: 'paid', creditedAt: { $exists: false } }).limit(10).lean()) {
    await credit(d as IWalletDeposit & { _id: Types.ObjectId });
    credited++;
  }
  return credited;
}
