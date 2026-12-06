import { api } from '../lib/client';

export interface WalletTxn {
  _id: string;
  kind: 'deposit' | 'payment' | 'refund' | 'adjustment';
  amount: number;
  direction: 'credit' | 'debit';
  balanceAfter: number;
  orderNumber?: string;
  bookingNumber?: string;
  reference?: string;
  note?: string;
  createdAt: string;
}
export interface Wallet {
  balance: number;
  txns: WalletTxn[];
  canDeposit: boolean;
  minDeposit: number;
  maxDeposit: number;
}

export const fetchWallet = async (): Promise<Wallet> => (await api.get('/wallet')).data.data;

/** Starts adding money: the prepared Razorpay order (amount in paise). */
export const startDeposit = async (amount: number): Promise<{ razorpayOrderId: string; keyId: string; amount: number; rupees: number }> =>
  (await api.post('/wallet/deposit', { amount })).data.data;

export const confirmDeposit = async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<void> => {
  await api.post('/wallet/deposit/confirm', r);
};

/** Credits a deposit whose confirmation never arrived (window closed, network dropped). */
export const syncDeposits = async (): Promise<number> => (await api.post('/wallet/deposit/sync')).data.data.credited;
