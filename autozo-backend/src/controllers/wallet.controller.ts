import { Types } from 'mongoose';
import { ProviderTxn } from '../models/ProviderTxn';
import { SubscriptionPayment } from '../models/SubscriptionPayment';
import { SubscriptionPlan } from '../models/SubscriptionPlan';
import { User } from '../models/User';
import { UserWalletTxn } from '../models/UserWalletTxn';
import { WalletDeposit } from '../models/WalletDeposit';
import { providerWalletSummary } from '../services/providerPay.service';
import { addPlanDays, planStatus } from '../services/subscription.service';
import { confirmDeposit, creditCustomer, customerWallet, debitCustomer, startDeposit, syncDeposits, walletRole } from '../services/wallet.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex } from '../utils/helpers';
import { created, ok, pageMeta } from '../utils/response';

/* ============ Customer wallet ============ */

/** Balance, passbook and whether money can be added right now. */
export const myWallet = asyncHandler(async (req, res) => {
  ok(res, await customerWallet(req.user!.id));
});

/* ============ Deposits (customer and service provider) ============ */

/** Starts adding money: returns the Razorpay order for the payment window. */
export const deposit = asyncHandler(async (req, res) => {
  const { amount } = req.body as { amount: number };
  created(res, await startDeposit(req.user!.id, walletRole(req.user!.role), amount));
});

/** The payment window says it is paid: verify and put the money in the wallet (once). */
export const confirm = asyncHandler(async (req, res) => {
  walletRole(req.user!.role);
  await confirmDeposit(req.user!.id, req.body as { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string });
  ok(res, { message: 'Money added to your wallet.' });
});

/** Recovers a deposit whose confirmation never reached us. */
export const sync = asyncHandler(async (req, res) => {
  walletRole(req.user!.role);
  ok(res, { credited: await syncDeposits(req.user!.id) });
});

/* ============ Provider: spend wallet money on a plan ============ */

/** Holds a short lock on the provider while wallet money is spent, so a double tap cannot spend it twice. */
async function withWalletLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const now = new Date();
  const got = await User.findOneAndUpdate(
    { _id: userId, $or: [{ walletLockAt: { $exists: false } }, { walletLockAt: null }, { walletLockAt: { $lt: new Date(now.getTime() - 30_000) } }] },
    { $set: { walletLockAt: now } },
  ).select('_id').lean();
  if (!got) throw new ApiError(409, 'Another wallet payment is going on. Please wait a moment.');
  try {
    return await fn();
  } finally {
    await User.updateOne({ _id: userId }, { $set: { walletLockAt: null } });
  }
}

export const providerBuyPlan = asyncHandler(async (req, res) => {
  const userId = req.user!.id;
  const { planId } = req.body as { planId: string };
  const plan = await SubscriptionPlan.findOne({ _id: planId, audience: 'provider', active: true }).lean();
  if (!plan) throw new ApiError(404, 'This plan is not available any more. Pick another plan.');
  await withWalletLock(userId, async () => {
    const sum = await providerWalletSummary(userId);
    if (sum.balance < plan.price) throw new ApiError(400, `Your wallet has ₹${sum.balance}. Add ₹${Math.ceil(plan.price - sum.balance)} more to buy this plan.`, { code: 'wallet_low' });
    const txn = await ProviderTxn.create({ provider: userId, kind: 'purchase', amount: plan.price, method: 'wallet', status: 'completed', note: `Plan "${plan.name}" (${plan.days} days) bought from wallet` });
    const period = await addPlanDays(userId, plan.days);
    await SubscriptionPayment.create({
      user: userId, audience: 'provider', source: 'wallet', plan: plan._id, planName: plan.name, days: plan.days,
      amount: plan.price, status: 'paid', paymentId: `wallet:${String(txn._id)}`, note: 'Paid from wallet', ...period,
    });
  });
  ok(res, await planStatus(userId, 'provider'));
});

/* ============ Admin ============ */

/** Customer wallets with money in them, plus recent deposits from customers and providers. */
export const adminWallets = asyncHandler(async (req, res) => {
  const { page, limit } = req.query as unknown as { page: number; limit: number };
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const filter: Record<string, unknown> = { role: 'customer', walletBalance: { $gt: 0 } };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    delete filter.walletBalance;
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
  }
  const [rows, total, sum, deposits, depositTotals] = await Promise.all([
    User.find(filter).select('name phone email walletBalance').sort({ walletBalance: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
    User.aggregate<{ t: number }>([{ $match: { role: 'customer', walletBalance: { $gt: 0 } } }, { $group: { _id: null, t: { $sum: '$walletBalance' } } }]),
    WalletDeposit.find({ status: 'paid' }).sort({ createdAt: -1 }).limit(50).populate('user', 'name phone role providerId').lean(),
    WalletDeposit.aggregate<{ _id: string; t: number; n: number }>([{ $match: { status: 'paid' } }, { $group: { _id: '$role', t: { $sum: '$amount' }, n: { $sum: 1 } } }]),
  ]);
  const by = (role: string) => depositTotals.find((d) => d._id === role) ?? { t: 0, n: 0 };
  ok(res, { customers: rows, deposits }, {
    ...pageMeta(page, limit, total),
    heldTotal: Math.round((sum[0]?.t ?? 0) * 100) / 100,
    customerDeposits: { total: by('customer').t, count: by('customer').n },
    providerDeposits: { total: by('provider').t, count: by('provider').n },
  });
});

/** One customer's wallet passbook. */
export const adminCustomerWallet = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const [user, txns] = await Promise.all([
    User.findOne({ _id: id, role: 'customer' }).select('name phone email walletBalance').lean(),
    UserWalletTxn.find({ user: id }).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  if (!user) throw new ApiError(404, 'Customer not found');
  ok(res, { user, txns });
});

/** The super admin adds money to (positive) or takes money from (negative) a customer's wallet. */
export const adminAdjustWallet = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const { amount, note } = req.body as { amount: number; note?: string };
  if (!Types.ObjectId.isValid(id) || !(await User.exists({ _id: id, role: 'customer' }))) throw new ApiError(404, 'Customer not found');
  if (!amount) throw new ApiError(400, 'Enter an amount.');
  const line = amount > 0
    ? await creditCustomer(id, amount, 'adjustment', { note: note || 'Added by autozo' })
    : await debitCustomer(id, -amount, { note: note || 'Taken back by autozo' }).then(async (t) => {
      await UserWalletTxn.updateOne({ _id: t._id }, { $set: { kind: 'adjustment' } });
      return t;
    });
  const user = await User.findById(id).select('walletBalance').lean();
  ok(res, { line, balance: user?.walletBalance ?? 0 });
});
