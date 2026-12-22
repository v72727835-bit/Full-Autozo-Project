import { useState } from 'react';
import { Link } from 'react-router-dom';
import { date, FLOW_STEPS, inr } from '../../lib';
import { branchName, canEdit, moneySummary, save, useOwner } from '../../services/owner';
import { Badge, Card, Empty, PageHeader, Stat, Tabs } from '../../components/ui';
import type { Order } from '../../types';

type Range = '7' | '30' | '90' | 'all';
const DUE: Record<string, string> = { commission: 'Platform fee', subscription: 'Plan', rider: 'änshpäth rider', registration: 'Registration' };

/** Everything here is counted from the store's own orders, payments and settlements. */
export function ReportsPage() {
  const db = useOwner();
  const { store, settlements, dues, plans, subscription } = db;
  const [range, setRange] = useState<Range>('30');
  const [view, setView] = useState<'sales' | 'payouts' | 'dues'>('sales');
  const from = range === 'all' ? '' : new Date(Date.now() - Number(range) * 86400_000).toISOString();
  const orders = db.orders.filter((o) => o.createdAt >= from);
  const m = moneySummary(orders);
  const sold = orders.filter((o) => !o.cancelled);
  const finished = sold.filter((o) => o.step >= FLOW_STEPS[o.flow].length - 1);
  const rated = finished.filter((o) => o.rating);
  const top = tally(sold.flatMap((o) => o.lines.filter((l) => !l.exchange).map((l) => [l.name, l.price * l.qty] as const)));
  const areas = tally(sold.map((o) => [o.area || 'Other', o.total] as const));
  const branches = store.branches.length ? tally(sold.map((o) => [branchName(store, o.branchId), o.total] as const)) : [];
  const owed = dues.filter((d) => d.status === 'Due').reduce((s, d) => s + d.amount, 0);
  const plan = plans.find((p) => p.id === subscription.planId);
  return (
    <>
      <PageHeader title="Reports & payouts" sub={`Real orders and payments of ${store.name}.`} actions={<><select className="input" aria-label="Period" value={range} onChange={(e) => setRange(e.target.value as Range)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></select><button className="btn ghost" disabled={!orders.length} onClick={() => download(store.slug, orders)}>Download for accounts</button></>} />
      <Tabs value={view} onChange={setView} options={[{ value: 'sales', label: 'Sales' }, { value: 'payouts', label: 'Payouts to you', count: settlements.filter((s) => s.status === 'Pending').length }, { value: 'dues', label: 'Plan and fees', count: dues.filter((d) => d.status === 'Due').length }]} />
      {view === 'sales' && (
        <>
          <div className="stats">
            <Stat label="Orders" value={m.count} /><Stat label="Paid online" value={inr(m.online)} /><Stat label="Cash collected" value={inr(m.cash)} /><Stat label="GST in these bills" value={inr(m.tax)} /><Stat label="Own rider cost" value={inr(m.riderCost)} />
            <Stat label="Customer rating" value={rated.length ? `${(rated.reduce((s, o) => s + o.rating!, 0) / rated.length).toFixed(1)} of 5` : 'None yet'} />
          </div>
          {!sold.length ? <Card><Empty text="No orders in this period." /></Card> : (
            <div className="grid-2">
              <Card title="What sells most"><Bars rows={top} /></Card>
              <Card title="Where customers are"><Bars rows={areas} /></Card>
              {branches.length > 0 && <Card title="By branch"><Bars rows={branches} /></Card>}
            </div>
          )}
        </>
      )}
      {view === 'payouts' && (
        <Card title="Money we collected for you">
          {!settlements.length ? <Empty text={store.gatewayMode === 'own' ? 'Your customers pay into your own gateway, so there is nothing for us to pay out. Cash collected by änshpäth riders will show here.' : 'Payouts show here after your first online order closes.'} /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Orders</th><th>Pay date</th><th className="num">Fee</th><th className="num">You get</th><th>Status</th></tr></thead><tbody>
              {settlements.map((s) => <tr key={s.id}><td>{s.orderIds.map((x) => `#${x}`).join(', ')}</td><td>{date(s.settledAt ?? s.dueOn)}</td><td className="num">{inr(s.commission)}</td><td className="num"><strong>{inr(s.amount)}</strong></td><td><Badge value={s.status} label={s.status === 'Settled' ? 'In your bank' : 'Waiting'} />{s.reference && <div className="small muted">Bank reference {s.reference}</div>}</td></tr>)}
            </tbody></table></div>
          )}
        </Card>
      )}
      {view === 'dues' && (
        <>
          <Card title="Your plan" actions={subscription.status !== 'None' && <Badge value={subscription.status} label={subscription.status === 'Due' ? 'Payment due' : 'Active'} />}>
            {plan && <p style={{ marginBottom: 14 }}><strong>{plan.name}</strong>{subscription.renewsAt ? `, renews on ${date(subscription.renewsAt)}` : ''}</p>}
            {!plans.length ? <Empty text="Plans are not published yet. The standard platform fee applies." /> : (
              <div className="choice-grid">{plans.map((p) => (
                <div key={p.id} className={`choice ${p.id === subscription.planId ? 'on' : ''}`}>
                  {p.name}<span className="price">{inr(p.price)}</span>
                  <small>For {p.months} month{p.months > 1 ? 's' : ''}, {p.commissionPercent}% on each order{p.registrationFee && !subscription.planId ? `, ${inr(p.registrationFee)} once to start` : ''}</small>
                  {canEdit(db, 'money') && p.id !== subscription.planId && <button className="btn ghost small" onClick={() => { if (window.confirm(`Choose ${p.name}? ${inr(p.price + (subscription.planId ? 0 : p.registrationFee))} is added to your dues.`)) void save('choosePlan', { planId: p.id }, `${p.name} is chosen.`); }}>Choose</button>}
                </div>
              ))}</div>
            )}
          </Card>
          <Card title={owed ? `You owe ${inr(owed)}` : 'You owe nothing'}>
            {!dues.length ? <Empty text="Fees show here when an order closes." /> : (
              <div className="table-wrap"><table className="table"><thead><tr><th>For</th><th>Date</th><th className="num">Amount</th><th>Status</th></tr></thead><tbody>
                {dues.map((d) => <tr key={d.id}><td><strong>{DUE[d.type]}</strong><div className="small muted">{d.orderId ? <Link className="link" to={`/owner/${store.slug}/orders?open=${d.orderId}`}>#{d.orderId}</Link> : d.note}</div></td><td>{date(d.at)}</td><td className="num">{inr(d.amount)}</td><td><Badge value={d.status} />{d.reference && <div className="small muted">{d.reference}</div>}</td></tr>)}
              </tbody></table></div>
            )}
            {owed > 0 && <p className="small muted" style={{ marginTop: 12 }}>Our team shares the payment details in <Link className="link" to={`/owner/${store.slug}/messages`}>messages</Link> and marks it paid with the bank reference.</p>}
          </Card>
        </>
      )}
    </>
  );
}

function tally(rows: (readonly [string, number])[]) {
  const by = new Map<string, number>(); for (const [k, v] of rows) by.set(k, (by.get(k) ?? 0) + v);
  return [...by].sort((a, b) => b[1] - a[1]).slice(0, 6);
}
function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return <div className="bars">{rows.map(([k, v]) => <div key={k} className="bar-row"><span className="ellipsis" title={k}>{k}</span><span className="bar"><span className="bar-fill" style={{ width: `${(v / max) * 100}%` }} /></span><span className="bar-n">{inr(v)}</span></div>)}</div>;
}

/** One line per order, with the tax split a GST accountant asks for. Opens in Excel. */
function download(slug: string, orders: Order[]) {
  const safe = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const rows = orders.map((o) => { const half = Math.round(o.tax / 2); return [o.id, date(o.createdAt), o.customer.name, o.customer.pincode, o.lines.filter((l) => !l.exchange).map((l) => `${l.name} x${l.qty}`).join('; '), o.subtotal - o.discount, o.taxPercent, half, o.tax - half, o.deliveryFee, o.total, o.payment, o.paid ? 'Yes' : 'No', o.cancelled ? 'Cancelled' : FLOW_STEPS[o.flow][o.step]]; });
  const head = ['Order', 'Date', 'Customer', 'Pincode', 'Items', 'Taxable value', 'GST %', 'CGST', 'SGST', 'Delivery', 'Total', 'Payment', 'Paid', 'Status'];
  const url = URL.createObjectURL(new Blob(['\ufeff', [head, ...rows].map((r) => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `${slug}-orders.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
