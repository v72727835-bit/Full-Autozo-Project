import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDb } from '../services/db';
import {
  addProof, advanceOrder, blockers, cancelOrder, checkDeliveryOtp, nextStatus, openChat, riderJob, setOldBatteryPicked,
} from '../services/partner.service';
import { link } from '../services/live';
import { categoryName } from '../data/lists';
import { dateTime, EXTRA_STEP, inr, kindOf, LABEL, needsOtp, NEXT_ACTION, PROOF_RULES, STEP_LABEL, statusLabel, timeAgo } from '../lib';
import { ORDER_FLOW } from '../types';
import type { Order } from '../types';
import { Icon } from '../components/Icon';
import { Badge, Drawer, Empty, FilePick, KV, PageHeader, Search, Tabs, Timeline, Toggle, VehicleLine } from '../components/ui';

type Tab = 'Active' | 'Done' | 'Cancelled';
const DONE = ['Completed', 'Closed'];

export function OrdersPage() {
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('Active');
  const [q, setQ] = useState('');
  const open = db.orders.find((o) => o.id === params.get('open'));
  const inTab = (o: Order, t: Tab) => (t === 'Done' ? DONE.includes(o.status) : t === 'Cancelled' ? o.status === 'Cancelled' : !DONE.includes(o.status) && o.status !== 'Cancelled');
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.orders
      .filter((o) => inTab(o, tab))
      .filter((o) => !s || [o.id, o.customerName, o.vehicle.plateNumber ?? '', ...o.items.map((i) => i.name)].some((x) => x.toLowerCase().includes(s)))
      .sort((a, b) => Number(!!nextStatus(b)) - Number(!!nextStatus(a)) || (a.createdAt < b.createdAt ? 1 : -1));
  }, [db.orders, tab, q]);

  return (
    <>
      <PageHeader title="Orders & bookings" sub="Every order moves through the same steps; each step notifies the customer." />
      <div className="toolbar">
        <Tabs<Tab> value={tab} onChange={setTab} options={(['Active', 'Done', 'Cancelled'] as Tab[]).map((t) => ({ value: t, label: t === 'Done' ? 'Completed' : t, count: db.orders.filter((o) => inTab(o, t)).length }))} />
        <Search value={q} onChange={setQ} placeholder="Search order, customer, number plate…" />
      </div>
      {!rows.length && <Empty text="No orders here." />}
      <div className="cards">
        {rows.map((o) => {
          const act = nextStatus(o);
          return (
            <button key={o.id} className="item-card" onClick={() => setParams({ open: o.id })}>
              <div className="row between">
                <span className="row gap-sm"><strong>{o.id}</strong><span className="small muted">{categoryName(o.categoryId)}</span></span>
                <Badge value={o.status} label={statusLabel(o)} />
              </div>
              <span>{o.items.map((i) => i.name).join(', ')}</span>
              <VehicleLine v={o.vehicle} small />
              <div className="row between">
                <span className="small muted">{o.customerName}, {timeAgo(o.createdAt)}</span>
                <strong>{inr(o.total)}</strong>
              </div>
              {act && <span className="small link">{NEXT_ACTION[kindOf(o.categoryId, o)][o.status as never]}<Icon name="next" size={14} bold /></span>}
              {o.status === 'PaymentPending' && <span className="small muted">Waiting for customer payment</span>}
            </button>
          );
        })}
      </div>
      {open && <OrderDrawer key={open.id} order={open} onClose={() => setParams({})} />}
    </>
  );
}

function OrderDrawer({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const nav = useNavigate();
  const kind = kindOf(o.categoryId, o);
  const steps = ORDER_FLOW.filter((s) => o.categoryId !== 'towing' || (s !== 'PaymentPending' && s !== 'Paid'));
  const at = o.status === 'Cancelled' ? -1 : steps.indexOf(o.status as never);
  const next = nextStatus(o);
  const blocks = blockers(o);
  const paid = ORDER_FLOW.indexOf(o.status as never) >= ORDER_FLOW.indexOf('Paid') || (o.categoryId === 'towing' && o.status !== 'Received' && o.status !== 'Cancelled');
  const [otp, setOtp] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [checking, setChecking] = useState(false);
  // One tap, one try: a second tap while waiting would use up another try.
  const checkOtp = async () => { setChecking(true); setOtpMsg(await checkDeliveryOtp(o.id, otp)); setChecking(false); };
  const [checked, setChecked] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('Part not available now');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const cgst = Math.round(o.gst / 2);

  const job = riderJob(o);
  const go = async (opts?: { selfDelivery?: boolean }) => {
    setBusy(true); setErr('');
    const r = await advanceOrder(o.id, opts);
    setBusy(false);
    if (!r.ok) setErr(r.error);
  };

  return (
    <Drawer open title={`Order ${o.id}`} onClose={onClose}>
      <div className="row gap-sm wrap">
        <Badge value={o.status} label={statusLabel(o)} />
        <span className="small muted">{categoryName(o.categoryId)}, booked {dateTime(o.createdAt)}</span>
      </div>
      {o.status !== 'Cancelled' && (
        <div className="stepper">
          {steps.map((s, i) => <div key={s} className={`s ${i < at || o.status === 'Closed' ? 'done' : i === at ? 'now' : ''}`}><i />{statusLabel(o, s)}</div>)}
        </div>
      )}

      {/* What the partner does now */}
      {o.status === 'Received' && (
        <div className="action-box">
          <strong>{o.categoryId === 'towing' ? 'Emergency booking: accept now' : 'New booking from your quote'}</strong>
          {o.categoryId === 'spare_parts' && (
            <Toggle checked={checked} onChange={setChecked} label={`I checked part no. ${o.items[0].partNumber ?? ''} and it is in stock`} />
          )}
          {cancelling ? (
            <div className="row gap wrap">
              <select className="input grow" value={reason} onChange={(e) => setReason(e.target.value)}>
                {['Part not available now', 'Cannot reach in time', 'Price changed', 'Other'].map((r) => <option key={r}>{r}</option>)}
              </select>
              <button className="btn ghost" onClick={() => setCancelling(false)}>Back</button>
              <button className="btn danger" onClick={() => cancelOrder(o.id, reason)}>Cancel order</button>
            </div>
          ) : (
            <div className="row gap">
              <button className="btn ghost" onClick={() => setCancelling(true)}>Can't do it</button>
              <div className="grow" />
              <button className="btn primary" disabled={o.categoryId === 'spare_parts' && !checked} onClick={() => go()}>{NEXT_ACTION[kind].Received}</button>
            </div>
          )}
        </div>
      )}
      {o.status === 'PaymentPending' && (
        <div className="action-box">
          <strong>Waiting for the customer to pay {inr(o.total)}</strong>
          <span className="small muted">Customer got a payment link in the app. You start once it is paid{o.paymentMethod === 'cod' ? ' (pay on delivery chosen: you collect at hand-over)' : ''}.</span>
          <div className="row gap">
            <button className="btn ghost small" onClick={() => cancelOrder(o.id, 'Cancelled by partner before payment')}>Cancel order</button>
            <div className="grow" />
          </div>
        </div>
      )}
      {next && o.status !== 'Received' && o.status !== 'OutForDelivery' && (
        <div className="action-box">
          <strong>Next: {STEP_LABEL[kind][next]}</strong>
          {kindOf(o.categoryId) === 'document' && o.status === 'Paid' && (
            <FilePick label="Signed forms / documents" accept="image/*,application/pdf" file={o.proofs.find((p) => p.kind === 'document')?.name} onPick={(f) => addProof(o.id, 'document', f)} />
          )}
          {kind === 'product' && o.status === 'Processing' ? (
            <div className="row gap wrap">
              <button className="btn ghost" onClick={() => go({ selfDelivery: true })}>I'll deliver myself</button>
              <div className="grow" />
              <button className="btn primary" onClick={() => go()}>Hand to änshpäth rider</button>
            </div>
          ) : (
            <button className="btn primary" onClick={() => go()}>{NEXT_ACTION[kind][o.status as never]}</button>
          )}
        </div>
      )}
      {job && ['Processing', 'OutForDelivery'].includes(o.status) && (
        <div className="action-box">
          <strong>{job.status === 'Offered' ? 'Finding a rider near you' : `${o.rider?.name ?? 'The rider'} ${o.status === 'OutForDelivery' ? 'is delivering it' : 'is coming to pick it up'}`}</strong>
          <span className="small muted">{job.status === 'Offered' ? 'Keep the parcel ready. If no rider takes it, you can deliver it yourself.' : 'The rider completes the order with the customer’s OTP.'}</span>
          {job.status === 'Offered' && <button className="btn ghost" disabled={busy} onClick={() => go({ selfDelivery: true })}>I'll deliver myself</button>}
        </div>
      )}
      {o.status === 'OutForDelivery' && !job && (
        <div className="action-box">
          <strong>Finish: {STEP_LABEL[kind].Completed}</strong>
          {EXTRA_STEP[o.categoryId] && <span className="small muted">{EXTRA_STEP[o.categoryId]}</span>}
          {(PROOF_RULES[o.categoryId] ?? []).map((r) => (
            <FilePick key={r.kind} label={r.label} accept={r.accept} file={o.proofs.find((p) => p.kind === r.kind)?.name} onPick={(f) => addProof(o.id, r.kind, f)} />
          ))}
          {o.categoryId === 'battery' && kind === 'product' && (
            <Toggle checked={!!o.oldBatteryPicked} onChange={(v) => setOldBatteryPicked(o.id, v)} label="Old battery picked up from the customer" />
          )}
          {needsOtp(o) && (
            o.otpChecked ? <span className="success"><Icon name="check" size={18} bold />Delivery OTP matched</span> : (
              <div className="row gap wrap">
                <input className="input otp-input" inputMode="numeric" maxLength={4} placeholder="OTP" value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); setOtpMsg(''); }} />
                <button className="btn ghost" disabled={checking || otp.length !== 4} onClick={() => void checkOtp()}>{checking ? 'Checking…' : 'Check OTP'}</button>
                <span className="small muted">Ask the customer for the 4-digit code in their app</span>
              </div>
            )
          )}
          {otpMsg && <span className="error">{otpMsg}</span>}
          {blocks.length > 0 && <ul className="req-list">{blocks.map((b) => <li key={b}>{b}</li>)}</ul>}
          <button className="btn primary" disabled={blocks.length > 0} onClick={() => go()}>{NEXT_ACTION[kind].OutForDelivery}</button>
        </div>
      )}
      {o.status === 'Completed' && <div className="banner ok" style={{ marginTop: 12 }}>Done. The amount goes in your next payout; the order closes after the customer rates it.</div>}
      {o.status === 'Closed' && o.rating && <div className="banner ok" style={{ marginTop: 12 }}>{'★'.repeat(o.rating)}{'☆'.repeat(5 - o.rating)} {o.review ? `“${o.review}”` : ''}</div>}
      {err && <p className="error">{err}</p>}

      <div className="vehicle-hero">
        <VehicleLine v={o.vehicle} />
        <KV items={[
          ['Customer', o.customerName],
          ['Phone', paid ? <a className="link" href={`tel:${o.customerPhone.replace(/\s/g, '')}`}>{o.customerPhone}</a> : 'After payment'],
          [o.categoryId === 'towing' ? 'Pickup and drop' : kind === 'product' ? 'Deliver to' : 'Address', o.address],
          ['Slot', o.slot ?? (kind === 'product' ? 'As quoted' : 'Not fixed')],
          ...(o.rider ? [['Rider', `${o.rider.name}, ${o.rider.vehicle}`] as [string, string]] : []),
          ['Payment', paid || o.paymentMethod === 'cod' ? LABEL[o.paymentMethod] : 'Not paid yet'],
        ]} />
        {o.status !== 'Cancelled' && o.status !== 'Received' && (
          <button className="btn mint-outline small" style={{ alignSelf: 'flex-start' }} onClick={async () => { const id = await openChat(o.id); if (id) nav(`/messages?chat=${id}`); }}>Chat with customer</button>
        )}
      </div>

      <h4>Bill</h4>
      <table className="table compact">
        <tbody>
          {o.items.map((i) => (
            <tr key={i.name}>
              <td>
                {i.name} × {i.qty}
                {i.partNumber && <div className="small muted">{i.partSource ? `${i.partSource}, ` : ''}{i.partBrand ? `${i.partBrand}, ` : ''}<code>{i.partNumber}</code></div>}
              </td>
              <td className="num">{inr(i.price * i.qty)}</td>
            </tr>
          ))}
          {o.deliveryFee > 0 && <tr><td className="muted">Delivery</td><td className="num">{inr(o.deliveryFee)}</td></tr>}
          <tr><td className="muted">CGST 9%</td><td className="num">{inr(cgst)}</td></tr>
          <tr><td className="muted">SGST 9%</td><td className="num">{inr(o.gst - cgst)}</td></tr>
          <tr className="total"><td>Total</td><td className="num">{inr(o.total)}</td></tr>
        </tbody>
      </table>

      {o.proofs.length > 0 && (
        <>
          <h4>Files shared</h4>
          {o.proofs.map((p) => <div key={p.kind} className="mini-card row between"><span>{(PROOF_RULES[o.categoryId] ?? []).find((r) => r.kind === p.kind)?.label ?? p.kind}</span>{p.url ? <a className="small link" href={link(p.url)} target="_blank" rel="noreferrer">{p.name}</a> : <span className="small muted">{p.name}</span>}</div>)}
        </>
      )}

      <h4>Status history</h4>
      <Timeline events={[...o.timeline].reverse().map((e) => ({ ...e, label: statusLabel(o, e.status) }))} />
    </Drawer>
  );
}
