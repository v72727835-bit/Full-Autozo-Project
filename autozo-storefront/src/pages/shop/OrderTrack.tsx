import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { date, dateTime, FLOW_STEPS, inr, stepLabel, toneForOrder } from '../../lib';
import { useDb } from '../../services/db';
import { storeBySlug, uploadDoc } from '../../services/store.service';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Badge, Card, FilePick, KV, PageHeader } from '../../components/ui';
import type { Order, Store } from '../../types';

export function OrderTrackPage() {
  const { slug, id } = useParams();
  const [params] = useSearchParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const o = db.orders.find((x) => x.id === id && x.storeId === store.id);
  const [invoice, setInvoice] = useState(false);
  if (!o) return <Card><div className="empty">Order not found. <Link className="link" to={`/s/${store.slug}/orders`}>My orders</Link></div></Card>;
  const steps = FLOW_STEPS[o.flow];
  const washing = store.categories.includes('washing');

  return (
    <>
      {params.get('new') && <div className="banner ok">{o.payment === 'online' ? `Paid ${inr(o.total)} to ${store.name} through ${o.gateway}.` : 'Order placed.'} {store.name} has your {o.flow === 'delivery' ? 'order' : 'booking'}.</div>}
      <PageHeader title={`Order #${o.id}`} sub={dateTime(o.createdAt)} actions={<Badge value={stepLabel(o)} tone={toneForOrder(o)} />} />

      <Card>
        <div className="stepper">
          {steps.map((s, i) => <div key={s} className={`s ${i < o.step ? 'done' : i === o.step ? 'now' : ''}`}><i />{s}</div>)}
        </div>
        {o.flow === 'delivery' && o.deliveryOtp && o.step < 4 && !o.cancelled && (
          <div className="action-box" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className="small muted">Delivery OTP. Tell it to the rider only when you get the parcel.</span>
            <span className="big-otp">{o.deliveryOtp}</span>
          </div>
        )}
        {o.rider && (
          <div className="mini-card row between" style={{ marginTop: 12 }}>
            <div>
              <strong>{o.rider.name}</strong>
              <div className="small muted">{o.rider.paidBy === 'business' ? `${store.name}'s rider` : 'Autozo rider for this store'}</div>
            </div>
            <a className="btn ghost small" href={`tel:${o.rider.phone}`}>Call</a>
          </div>
        )}
        {o.slot && <div className="small muted" style={{ marginTop: 8 }}>Slot: {o.slot}</div>}
      </Card>

      {o.flow === 'rto' && <DocsCard order={o} />}
      {o.flow === 'service' && washing && <ProofCard store={store} order={o} />}

      <div className="grid-2">
        <Card title="Bill" actions={<button className="btn ghost small" onClick={() => setInvoice((x) => !x)}>{invoice ? 'Hide' : 'Tax invoice'}</button>}>
          <div className="bill">
            {o.lines.map((l) => <div key={l.itemId} className={`bill-row ${l.exchange ? 'success' : ''}`}><span>{l.name}{l.qty > 1 ? ` × ${l.qty}` : ''}</span><span>{inr(l.price * l.qty)}</span></div>)}
            <div className="bill-row"><span>GST {o.taxPercent}%</span><span>{inr(o.tax)}</span></div>
            {o.deliveryFee > 0 && <div className="bill-row"><span>{o.flow === 'delivery' ? 'Delivery' : 'Visit charge'}</span><span>{inr(o.deliveryFee)}</span></div>}
            <div className="bill-row total"><span>Total</span><span>{inr(o.total)}</span></div>
            <span className="small muted">{o.payment === 'online' ? `Paid online to ${o.paidTo}` : o.paidTo}</span>
          </div>
        </Card>
        <Card title="Details">
          <KV items={[
            ['Name', o.customer.name],
            ['Phone', o.customer.phone],
            ['Address', o.customer.address || 'Not given'],
            ['Area', `${o.area}, ${o.customer.pincode}`],
            ['Vehicle', o.vehicle ? <span className="row gap-sm">{o.vehicle.plate && <span className="plate">{o.vehicle.plate}</span>}{o.vehicle.label}</span> : 'Not given'],
            ['Store', `${store.name}, ${store.carePhone}`],
          ]} />
        </Card>
      </div>
      {invoice && <Invoice store={store} order={o} />}
      <Card title="Updates">
        <ol className="timeline">
          {o.timeline.map((t, i) => (
            <li key={i}>
              <span className="dot" />
              <div>
                <strong className="small">{t.note?.startsWith('Cancelled') ? 'Cancelled' : steps[t.step]}</strong>
                <span className="small muted">{dateTime(t.at)}</span>
                {t.note && !t.note.startsWith('Cancelled') && <span className="small">{t.note}</span>}
                {t.note?.startsWith('Cancelled') && <span className="small error">{t.note}</span>}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function DocsCard({ order }: { order: Order }) {
  const missing = order.docs.filter((d) => d.status === 'Missing').length;
  return (
    <Card title="Documents" actions={missing ? <Badge value="Missing" label={`${missing} to upload`} /> : <Badge value="Verified" label="All uploaded" />}>
      <div className="stack">
        {order.docs.map((d) => d.status === 'Verified'
          ? <div key={d.name} className="upload done"><Icon name="check" bold /><div className="grow"><div>{d.name}</div><div className="small muted">{d.file}, checked by the store</div></div></div>
          : <FilePick key={d.name} label={d.name} accept="image/*,application/pdf" file={d.file} onPick={(f) => uploadDoc(order.id, d.name, f)} hint="Photo or PDF" />)}
      </div>
    </Card>
  );
}

function ProofCard({ store, order }: { store: Store; order: Order }) {
  return (
    <Card title="Before and after" actions={<span className="small muted">{store.washProof === 'photo_video' ? 'Photo and video' : 'Photos'} from {store.name}</span>}>
      {order.proofs.length === 0 ? <div className="empty">The store adds photos{store.washProof === 'photo_video' ? ' and a video' : ''} of your vehicle before and after the wash.</div> : (
        <div className="proof-grid">
          {order.proofs.map((p, i) => (
            <div key={i} className="proof">
              <div className="ph"><Icon name={p.type === 'video' ? 'video' : 'camera'} size={30} /></div>
              <div className="cap"><strong>{p.stage === 'before' ? 'Before' : 'After'}, {p.type}</strong><span className="muted ellipsis">{p.file}</span></div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Invoice({ store, order }: { store: Store; order: Order }) {
  const half = Math.round(order.tax / 2);
  return (
    <div className="invoice">
      <div className="row between">
        <div className="row gap"><Logo store={store} /><div><strong>{store.name}</strong><div className="muted">{store.address}, {store.city} {store.pincode}</div></div></div>
        <div className="right"><strong>Tax invoice</strong><div className="muted">#{order.id}, {date(order.createdAt)}</div></div>
      </div>
      <div className="muted">GSTIN {store.gstin || 'not added'}, Bill to {order.customer.name}, {order.customer.address || order.area}</div>
      <table>
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {order.lines.map((l) => <tr key={l.itemId}><td>{l.name}</td><td className="num">{l.qty}</td><td className="num">{inr(l.price * l.qty)}</td></tr>)}
          <tr><td>CGST {order.taxPercent / 2}%</td><td /><td className="num">{inr(half)}</td></tr>
          <tr><td>SGST {order.taxPercent / 2}%</td><td /><td className="num">{inr(order.tax - half)}</td></tr>
          {order.deliveryFee > 0 && <tr><td>{order.flow === 'delivery' ? 'Delivery' : 'Visit charge'}</td><td /><td className="num">{inr(order.deliveryFee)}</td></tr>}
          <tr><td><strong>Total</strong></td><td /><td className="num"><strong>{inr(order.total)}</strong></td></tr>
        </tbody>
      </table>
      <div className="muted">{order.payment === 'online' ? `Paid online via ${order.gateway}` : 'Payment: cash / UPI to store'}, Powered by Autozo</div>
    </div>
  );
}
