import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { dateTime, inr, isDone, NEXT_STEP, stepLabel, toneForOrder } from '../../lib';
import { link, toast } from '../../services/live';
import { blockers, branchName, canEdit, save, send, upload, useOwner } from '../../services/owner';
import { Icon } from '../../components/Icon';
import { Bill, History, Proofs, RiderMap, Steps } from '../../components/OrderParts';
import { Badge, Card, Drawer, Empty, FilePick, KV, PageHeader, Search, Tabs } from '../../components/ui';
import type { Order } from '../../types';

type Tab = 'open' | 'unpaid' | 'done' | 'all';
const unpaid = (o: Order) => o.payment === 'online' && !o.paid && !o.cancelled;
const inTab = (o: Order, t: Tab) => (t === 'all' ? true : t === 'unpaid' ? unpaid(o) : t === 'done' ? isDone(o) : !isDone(o) && !unpaid(o));

export function OwnerOrdersPage() {
  const { orders, store } = useOwner();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('open');
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const list = orders.filter((o) => inTab(o, tab)).filter((o) => !t || [o.id, o.customer.name, o.customer.phone, o.vehicle?.plate].some((x) => x?.toLowerCase().includes(t)));
  const current = orders.find((o) => o.id === params.get('open'));
  const open = (id?: string) => setParams(id ? { open: id } : {});
  const count = (x: Tab) => orders.filter((o) => inTab(o, x)).length;

  return (
    <>
      <PageHeader title="Orders & bookings" sub="Move each order to its next step. The customer sees every step on your store." />
      <div className="toolbar">
        <Tabs<Tab> value={tab} onChange={setTab} options={[{ value: 'open', label: 'Open', count: count('open') }, { value: 'unpaid', label: 'Waiting for payment', count: count('unpaid') }, { value: 'done', label: 'Done', count: count('done') }, { value: 'all', label: 'All', count: orders.length }]} />
        <Search value={q} onChange={setQ} placeholder="Order, customer, phone or plate" />
      </div>
      {list.length === 0 ? <Card><Empty text={t ? 'No order matches.' : tab === 'open' ? 'No open orders right now.' : 'No orders here.'} /></Card> : (
        <div className="cards">
          {list.map((o) => (
            <button key={o.id} className={`item-card ${o.step === 0 && !isDone(o) && !unpaid(o) ? 'urgent' : ''}`} onClick={() => open(o.id)}>
              <div className="row between"><strong>#{o.id}</strong>{unpaid(o) ? <Badge value="Pending" label="Not paid" /> : <Badge value={stepLabel(o)} tone={toneForOrder(o)} />}</div>
              <div className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</div>
              {o.vehicle && <div className="vehicle-line small">{o.vehicle.plate && <span className="plate">{o.vehicle.plate}</span>}<span className="muted">{o.vehicle.label}</span></div>}
              <div className="row between small muted"><span>{o.customer.name}, {o.area}, {o.distanceKm} km</span><strong>{inr(o.total)}</strong></div>
              <div className="row between small muted"><span>{o.slot ?? dateTime(o.createdAt)}</span><span>{o.payment === 'online' ? (o.paid ? 'Paid online' : 'Online') : 'Pay later'}{store.branches.length ? `, ${branchName(store, o.branchId)}` : ''}</span></div>
            </button>
          ))}
        </div>
      )}
      {current && <OrderDrawer key={current.id} order={current} onClose={() => open()} />}
    </>
  );
}

function OrderDrawer({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const db = useOwner();
  const { store } = db;
  const nav = useNavigate();
  const [otp, setOtp] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [by, setBy] = useState('');
  const done = isDone(o);
  const block = blockers(store, o);
  const edit = canEdit(db, 'orders');
  const handing = o.flow === 'delivery' && o.step === 2;
  const atDoor = o.flow === 'delivery' && o.step === 3;
  const riders = db.riders.filter((r) => r.status === 'Active');
  // While a rider of our network is being found, the store can still give it to its own rider or bring it itself.
  const finding = handing && o.job?.status === 'Offered';
  const riderComing = handing && !!o.job && ['Accepted', 'AtPickup'].includes(o.job.status);
  const withRider = atDoor && !!o.job;
  const washing = o.flow === 'service' && store.categories.includes('washing');
  const stage = o.step <= 1 ? 'before' : 'after';
  const run = async (action: string, input: object) => { setBusy(true); const r = await send(action, { orderId: o.id, ...input }); setBusy(false); return r.ok; };
  const go = async () => { if (await run('advance', { otp: otp || undefined, riderId: by && by !== 'self' && by !== 'autozo' ? by : undefined, self: by === 'self' || undefined })) { setOtp(''); setBy(''); } };
  const proof = async (type: 'photo' | 'video', file: File) => { setBusy(true); const f = await upload(file); if (f) await send('addProof', { orderId: o.id, stage, type, fileId: f.id }); setBusy(false); };
  const chat = async () => { const r = await send<{ id: string }>('openChat', { orderId: o.id }); if (r.ok) nav(`/owner/${store.slug}/messages?chat=${encodeURIComponent(r.result.id)}`); };

  return (
    <Drawer open title={`#${o.id}`} onClose={onClose} footer={!done && edit && !unpaid(o) && (
      <div className="stack">
        {block.length > 0 && <ul className="req-list">{block.map((b) => <li key={b}>{b}</li>)}</ul>}
        {handing && !riderComing && (
          <div className="field">
            <span>{finding ? 'We are asking riders near you. You can also send it another way:' : 'Who brings it?'}</span>
            <div className="choice-grid">
              {riders.map((r) => <button key={r.id} type="button" aria-pressed={by === r.id} className={`choice ${by === r.id ? 'on' : ''}`} onClick={() => setBy(r.id)}>{r.name}<small>{r.online ? 'Online' : 'Offline'}, you pay {inr(o.deliveryFee)}</small></button>)}
              <button type="button" aria-pressed={by === 'self'} className={`choice ${by === 'self' ? 'on' : ''}`} onClick={() => setBy('self')}>I bring it<small>You or your staff</small></button>
              {store.riderPayment === 'autozo' && !finding && <button type="button" aria-pressed={by === 'autozo'} className={`choice ${by === 'autozo' ? 'on' : ''}`} onClick={() => setBy('autozo')}>änshpäth rider<small>Nearest rider picks up</small></button>}
            </div>
          </div>
        )}
        {riderComing && <p>{o.rider?.name ?? 'The rider'} is coming to pick up the parcel. The order moves on when the rider has it.</p>}
        {withRider && <p>{o.rider?.name ?? 'The rider'} has the parcel and closes the delivery with the customer's OTP.</p>}
        {atDoor && !withRider && (
          <label className="field"><span>4 digit OTP from the customer</span><input className="input otp-input" inputMode="numeric" maxLength={4} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} /></label>
        )}
        {!riderComing && !withRider && <button className="btn primary block" disabled={busy || block.length > 0 || (atDoor && otp.length !== 4) || (handing && !by)} onClick={() => void go()}>{busy ? 'Saving…' : NEXT_STEP[o.flow][o.step]}</button>}
      </div>
    )}>
      <div className="row gap-sm wrap">{unpaid(o) ? <Badge value="Pending" label="Waiting for payment" /> : <Badge value={stepLabel(o)} tone={toneForOrder(o)} />}<span className="small muted">{dateTime(o.createdAt)}</span></div>
      <Steps order={o} />
      <KV items={[
        ['Customer', <>{o.customer.name}, <a className="link" href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></>],
        ['Address', `${o.customer.address || 'Not given'}, ${o.area} ${o.customer.pincode}`],
        ['Distance', `${o.distanceKm} km${store.branches.length ? ` from ${branchName(store, o.branchId)}` : ''}`],
        ['Vehicle', o.vehicle ? <span className="row gap-sm">{o.vehicle.plate && <span className="plate">{o.vehicle.plate}</span>}{o.vehicle.label}</span> : 'Not given'],
        ...(o.slot ? [['Time', o.slot] as [string, string]] : []),
        ['Payment', o.payment === 'online' ? (o.paid ? `Paid online through ${o.gateway}` : 'Online, not paid yet') : o.paidTo],
        ...(o.rating ? [['Customer rating', `${o.rating} of 5`] as [string, string]] : []),
      ]} />
      <div className="row gap wrap" style={{ marginTop: 14 }}><button className="btn ghost small" onClick={() => void chat()}><Icon name="chat" size={16} />Message customer</button>{o.refund && <Link className="btn ghost small" to={`/owner/${store.slug}/refunds`}>Refund: {o.refund.status}</Link>}</div>

      <h4>Bill</h4>
      <Bill order={o} />

      {o.rider && (
        <>
          <h4>Delivery</h4>
          <div className="mini-card row between"><div><strong>{o.rider.name}</strong><div className="small muted">{o.rider.paidBy === 'business' ? (o.rider.fee ? `You pay this rider ${inr(o.rider.fee)}` : 'Your own delivery') : 'änshpäth pays this rider. The trip cost is taken from your payout.'}</div></div><a className="btn ghost small" href={`tel:${o.rider.phone}`}>Call</a></div>
          <RiderMap order={o} />
        </>
      )}

      {washing && (
        <>
          <h4>Before and after proof</h4>
          <div className="stack">
            {!done && edit && o.step >= 1 && (['photo', ...(store.washProof === 'photo_video' ? ['video'] : [])] as ('photo' | 'video')[]).map((t) => (
              <FilePick key={t} label={`${stage === 'before' ? 'Before' : 'After'} ${t}`} accept={t === 'photo' ? 'image/*' : 'video/*'} file={o.proofs.filter((p) => p.stage === stage && p.type === t).at(-1)?.file} onPick={(f) => void proof(t, f)} hint={t === 'photo' ? 'Photo of the vehicle' : 'Short walk-around video, up to 40 MB'} />
            ))}
            <Proofs order={o} />
            {o.step === 0 && <span className="small muted">Confirm the booking first, then add the before {store.washProof === 'photo_video' ? 'photo and video' : 'photo'}. The customer sees them on the order.</span>}
          </div>
        </>
      )}

      {o.docs.length > 0 && (
        <>
          <h4>Customer documents</h4>
          {o.docs.map((d) => (
            <div key={d.name} className="mini-card row between">
              <div className="grow"><strong>{d.name}</strong><div className="small">{d.url ? <a className="link" href={link(d.url)} target="_blank" rel="noreferrer">Open {d.file}</a> : <span className="muted">Not uploaded yet</span>}</div></div>
              {d.status === 'Uploaded' && o.step === 0 && edit && <button className="btn ghost small" onClick={async () => { const note = window.prompt(`Why should the customer upload "${d.name}" again?`); if (note?.trim() && await run('rejectDoc', { name: d.name, note: note.trim() })) toast('The customer got a message.', 'ok'); }}>Ask again</button>}
              <Badge value={d.status} />
            </div>
          ))}
        </>
      )}

      <h4>Updates</h4>
      <History order={o} />

      {!done && edit && o.step < 3 && (
        <>
          <h4>Cancel this order</h4>
          <div className="row gap wrap">
            <select className="input" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Pick a reason</option>{['Item not in stock', 'Time not free', 'Address is too far', 'Customer asked to cancel'].map((r) => <option key={r}>{r}</option>)}</select>
            <button className="btn danger" disabled={!reason || busy} onClick={() => void save('cancelOrder', { orderId: o.id, reason }, o.paid ? 'Cancelled. A refund request is on the Refunds page.' : 'Order cancelled.')}>Cancel order</button>
          </div>
        </>
      )}
    </Drawer>
  );
}
