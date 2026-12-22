import { useMemo, useState } from 'react';
import { Badge, Card, PageHeader, Search, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { useDb } from '../services/admin';
import { dateTime, inr, PAY } from '../lib';
import type { PaymentStatus } from '../types';

export function PaymentsPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | PaymentStatus>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.payments.filter((p) =>
      (tab === 'all' || p.status === tab) &&
      (!from || p.at.slice(0, 10) >= from) &&
      (!to || p.at.slice(0, 10) <= to) &&
      (!s || [p.id, p.orderId, p.customerName, p.gateway, p.method].join(' ').toLowerCase().includes(s)));
  }, [db.payments, q, tab, from, to]);
  const sum = (st: PaymentStatus) => db.payments.filter((p) => p.status === st).reduce((s, p) => s + p.amount, 0);
  const byGateway = Object.entries(
    db.payments.filter((p) => p.status === 'Success').reduce<Record<string, number>>((m, p) => ({ ...m, [p.gateway]: (m[p.gateway] ?? 0) + p.amount }), {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHeader title="Payments" sub="Online money that came to your gateway. A store with its own gateway gets its money directly, so it is not counted here." />
      <div className="stats">
        <Stat label="Received" value={inr(sum('Success'))} tone="green" />
        <Stat label="Pending" value={inr(sum('Pending'))} tone="amber" />
        <Stat label="Failed" value={inr(sum('Failed'))} tone="red" />
        <Stat label="Refunded" value={inr(sum('Refunded'))} tone="blue" />
      </div>
      <Card title="Received by gateway">
        <div className="gateway-row">
          {!byGateway.length && <span className="muted">No payment yet.</span>}
          {byGateway.map(([g, amt]) => <div key={g} className="mini-card"><span className="small muted">{g}</span><strong>{inr(amt)}</strong></div>)}
        </div>
      </Card>
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.payments.length },
            { value: 'Success', label: 'Success' },
            { value: 'Pending', label: 'Pending' },
            { value: 'Failed', label: 'Failed' },
            { value: 'Refunded', label: 'Refunded' },
          ]} />
          <div className="row gap">
            <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From date" />
            <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To date" />
            <Search value={q} onChange={setQ} placeholder="Search payment, order, customer" />
          </div>
        </div>
        <DataTable
          rows={list}
          rowKey={(p) => p.id}
          csvName="payments"
          columns={[
            { key: 'id', label: 'Payment', value: (p) => p.at, render: (p) => <><strong>{p.id}</strong><div className="small muted">{dateTime(p.at)}</div></> },
            { key: 'order', label: 'Order', value: (p) => p.orderId, render: (p) => <>{p.orderId}{p.gatewayPaymentId && <div className="small muted">{p.gatewayPaymentId}</div>}</> },
            { key: 'cust', label: 'Customer', value: (p) => p.customerName, render: (p) => p.customerName },
            { key: 'method', label: 'Method', value: (p) => p.method, render: (p) => PAY[p.method] ?? p.method },
            { key: 'gw', label: 'Gateway', value: (p) => p.gateway, render: (p) => <span className="small">{p.gateway}</span> },
            { key: 'amt', label: 'Amount', num: true, value: (p) => p.amount, render: (p) => inr(p.amount) },
            { key: 'status', label: 'Status', value: (p) => p.status, render: (p) => <Badge value={p.status} /> },
          ]}
        />
      </Card>
    </>
  );
}
