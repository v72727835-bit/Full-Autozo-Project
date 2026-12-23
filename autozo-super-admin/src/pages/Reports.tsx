import { useState } from 'react';
import { Card, Empty, PageHeader, Stat } from '../components/ui';
import { canSee, categoryName, useDb } from '../services/admin';
import { inr, many } from '../lib';

type Range = '7' | '30' | '90' | 'all';
/** Counted from real orders. Nothing here is an estimate. */
export function ReportsPage() {
  const db = useDb();
  const [range, setRange] = useState<Range>('30');
  const from = range === 'all' ? '' : new Date(Date.now() - Number(range) * 86400_000).toISOString();
  const all = db.orders.filter((o) => o.createdAt >= from);
  const sold = all.filter((o) => o.status !== 'Cancelled');
  const asks = db.inquiries.filter((q) => q.createdAt >= from);
  const booked = asks.filter((q) => q.status === 'Booked').length;
  const rated = sold.filter((o) => o.rating);
  const sum = (f: (o: (typeof sold)[number]) => number) => sold.reduce((s, o) => s + f(o), 0);
  const unanswered = asks.filter((q) => !q.quotes.length && q.status !== 'Booked');
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '0%');
  return (
    <>
      <PageHeader title="Reports" sub="Sales, demand and earnings of the marketplace" actions={<select className="input" aria-label="Period" value={range} onChange={(e) => setRange(e.target.value as Range)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></select>} />
      <div className="stats">
        <Stat label="Orders" value={sold.length} hint={`${all.length - sold.length} cancelled`} /><Stat label="Sales" value={inr(sum((o) => o.total))} tone="green" /><Stat label="Our commission" value={inr(sum((o) => o.commission))} tone="green" /><Stat label="GST in bills" value={inr(sum((o) => o.gst))} />
        <Stat label="Requests" value={asks.length} hint={`${pct(booked, asks.length)} became an order`} tone="blue" /><Stat label="Average rating" value={rated.length ? (rated.reduce((s, o) => s + o.rating!, 0) / rated.length).toFixed(1) : 'None yet'} hint={many(rated.length, 'rating')} />
      </div>
      {!all.length && !asks.length ? <Card><Empty text="No orders or requests in this period." /></Card> : (
        <div className="grid-2">
          <Card title="Sales by category"><Bars money rows={tally(sold.map((o) => [categoryName(o.categoryId), o.total]))} /></Card>
          <Card title="Sales by partner"><Bars money rows={tally(sold.map((o) => [o.partnerName, o.total]))} /></Card>
          <Card title="Sales by area"><Bars money rows={tally(sold.map((o) => [`${o.area || 'Other'} ${o.pincode}`, o.total]))} /></Card>
          <Card title="Requests nobody could answer"><Bars rows={tally(unanswered.map((q) => [`${categoryName(q.categoryId)}, ${q.pincode}`, 1]))} /><p className="small muted">These are the places where more partners are needed.</p></Card>
          {canSee(db, 'stores') && <Card title="White label stores, all time"><Bars money rows={tally(db.whiteLabels.filter((w) => w.sales).map((w) => [w.name, w.sales]))} /></Card>}
        </div>
      )}
    </>
  );
}
function tally(rows: [string, number][]) { const by = new Map<string, number>(); for (const [k, v] of rows) by.set(k, (by.get(k) ?? 0) + v); return [...by].sort((a, b) => b[1] - a[1]).slice(0, 8); }
function Bars({ rows, money }: { rows: [string, number][]; money?: boolean }) {
  if (!rows.length) return <Empty text="Nothing yet." />;
  const max = Math.max(...rows.map((r) => r[1]));
  return <div className="bars">{rows.map(([k, v]) => <div key={k} className="bar-row"><span className="bar-label ellipsis" title={k}>{k}</span><span className="bar"><span className="bar-fill" style={{ width: `${(v / max) * 100}%` }} /></span><span className="bar-n">{money ? inr(v) : v}</span></div>)}</div>;
}
