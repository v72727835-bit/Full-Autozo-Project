import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { AskButton, Badge, Card, Drawer, Field, KV, PageHeader, Search, Tabs, Timeline } from '../components/ui';
import { useSearchParams } from 'react-router-dom';
import { canEdit, categoryName, save, useDb } from '../services/admin';
import { link } from '../services/live';
import { dateTime, inr, PAY, STATUS_LABEL, vehicleLine } from '../lib';
import { CategoryId, ORDER_FLOW, OrderStatus } from '../types';

type Tab = 'all' | 'live' | 'Completed' | 'Closed' | 'Cancelled';

export function OrdersPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const setOpenId = (id: string | null) => setParams(id ? { open: id } : {}, { replace: true });
  const may = canEdit(db, 'orders');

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
  const job = o?.job;
  const free = job?.status === 'Offered' ? db.riders.filter((r) => r.verification === 'Verified' && r.account === 'Active' && r.status !== 'OnDelivery').sort((x, y) => Number(job.nearby.includes(y.id)) - Number(job.nearby.includes(x.id))) : [];
  const ended = o && ['Cancelled', 'Completed', 'Closed'].includes(o.status);
  const refund = o && db.refunds.find((r) => r.orderId === o.id);

  return (
    <>
      <PageHeader title="Orders & bookings" sub="Every order, from the moment it is received until it is settled and closed" />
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
          onRowClick={(x) => { setOpenId(x.id); }}
          csvName="orders"
          columns={[
            { key: 'id', label: 'Order', value: (x) => x.createdAt, render: (x) => <><strong>{x.id}</strong><div className="small muted">{categoryName(x.categoryId)}, {dateTime(x.createdAt)}</div></> },
            { key: 'cust', label: 'Customer', value: (x) => x.customerName, render: (x) => x.customerName },
            { key: 'partner', label: 'Partner', value: (x) => x.partnerName, render: (x) => x.partnerName },
            { key: 'veh', label: 'Vehicle', value: (x) => `${x.vehicle.brand} ${x.vehicle.model} ${x.vehicle.plateNumber ?? ''}`, render: (x) => <span className="small">{x.vehicle.brand} {x.vehicle.model}<div className="muted">{x.vehicle.plateNumber}</div></span> },
            { key: 'total', label: 'Total', num: true, value: (x) => x.total, render: (x) => inr(x.total) },
            { key: 'pay', label: 'Payment', value: (x) => x.paymentMethod, render: (x) => <>{PAY[x.paymentMethod] ?? 'Not chosen'}<div className="small muted">{x.paid ? 'Paid' : 'Not paid'}</div></> },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <><Badge value={x.status} text={x.status === 'Paid' && x.paymentMethod === 'cod' ? 'Confirmed' : undefined} />{x.otpLocked && <div className="small muted">OTP locked</div>}</> },
          ]}
        />
      </Card>

      <Drawer open={!!o} title={o ? `Order ${o.id}` : ''} onClose={() => setOpenId(null)} footer={o && (
        <div className="row gap wrap">
          {may && o.otpLocked && <button className="btn primary" onClick={() => void save('unlockOtp', { id: o.id }, 'The OTP can be tried again')}>Unlock the OTP</button>}
          {may && o.status === 'OutForDelivery' && <AskButton label="Complete without OTP" ask="How do you know the customer got it? This stays on the order." onGo={(reason) => save('completeOrder', { id: o.id, reason }, 'Order completed')} />}
          {may && !ended && <AskButton danger label="Cancel order" ask="Why? Customer and partner see this." onGo={(reason) => save('cancelOrder', { id: o.id, reason }, 'Order cancelled')} />}
          {canEdit(db, 'support') && o.paid && o.paymentMethod !== 'cod' && !refund && <AskButton label="Ask for a refund" ask="Why should the money go back? Finance decides." onGo={(reason) => save('askRefund', { orderId: o.id, amount: o.total, reason }, 'Sent to finance')} />}
        </div>
      )}>
        {o && (
          <>
            {o.status === 'Cancelled' ? (
              <div className="banner danger">This order was cancelled</div>
            ) : (
              <div className="stepper">
                {ORDER_FLOW.map((s, i) => {
                  const at = ORDER_FLOW.indexOf(o.status as (typeof ORDER_FLOW)[number]);
                  return <span key={s} className={i < at ? 's done' : i === at ? 's now' : 's'}><i />{STATUS_LABEL[s]}</span>;
                })}
              </div>
            )}
            <KV items={[
              ['Customer', `${o.customerName}, ${o.customerPhone}`],
              ['Partner', o.partnerName],
              ['Category', categoryName(o.categoryId)],
              ['Vehicle', vehicleLine(o.vehicle)],
              ['Address', `${o.address}, ${o.area} ${o.pincode}`],
              ['Distance', `${o.distanceKm} km`],
              ...(o.slot ? [['Time', o.slot] as [string, string]] : []),
              ['Payment', `${PAY[o.paymentMethod] ?? 'Not chosen'}, ${o.paid ? 'paid' : 'not paid'}`],
              ['Our commission', inr(o.commission)],
              ...(refund ? [['Refund', <>{inr(refund.amount)} <Badge value={refund.status} /></>] as [string, React.ReactNode]] : []),
              ['Inquiry', o.inquiryId],
            ]} />
            <h4>Items</h4>
            <table className="table compact">
              <tbody>
                {o.items.map((i, k) => (
                  <tr key={k}><td>{i.name}{i.partNumber && <div className="small muted">Part no. {i.partNumber}</div>}</td><td className="num">{i.qty} pcs</td><td className="num">{inr(i.price * i.qty)}</td></tr>
                ))}
                <tr><td className="muted">Delivery</td><td /><td className="num">{inr(o.deliveryFee)}</td></tr>
                <tr><td className="muted">GST</td><td /><td className="num">{inr(o.gst)}</td></tr>
                <tr className="total"><td>Total</td><td /><td className="num">{inr(o.total)}</td></tr>
              </tbody>
            </table>
            {job && (
              <>
                <h4>Rider</h4>
                {job.rider ? <div className="mini-card row between"><div><strong>{job.rider.name}</strong><div className="small muted">{job.rider.phone}, gets {inr(job.fee)}</div></div><Badge value={job.status} /></div> : (
                  <>
                    <p className="small muted">{job.nearby.length ? `Offered to ${job.nearby.length} rider${job.nearby.length > 1 ? 's' : ''} nearby. Nobody has taken it yet.` : 'No rider is online near the shop.'}</p>
                    {may && <Field label="Give it to a rider yourself"><select className="input" value="" onChange={(e) => e.target.value && void save('assignRider', { orderId: o.id, riderId: e.target.value }, 'The rider is told')}><option value="">Choose a rider</option>{free.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.city}, {r.status === 'Online' ? 'online' : 'offline'}{job.nearby.includes(r.id) ? ', nearby' : ''}</option>)}</select></Field>}
                  </>
                )}
              </>
            )}
            {o.proofs.length > 0 && <h4>Photos and papers</h4>}
            <div className="shots">{o.proofs.map((p, n) => <a key={n} href={link(p.url)} target="_blank" rel="noreferrer">{p.type === 'video' ? <video src={link(p.url)} muted preload="metadata" /> : p.type === 'photo' ? <img src={link(p.url)} alt="" /> : null}<span className="small link">{p.name}</span></a>)}</div>
            {o.rating && <><h4>Rating</h4><p>{o.rating} of 5{o.review ? `. ${o.review}` : ''}</p></>}
            <h4>Status history</h4>
            <Timeline events={[...o.timeline].reverse()} />
          </>
        )}
      </Drawer>
    </>
  );
}
