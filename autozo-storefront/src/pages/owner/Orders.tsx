import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { dateTime, FLOW_STEPS, inr, isDone, NEXT_STEP, stepLabel, toneForOrder } from '../../lib';
import { useDb } from '../../services/db';
import { addProof, advance, blockers, cancelOrder, ordersOf, storeBySlug } from '../../services/store.service';
import { Icon } from '../../components/Icon';
import { Badge, Card, Drawer, Empty, FilePick, KV, PageHeader, Search, Tabs } from '../../components/ui';
import type { Order, Store } from '../../types';

type Tab = 'open' | 'done' | 'all';

export function OwnerOrdersPage() {
  const { slug } = useParams();
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const store = storeBySlug(db, slug)!;
  const [tab, setTab] = useState<Tab>('open');
  const [q, setQ] = useState('');
  const all = ordersOf(db, store.id);
  const list = all
    .filter((o) => (tab === 'all' ? true : tab === 'open' ? !isDone(o) : isDone(o)))
    .filter((o) => !q || [o.id, o.customer.name, o.customer.phone, o.vehicle?.plate].some((x) => x?.toLowerCase().includes(q.toLowerCase())));
  const openId = params.get('open');
  const current = all.find((o) => o.id === openId);
  const open = (id?: string) => setParams(id ? { open: id } : {});

  return (
    <>
      <PageHeader title="Orders & bookings" sub="Move each order to its next step. The customer sees every step on your store." />
      <div className="toolbar">
        <Tabs<Tab> value={tab} onChange={setTab} options={[
          { value: 'open', label: 'Open', count: all.filter((o) => !isDone(o)).length },
          { value: 'done', label: 'Done', count: all.filter(isDone).length },
          { value: 'all', label: 'All', count: all.length },
        ]} />
        <Search value={q} onChange={setQ} placeholder="Order no, customer, phone or plate" />
      </div>
      {list.length === 0 ? <Card><Empty text="No orders here." /></Card> : (
        <div className="cards">
          {list.map((o) => (
            <button key={o.id} className={`item-card ${o.step === 0 && !isDone(o) ? 'urgent' : ''}`} onClick={() => open(o.id)}>
              <div className="row between">
                <strong>#{o.id}</strong>
                <Badge value={stepLabel(o)} tone={toneForOrder(o)} />
              </div>
              <div className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</div>
              {o.vehicle && <div className="vehicle-line small">{o.vehicle.plate && <span className="plate">{o.vehicle.plate}</span>}<span className="muted">{o.vehicle.label}</span></div>}
              <div className="row between small muted">
                <span>{o.customer.name}, {o.area}, {o.distanceKm} km</span>
                <strong style={{ color: 'var(--text)' }}>{inr(o.total)}</strong>
              </div>
              <div className="row between small muted">
                <span>{o.slot ?? dateTime(o.createdAt)}</span>
                <span>{o.payment === 'online' ? `Paid, ${o.gateway}` : 'Pay later'}</span>
              </div>
            </button>
          ))}
        </div>
      )}
      {current && <OrderDrawer store={store} order={current} onClose={() => open()} />}
    </>
  );
}

function OrderDrawer({ store, order: o, onClose }: { store: Store; order: Order; onClose: () => void }) {
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [reason, setReason] = useState('');
  const steps = FLOW_STEPS[o.flow];
  const done = isDone(o);
  const block = blockers(store, o);
  const nextLabel = NEXT_STEP[o.flow][o.step];
  const needsOtp = o.flow === 'delivery' && o.step === 3;
  const washing = o.flow === 'service' && store.categories.includes('washing');
  const proofStage = o.step <= 1 ? 'before' : 'after';
  const go = () => { const e = advance(o.id, otp); setErr(e ?? ''); if (!e) setOtp(''); };

  return (
    <Drawer open title={`#${o.id}`} onClose={onClose} footer={!done && (
      <div className="stack">
        {block.length > 0 && <ul className="req-list">{block.map((b) => <li key={b}>{b}</li>)}</ul>}
        {needsOtp && (
          <div className="row gap">
            <input className="input otp-input" inputMode="numeric" maxLength={4} placeholder="OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
            <span className="small muted">Ask the customer for the 4 digit delivery OTP.</span>
          </div>
        )}
        {err && <span className="error">{err}</span>}
        <div className="row gap">
          <button className="btn primary grow" disabled={block.length > 0 || (needsOtp && otp.length !== 4)} onClick={go}>{nextLabel}</button>
          {o.step === 0 && <button className="btn danger" disabled={!reason} onClick={() => cancelOrder(o.id, reason)}>Cancel</button>}
        </div>
        {o.step === 0 && (
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Reason to cancel (only if you must)</option>
            <option>Item not in stock</option>
            <option>Slot not free</option>
            <option>Customer asked to cancel</option>
          </select>
        )}
      </div>
    )}>
      <div className="row gap-sm" style={{ marginTop: 12 }}><Badge value={stepLabel(o)} tone={toneForOrder(o)} /><span className="small muted">{dateTime(o.createdAt)}</span></div>
      <div className="stepper">
        {steps.map((s, i) => <div key={s} className={`s ${i < o.step ? 'done' : i === o.step ? 'now' : ''}`}><i />{s}</div>)}
      </div>
      <KV items={[
        ['Customer', `${o.customer.name}, ${o.customer.phone}`],
        ['Address', `${o.customer.address || 'No address'}, ${o.area} ${o.customer.pincode}`],
        ['Distance', `${o.distanceKm} km (your area ${store.serviceRadiusKm} km)`],
        ['Vehicle', o.vehicle ? <span className="row gap-sm">{o.vehicle.plate && <span className="plate">{o.vehicle.plate}</span>}{o.vehicle.label}</span> : 'Not given'],
        ...(o.slot ? [['Slot', o.slot] as [string, string]] : []),
        ['Payment', o.payment === 'online' ? `Paid online, ${o.gateway}, into your account` : o.paidTo],
      ]} />

      <h4>Bill</h4>
      <div className="bill">
        {o.lines.map((l) => <div key={l.itemId} className={`bill-row ${l.exchange ? 'success' : ''}`}><span>{l.name}{l.qty > 1 ? ` × ${l.qty}` : ''}</span><span>{inr(l.price * l.qty)}</span></div>)}
        <div className="bill-row"><span>GST {o.taxPercent}%</span><span>{inr(o.tax)}</span></div>
        {o.deliveryFee > 0 && <div className="bill-row"><span>{o.flow === 'delivery' ? 'Delivery' : 'Visit charge'}</span><span>{inr(o.deliveryFee)}</span></div>}
        <div className="bill-row total"><span>Total</span><span>{inr(o.total)}</span></div>
      </div>

      {o.flow === 'delivery' && (
        <>
          <h4>Rider</h4>
          {o.rider ? (
            <div className="mini-card">
              <strong>{o.rider.name}</strong>
              <span className="small muted">{o.rider.paidBy === 'business' ? `You pay this rider ${inr(o.rider.fee)}` : `Autozo pays this rider ${inr(o.rider.fee)} from the delivery charge`}</span>
            </div>
          ) : <div className="small muted">{store.riderPayment === 'business' ? 'Your own rider is assigned when you hand over the parcel. You pay the rider.' : 'An Autozo rider is assigned when you hand over the parcel. Autozo pays the rider.'}</div>}
        </>
      )}

      {washing && (
        <>
          <h4>Before and after proof</h4>
          <div className="stack">
            {(['photo', ...(store.washProof === 'photo_video' ? ['video' as const] : [])] as ('photo' | 'video')[]).map((t) => {
              const got = o.proofs.filter((p) => p.stage === proofStage && p.type === t);
              return !done && o.step >= 1 ? (
                <FilePick key={t} label={`${proofStage === 'before' ? 'Before' : 'After'} ${t}`} accept={t === 'photo' ? 'image/*' : 'video/*'} file={got[got.length - 1]?.file}
                  onPick={(f) => addProof(o.id, proofStage, t, f)} hint={t === 'photo' ? 'Photo of the vehicle' : 'Short walk-around video'} />
              ) : null;
            })}
            {o.proofs.length > 0 && (
              <div className="proof-grid">
                {o.proofs.map((p, i) => (
                  <div key={i} className="proof"><div className="ph"><Icon name={p.type === 'video' ? 'video' : 'camera'} size={30} /></div><div className="cap"><strong>{p.stage}, {p.type}</strong><span className="muted ellipsis">{p.file}</span></div></div>
                ))}
              </div>
            )}
            {o.step === 0 && <span className="small muted">Confirm the booking first. Then add before {store.washProof === 'photo_video' ? 'photo and video' : 'photo'}; the customer sees them on their order.</span>}
          </div>
        </>
      )}

      {o.flow === 'rto' && (
        <>
          <h4>Customer documents</h4>
          <div className="stack">
            {o.docs.map((d) => (
              <div key={d.name} className="row between mini-card" style={{ flexDirection: 'row' }}>
                <span>{d.name}<br /><span className="small muted">{d.file ?? 'not uploaded yet'}</span></span>
                <Badge value={d.status} />
              </div>
            ))}
          </div>
        </>
      )}

      <h4>Updates</h4>
      <ol className="timeline">
        {o.timeline.map((t, i) => (
          <li key={i}>
            <span className="dot" />
            <div>
              <strong className="small">{t.note?.startsWith('Cancelled') ? 'Cancelled' : steps[t.step]}</strong>
              <span className="small muted">{dateTime(t.at)}</span>
              {t.note && <span className="small">{t.note}</span>}
            </div>
          </li>
        ))}
      </ol>
    </Drawer>
  );
}
