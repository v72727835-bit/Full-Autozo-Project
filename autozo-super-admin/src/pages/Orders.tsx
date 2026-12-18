import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, Field, KV, PageHeader, Search, Tabs, Timeline } from '../components/ui';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { assignRider, setOrderStatus } from '../services/admin.service';
import { dateTime, inr, STATUS_LABEL } from '../lib';
import { CategoryId, ORDER_FLOW, OrderStatus } from '../types';

type Tab = 'all' | 'live' | 'Completed' | 'Closed' | 'Cancelled';

export function OrdersPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const isLive = (s: OrderStatus) => !['Completed', 'Closed', 'Cancelled'].includes(s);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.orders.filter(
      (o) =>
        (tab === 'all' || (tab === 'live' ? isLive(o.status) : o.status === tab)) &&
        (cat === 'all' || o.categoryId === cat) &&
        (!s || [o.id, o.customerName, o.partnerName, o.vehicle.plateNumber ?? '', ...o.items.map((i) => `${i.name} ${i.partNumber ?? ''}`)].join(' ').toLowerCase().includes(s)),
    );
  }, [db.orders, q, tab, cat]);

  const o = db.orders.find((x) => x.id === openId);
  const rider = o?.riderId ? db.riders.find((r) => r.id === o.riderId) : undefined;
  const nextStatus = o && o.status !== 'Cancelled' && o.status !== 'Closed' ? ORDER_FLOW[ORDER_FLOW.indexOf(o.status as (typeof ORDER_FLOW)[number]) + 1] : undefined;
  const needsRider = o && ['spare_parts', 'tyres', 'battery'].includes(o.categoryId);

  return (
    <>
      <PageHeader title="Orders & Bookings" sub="One status flow for every category: Received → Accepted → Payment → Processing → Out for delivery → Completed → Closed" />
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.orders.length },
            { value: 'live', label: 'Live', count: db.orders.filter((x) => isLive(x.status)).length },
            { value: 'Completed', label: 'Completed' },
            { value: 'Closed', label: 'Closed' },
            { value: 'Cancelled', label: 'Cancelled' },
          ]} />
          <div className="row gap">
            <select className="input" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Search value={q} onChange={setQ} placeholder="Search order, customer, partner, part no." />
          </div>
        </div>
        <DataTable
          rows={list}
          rowKey={(x) => x.id}
          onRowClick={(x) => { setOpenId(x.id); setNote(''); }}
          csvName="orders"
          columns={[
            { key: 'id', label: 'Order', value: (x) => x.createdAt, render: (x) => <><strong>{x.id}</strong><div className="small muted">{categoryName(x.categoryId)} · {dateTime(x.createdAt)}</div></> },
            { key: 'cust', label: 'Customer', value: (x) => x.customerName, render: (x) => x.customerName },
            { key: 'partner', label: 'Partner', value: (x) => x.partnerName, render: (x) => <>{x.partnerName}{x.whiteLabelId && <span className="tag">White label</span>}</> },
            { key: 'veh', label: 'Vehicle', value: (x) => `${x.vehicle.brand} ${x.vehicle.model} ${x.vehicle.plateNumber ?? ''}`, render: (x) => <span className="small">{x.vehicle.brand} {x.vehicle.model}<div className="muted">{x.vehicle.plateNumber}</div></span> },
            { key: 'total', label: 'Total', num: true, value: (x) => x.total, render: (x) => inr(x.total) },
            { key: 'pay', label: 'Payment', value: (x) => x.paymentMethod, render: (x) => <span className="small upper">{x.paymentMethod}</span> },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>

      <Drawer open={!!o} title={o ? `Order ${o.id}` : ''} onClose={() => setOpenId(null)} footer={o && o.status !== 'Cancelled' && o.status !== 'Closed' && (
        <div className="stack">
          <Field label="Note for the timeline (optional)">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Partner confirmed by phone" />
          </Field>
          <div className="row gap wrap">
            {nextStatus && <button className="btn primary" onClick={() => { setOrderStatus(o.id, nextStatus, note); setNote(''); }}>Move to “{STATUS_LABEL[nextStatus]}”</button>}
            <button className="btn danger" onClick={() => { setOrderStatus(o.id, 'Cancelled', note || 'Cancelled by admin'); setNote(''); }}>Cancel order</button>
          </div>
        </div>
      )}>
        {o && (
          <>
            <div className="flow">
              {ORDER_FLOW.map((s, i) => {
                const reached = o.status !== 'Cancelled' && ORDER_FLOW.indexOf(o.status as (typeof ORDER_FLOW)[number]) >= i;
                return <span key={s} className={reached ? 'flow-step done' : 'flow-step'}>{STATUS_LABEL[s]}</span>;
              })}
              {o.status === 'Cancelled' && <span className="flow-step cancelled">Cancelled</span>}
            </div>
            <KV items={[
              ['Customer', o.customerName],
              ['Partner', o.partnerName],
              ['Category', categoryName(o.categoryId)],
              ['Vehicle', `${o.vehicle.brand} ${o.vehicle.model} ${o.vehicle.variant} · ${o.vehicle.plateNumber}`],
              ['Address', o.address],
              ['Payment', o.paymentMethod.toUpperCase()],
              ['Delivery OTP', <code>{o.deliveryOtp}</code>],
              ['Inquiry', o.inquiryId],
            ]} />
            <h4>Items</h4>
            <table className="table compact">
              <tbody>
                {o.items.map((i, k) => (
                  <tr key={k}><td>{i.name}{i.partNumber && <div className="small muted">Part no. {i.partNumber}</div>}</td><td className="num">×{i.qty}</td><td className="num">{inr(i.price * i.qty)}</td></tr>
                ))}
                <tr><td className="muted">Delivery</td><td /><td className="num">{inr(o.deliveryFee)}</td></tr>
                <tr><td className="muted">GST 18%</td><td /><td className="num">{inr(o.gst)}</td></tr>
                <tr className="total"><td>Total</td><td /><td className="num">{inr(o.total)}</td></tr>
              </tbody>
            </table>
            {needsRider && (
              <>
                <h4>Rider</h4>
                <Field label={rider ? `Assigned: ${rider.name} (${rider.phone})` : 'No rider assigned yet'}>
                  <select className="input" value={o.riderId ?? ''} onChange={(e) => e.target.value && assignRider(o.id, e.target.value)}>
                    <option value="">Choose rider…</option>
                    {db.riders.filter((r) => r.verification === 'Verified').map((r) => (
                      <option key={r.id} value={r.id}>{r.name} · {r.status} · {r.city}</option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <h4>Status history</h4>
            <Timeline events={[...o.timeline].reverse()} />
          </>
        )}
      </Drawer>
    </>
  );
}
