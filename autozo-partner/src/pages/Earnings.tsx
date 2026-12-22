import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb } from '../services/db';
import { setBankAutoUpdate, updateBank } from '../services/partner.service';
import { date, inr } from '../lib';
import type { Settlement } from '../types';
import { Badge, Card, Drawer, Empty, Field, KV, PageHeader, Stat, Toggle } from '../components/ui';

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function EarningsPage() {
  const db = useDb();
  const p = db.partner!;
  const [open, setOpen] = useState<Settlement | null>(null);
  const [editBank, setEditBank] = useState(false);
  const pending = db.settlements.filter((s) => s.status === 'Pending');
  const settled = db.settlements.filter((s) => s.status === 'Settled');
  const sum = (l: Settlement[]) => l.reduce((s, x) => s + x.amount, 0);
  const codOrders = db.orders.filter((o) => o.paymentMethod === 'cod' && ['Completed', 'Closed'].includes(o.status));

  return (
    <>
      <PageHeader title="Earnings & payouts" sub="Completed orders are paid to your bank in the next settlement." />
      <div className="stats">
        <Stat label="Pending payout" value={inr(sum(pending))} hint={pending[0] ? `due ${date(pending[0].dueOn)}` : 'nothing pending'} tone="amber" />
        <Stat label="Paid to bank" value={inr(sum(settled))} hint={`${settled.length} payouts`} tone="mint" />
        <Stat label="Orders completed" value={db.orders.filter((o) => ['Completed', 'Closed'].includes(o.status)).length} tone="violet" />
        <Stat label="Cash collected (COD)" value={inr(codOrders.reduce((s, o) => s + o.total, 0))} hint={`${codOrders.length} orders`} tone="blue" />
      </div>

      <Card title="Bank account" actions={<button className="btn ghost small" onClick={() => setEditBank(true)}>Change</button>}>
        <KV items={[
          ['Account holder', p.bank.holder],
          ['Bank', `${p.bank.bank} ••${p.bank.accountLast4}`],
          ['IFSC', p.bank.ifsc],
          ['Bank auto update', <Toggle key="t" checked={p.bank.autoUpdate} onChange={setBankAutoUpdate} label={p.bank.autoUpdate ? 'On: payouts go here automatically' : 'Off: Autozo pays after you confirm'} />],
        ]} />
      </Card>

      <Card title="Payouts">
        {!db.settlements.length && <Empty text="No payouts yet. They start after your first completed order." />}
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Payout</th><th>Orders</th><th>Date</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {db.settlements.map((s) => (
                <tr key={s.id} className="clickable" onClick={() => setOpen(s)}>
                  <td><strong>{s.id}</strong>{s.reference && <div className="small muted">{s.reference}</div>}</td>
                  <td>{s.orderIds.length}</td>
                  <td className="small">{s.status === 'Settled' ? `Paid ${date(s.settledAt!)}` : `Due ${date(s.dueOn)}`}</td>
                  <td><Badge value={s.status} /></td>
                  <td className="num"><strong>{inr(s.amount)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">Amount is the order value with GST. Pay-on-delivery orders are not in payouts because you collected that cash. Autozo charges, if any, will show here once they are set.</p>
      </Card>

      {open && (
        <Drawer open title={`Payout ${open.id}`} onClose={() => setOpen(null)}>
          <KV items={[
            ['Status', <Badge key="s" value={open.status} />],
            ['Amount', <strong key="a">{inr(open.amount)}</strong>],
            ['To', `${p.bank.bank} ••${p.bank.accountLast4}`],
            [open.status === 'Settled' ? 'Paid on' : 'Due on', date(open.settledAt ?? open.dueOn)],
            ...(open.reference ? [['Bank reference (UTR)', open.reference] as [string, string]] : []),
          ]} />
          <h4>Orders in this payout</h4>
          {open.orderIds.map((id) => {
            const o = db.orders.find((x) => x.id === id);
            return o ? (
              <Link key={id} className="mini-card row between" to={`/orders?open=${id}`} onClick={() => setOpen(null)}>
                <span><strong>{id}</strong><div className="small muted">{o.items[0].name} · {o.customerName}</div></span>
                <span>{inr(o.subtotal + o.gst)}</span>
              </Link>
            ) : null;
          })}
        </Drawer>
      )}
      {editBank && <BankDrawer onClose={() => setEditBank(false)} />}
    </>
  );
}

function BankDrawer({ onClose }: { onClose: () => void }) {
  const p = useDb().partner!;
  const [f, setF] = useState({ holder: p.bank.holder, bank: p.bank.bank, account: '', ifsc: p.bank.ifsc, autoUpdate: p.bank.autoUpdate });
  const [tried, setTried] = useState(false);
  const errs: string[] = [];
  if (f.holder.trim().length < 3) errs.push('Enter the account holder name');
  if (!/^\d{9,18}$/.test(f.account)) errs.push('Account number has 9 to 18 digits');
  if (!IFSC.test(f.ifsc)) errs.push('IFSC looks like SBIN0001234');
  return (
    <Drawer open title="Change bank account" onClose={onClose} footer={<div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><div className="grow" /><button className="btn primary" onClick={() => { setTried(true); if (!errs.length) { updateBank(f); onClose(); } }}>Save</button></div>}>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <Field label="Account holder" className="full"><input className="input" value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} /></Field>
        <Field label="Bank"><input className="input" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} /></Field>
        <Field label="IFSC"><input className="input" maxLength={11} value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} /></Field>
        <Field label="Account number" className="full"><input className="input" inputMode="numeric" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value.replace(/\D/g, '') })} /></Field>
        <div className="full"><Toggle checked={f.autoUpdate} onChange={(v) => setF({ ...f, autoUpdate: v })} label="Bank auto update: send payouts here automatically" /></div>
      </div>
      {tried && errs.length > 0 && <ul className="req-list" style={{ marginTop: 10 }}>{errs.map((e) => <li key={e}>{e}</li>)}</ul>}
      <p className="small muted">Autozo checks a new account before the next payout.</p>
    </Drawer>
  );
}
