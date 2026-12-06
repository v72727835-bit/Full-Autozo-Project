import React, { useCallback, useEffect, useState } from 'react';
import {
  AdminWalletsMeta, UserWalletTxnRow, WalletCustomerRow, WalletDepositRow,
  adjustCustomerWallet, fetchAdminWallets, fetchCustomerWallet,
} from '../api/admin';
import { getErrorMessage } from '../api/client';
import { Badge, Button, CenterSpinner, ErrorBanner, Field, Modal, Pagination, money, timeAgo } from '../components/ui';
import { isSuperAdmin } from '../lib/permissions';
import { useAuth } from '../context/AuthContext';

const KIND: Record<UserWalletTxnRow['kind'], string> = {
  deposit: 'Money added',
  payment: 'Paid for order / booking',
  refund: 'Refund',
  adjustment: 'Adjusted by autozo',
};

/** Customer wallet balances and the money customers and providers added online. */
export default function WalletsPage() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<WalletCustomerRow[]>([]);
  const [deposits, setDeposits] = useState<WalletDepositRow[]>([]);
  const [meta, setMeta] = useState<AdminWalletsMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchAdminWallets({ q: search || undefined, page })
      .then((d) => { setRows(d.customers); setDeposits(d.deposits); setMeta(d.meta); setError(''); })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [search, page]);
  useEffect(load, [load]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Wallets</h1>
          <div className="page-subtitle">Money customers keep in their autozo wallet, and deposits made by customers and service providers.</div>
        </div>
      </div>

      {meta ? (
        <div className="stat-row" style={{ marginBottom: 16 }}>
          <div className="card card-pad"><div className="stat-label">Held in customer wallets</div><div className="stat-value">{money(meta.heldTotal)}</div></div>
          <div className="card card-pad"><div className="stat-label">Customer deposits</div><div className="stat-value">{money(meta.customerDeposits.total)}</div><div className="cell-muted">{meta.customerDeposits.count} deposits</div></div>
          <div className="card card-pad"><div className="stat-label">Provider deposits</div><div className="stat-value">{money(meta.providerDeposits.total)}</div><div className="cell-muted">{meta.providerDeposits.count} deposits</div></div>
        </div>
      ) : null}

      <ErrorBanner message={error} />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-pad" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <h2 className="card-title" style={{ margin: 0, flex: 1 }}>Customer wallets</h2>
            <form onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q.trim()); }} style={{ display: 'flex', gap: 6 }}>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" style={{ width: 170 }} />
              <Button size="sm" type="submit">Search</Button>
            </form>
          </div>
          {loading ? <CenterSpinner /> : rows.length === 0 ? (
            <div className="empty-state">{search ? 'No customer found.' : 'No customer has money in their wallet yet.'}</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Customer</th><th>Balance</th><th /></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c._id}>
                      <td className="cell-name">{c.name}<div className="cell-muted">{c.phone || c.email}</div></td>
                      <td className="cell-name">{money(c.walletBalance ?? 0)}</td>
                      <td><Button size="sm" variant="secondary" onClick={() => setOpen(c._id)}>Passbook</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta ? <Pagination page={page} totalPages={meta.totalPages} onChange={setPage} /> : null}
        </div>

        <div className="card">
          <div className="card-pad"><h2 className="card-title" style={{ margin: 0 }}>Recent deposits</h2></div>
          {deposits.length === 0 ? <div className="empty-state">No deposits yet.</div> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Who</th><th>Amount</th><th>Payment id</th><th>When</th></tr></thead>
                <tbody>
                  {deposits.map((d) => (
                    <tr key={d._id}>
                      <td className="cell-name">
                        {d.user?.name ?? '—'} <Badge tone={d.role === 'provider' ? 'info' : 'muted'}>{d.role}</Badge>
                        <div className="cell-muted">{d.user?.phone}</div>
                      </td>
                      <td className="cell-name">{money(d.amount)}</td>
                      <td className="cell-muted" style={{ fontSize: 12 }}>{d.paymentId || d.razorpayOrderId}</td>
                      <td className="cell-muted">{timeAgo(d.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {open ? <CustomerWallet id={open} canAdjust={isSuperAdmin(user)} onClose={() => setOpen(null)} onChanged={load} /> : null}
    </>
  );
}

function CustomerWallet({ id, canAdjust, onClose, onChanged }: { id: string; canAdjust: boolean; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<{ user: WalletCustomerRow; txns: UserWalletTxnRow[] } | null>(null);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchCustomerWallet(id).then(setData).catch((e) => setError(getErrorMessage(e)));
  }, [id]);
  useEffect(load, [load]);

  const adjust = async () => {
    setBusy(true); setError('');
    try {
      await adjustCustomerWallet(id, Number(amount), note.trim() || undefined);
      setAmount(''); setNote('');
      load(); onChanged();
    } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <Modal title={data ? `${data.user.name}'s wallet` : 'Wallet'} onClose={onClose} wide>
      <ErrorBanner message={error} />
      {!data ? <CenterSpinner /> : (
        <>
          <div className="stat-label">Balance</div>
          <div className="stat-value" style={{ marginBottom: 14 }}>{money(data.user.walletBalance ?? 0)}</div>

          {canAdjust ? (
            <div className="card card-pad" style={{ marginBottom: 14 }}>
              <div className="field-row">
                <Field label="Amount (₹, use minus to take back)"><input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.-]/g, ''))} placeholder="e.g. 100 or -50" /></Field>
                <Field label="Reason"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shown in the customer's passbook" /></Field>
              </div>
              <Button size="sm" disabled={busy || !Number(amount)} onClick={adjust}>{busy ? 'Saving…' : Number(amount) < 0 ? 'Take money back' : 'Add money'}</Button>
            </div>
          ) : null}

          {data.txns.length === 0 ? <div className="empty-state">No wallet activity yet.</div> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Entry</th><th>Amount</th><th>Balance after</th><th>When</th></tr></thead>
                <tbody>
                  {data.txns.map((t) => (
                    <tr key={t._id}>
                      <td className="cell-name">
                        {KIND[t.kind] ?? t.kind}
                        <div className="cell-muted" style={{ fontSize: 12 }}>
                          {t.orderNumber ? `Order #${t.orderNumber}` : t.bookingNumber ? `Booking ${t.bookingNumber}` : t.note || ''}
                        </div>
                      </td>
                      <td className="cell-name" style={{ color: t.direction === 'credit' ? 'var(--ok, #1a7f43)' : 'var(--danger, #d33)' }}>
                        {t.direction === 'credit' ? '+' : '−'}{money(t.amount)}
                      </td>
                      <td className="cell-muted">{money(t.balanceAfter)}</td>
                      <td className="cell-muted">{timeAgo(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
