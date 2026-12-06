'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { confirmDeposit, fetchWallet, startDeposit, syncDeposits, Wallet, WalletTxn } from '../../api/wallet';
import { Crumbs } from '../../components/Crumbs';
import { Icon } from '../../components/Icon';
import { RequireAuth } from '../../components/RequireAuth';
import { Alert, Button, Field, Input, PageLoader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../lib/client';
import { payWithRazorpay } from '../../lib/razorpay';

const QUICK = [100, 200, 500, 1000, 2000];
const money = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`;
const LABEL: Record<WalletTxn['kind'], string> = {
  deposit: 'Money added',
  payment: 'Paid from wallet',
  refund: 'Refund',
  adjustment: 'Adjustment by autozo',
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * The autozo wallet, like Paytm or Amazon Pay: add money with Deposit, keep it,
 * and pay for orders and service bookings from it at checkout. Refunds of
 * wallet payments come back here at once.
 */
function WalletInner() {
  const { user } = useAuth();
  const { show } = useToast();
  const [w, setW] = useState<Wallet | null>(null);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setW(await fetchWallet());
      setError('');
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, []);

  useEffect(() => {
    // Pick up a deposit whose confirmation never arrived, then show the balance.
    void syncDeposits().catch(() => 0).then(load);
  }, [load]);

  const deposit = async () => {
    const amt = Number(amount);
    if (!w || !(amt >= w.minDeposit)) return;
    setBusy(true);
    setError('');
    try {
      const order = await startDeposit(amt);
      const paid = await payWithRazorpay({
        keyId: order.keyId,
        orderId: order.razorpayOrderId,
        amountPaise: order.amount,
        name: user?.name ?? '',
        phone: user?.phone,
        email: user?.email,
        description: 'Add money to your autozo wallet',
      });
      await confirmDeposit(paid);
      show(`${money(order.rupees)} added to your wallet`, 'success');
      setAmount('');
      await load();
    } catch (e) {
      const msg = getErrorMessage(e);
      setError(/cancelled/i.test(msg) ? 'Payment was cancelled. No money was added.' : msg);
      await syncDeposits().catch(() => 0);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!w) return <div className="page">{error ? <Alert tone="bad">{error}</Alert> : <PageLoader label="Opening your wallet…" />}</div>;

  return (
    <div className="page rise" style={{ maxWidth: 720 }}>
      <Crumbs trail={[{ label: 'Account', href: '/profile' }, { label: 'Wallet' }]} />

      <section className="card card-pad" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
        <span style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center', background: 'var(--brand-tint)', color: 'var(--brand)' }}>
          <Icon name="wallet" size={26} />
        </span>
        <div style={{ flex: 1 }}>
          <p className="body-sm">autozo wallet balance</p>
          <p className="h1 num" style={{ margin: 0 }}>{money(w.balance)}</p>
        </div>
      </section>

      <section className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h3" style={{ marginBottom: 6 }}>Deposit</h2>
        <p className="body-sm" style={{ marginBottom: 12 }}>
          Add money and keep it here. Pay for orders and service bookings from the wallet whenever you want.
        </p>
        {error ? <Alert tone="bad">{error}</Alert> : null}
        {!w.canDeposit ? (
          <Alert tone="brand">Adding money is switched off right now. You can still pay from your balance.</Alert>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`btn btn-sm ${amount === String(q) ? 'btn-primary' : 'btn-soft'}`}
                  onClick={() => setAmount(String(q))}
                >
                  + {money(q)}
                </button>
              ))}
            </div>
            <Field label="Amount to add" hint={`₹${w.minDeposit} to ₹${w.maxDeposit.toLocaleString('en-IN')}`}>
              <Input
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="e.g. 500"
              />
            </Field>
            <Button icon="plus" loading={busy} disabled={!(Number(amount) >= w.minDeposit)} onClick={deposit}>
              {Number(amount) ? `Deposit ${money(Number(amount))}` : 'Deposit'}
            </Button>
          </>
        )}
      </section>

      <section className="card card-pad">
        <h2 className="h3" style={{ marginBottom: 12 }}>Passbook</h2>
        {w.txns.length === 0 ? (
          <p className="body-sm">No entries yet. Money you add and spend shows here.</p>
        ) : (
          <div style={{ display: 'grid' }}>
            {w.txns.map((t) => (
              <div key={t._id} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 700, margin: 0 }}>{LABEL[t.kind]}</p>
                  <p className="body-sm clamp-1" style={{ margin: 0 }}>{t.note ?? ''} · {when(t.createdAt)}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p className="num" style={{ fontWeight: 800, margin: 0, color: t.direction === 'credit' ? 'var(--ok)' : 'inherit' }}>
                    {t.direction === 'credit' ? '+' : '−'}{money(t.amount)}
                  </p>
                  <p className="body-sm num" style={{ margin: 0 }}>Bal {money(t.balanceAfter)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function WalletPage() {
  return (
    <RequireAuth>
      <WalletInner />
    </RequireAuth>
  );
}
