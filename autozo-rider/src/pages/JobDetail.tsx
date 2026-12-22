import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useDb } from '../services/db';
import {
  acceptOffer, advanceJob, blockers, chatFor, checkDeliveryOtp, declineOffer, isActive, releaseJob, returnJob,
  setCashCollected, setOldBatteryPicked,
} from '../services/rider.service';
import { CATEGORY_NAME } from '../mocks/data';
import { dateTime, inr, LABEL, mapLink, NEXT_ACTION, ORDER_SEES, rideMins, STEP_LABEL, timeLeft } from '../lib';
import { JOB_FLOW } from '../types';
import type { DeliveryJob, Stop } from '../types';
import { Icon } from '../components/Icon';
import { Badge, Card, KV, Timeline, Toggle } from '../components/ui';
import { Route } from '../components/JobCard';

export function JobDetailPage() {
  const { id } = useParams();
  const db = useDb();
  const j = db.jobs.find((x) => x.id === id);
  if (!j) return <Navigate to="/jobs" replace />;
  return <JobView key={j.id} j={j} busy={db.jobs.some((x) => isActive(x) && x.id !== j.id)} />;
}

function JobView({ j, busy }: { j: DeliveryJob; busy: boolean }) {
  const nav = useNavigate();
  const [err, setErr] = useState('');
  const at = JOB_FLOW.indexOf(j.status as never);
  const active = isActive(j);

  const run = (fn: () => void) => { setErr(''); try { fn(); } catch (e) { setErr((e as Error).message); } };

  return (
    <>
      <div className="page-header">
        <div>
          <Link className="small link" to={j.status === 'Offered' ? '/jobs' : `/jobs?tab=${active ? 'active' : j.status === 'Delivered' ? 'done' : 'failed'}`}><Icon name="back" size={14} bold />Delivery jobs</Link>
          <h1>{j.status === 'Offered' ? 'New delivery job' : `Job ${j.id}`}</h1>
          <p className="muted">{CATEGORY_NAME[j.categoryId]}, order {j.orderId}</p>
        </div>
        <div className="row gap-sm">
          <Badge value={j.status} label={STEP_LABEL[j.status]} />
          <span className="fee">{inr(j.fee)}</span>
        </div>
      </div>

      {at >= 0 && (
        <div className="stepper">
          {JOB_FLOW.map((s, i) => <div key={s} className={`s ${i < at || j.status === 'Delivered' ? 'done' : i === at ? 'now' : ''}`}><i />{STEP_LABEL[s]}</div>)}
        </div>
      )}
      {active && <span className="small muted">Customer and shop see: <strong>{ORDER_SEES[j.status]}</strong></span>}

      {j.status === 'Offered' ? <OfferBox j={j} busy={busy} onTaken={() => nav(`/jobs/${j.id}`)} /> : (
        <>
          {active && <MapBox j={j} />}
          <div className="grid-2">
            <StopCard title="Pick up from" s={j.pickup} now={j.status === 'Accepted' || j.status === 'AtPickup'} chatId={active ? chatFor(j.id, 'partner') : undefined} showNav={active} />
            <StopCard title="Deliver to" s={j.drop} now={j.status === 'PickedUp' || j.status === 'AtDrop'} chatId={active ? chatFor(j.id, 'customer') : undefined} showNav={active} />
          </div>
          {active && <ActionBox j={j} run={run} />}
        </>
      )}
      {err && <p className="error">{err}</p>}

      {j.status === 'Delivered' && (
        <div className="banner ok">
          <span className="grow">Delivered {j.deliveredAt ? dateTime(j.deliveredAt) : ''}. {inr(j.fee)} is in your payouts{j.paymentMethod === 'cod' ? `; you collected ${inr(j.codAmount)} cash` : ''}.</span>
          {j.rating && <span>{'★'.repeat(j.rating)}{'☆'.repeat(5 - j.rating)}</span>}
        </div>
      )}
      {j.status === 'Returned' && <div className="banner danger">Not delivered: {j.returnReason}. The parcel went back to {j.pickup.name}.</div>}
      {j.status === 'Declined' && <div className="banner warn">You passed on this job; Autozo offered it to the next rider.</div>}

      <Card title="Parcel">
        <table className="table compact">
          <tbody>
            {j.items.map((i) => (
              <tr key={i.name}>
                <td>{i.name}{i.partNumber && <div className="small muted">Part no. <code>{i.partNumber}</code></div>}</td>
                <td className="num">× {i.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <KV items={[
          ['For vehicle', j.forVehicle],
          ['Payment', j.paymentMethod === 'cod' ? `${LABEL.cod}: collect ${inr(j.codAmount)}` : LABEL[j.paymentMethod]],
          ['Distance', `${j.toPickupKm} km to shop + ${j.tripKm} km to customer`],
          ['Your fee', inr(j.fee)],
          ...(j.oldBatteryPickup ? [['Extra step', 'Bring the old battery back to the shop'] as [string, string]] : []),
        ]} />
      </Card>

      {j.timeline.length > 0 && (
        <Card title="Status history">
          <Timeline events={[...j.timeline].reverse().map((e) => ({ ...e, label: STEP_LABEL[e.status] }))} />
        </Card>
      )}
    </>
  );
}

function OfferBox({ j, busy, onTaken }: { j: DeliveryJob; busy: boolean; onTaken: () => void }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('Too far from me');
  const [err, setErr] = useState('');
  return (
    <div className="action-box">
      <div className="row between">
        <strong>{j.items[0].name}{j.items.length > 1 ? ` +${j.items.length - 1}` : ''}</strong>
        <span className="countdown">{timeLeft(j.offerExpiresAt)}</span>
      </div>
      <Route j={j} />
      <div className="row gap-sm wrap">
        <span className="chip">About {rideMins(j.toPickupKm + j.tripKm)} min in all</span>
        {j.paymentMethod === 'cod' ? <Badge value="cod" tone="amber" label={`Collect ${inr(j.codAmount)} cash`} /> : <Badge value="paid" tone="green" label="Already paid online" />}
        {j.oldBatteryPickup && <Badge value="battery" tone="violet" label="Old battery back to shop" />}
      </div>
      <span className="small muted">Customer name, phone and full address show after you accept.</span>
      {busy && <div className="banner warn">Finish your current delivery first.</div>}
      {declining ? (
        <div className="row gap wrap">
          <select className="input" style={{ flex: '1 1 100%' }} value={reason} onChange={(e) => setReason(e.target.value)}>
            {['Too far from me', 'Parcel too big for my vehicle', 'Taking a break', 'Other'].map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn ghost" onClick={() => setDeclining(false)}>Back</button>
          <div className="grow" />
          <button className="btn danger" onClick={() => declineOffer(j.id, reason)}>Pass on this job</button>
        </div>
      ) : (
        <div className="row gap">
          <button className="btn ghost" onClick={() => setDeclining(true)}>Pass</button>
          <div className="grow" />
          <button className="btn primary big-action" disabled={busy} onClick={() => { setErr(''); try { acceptOffer(j.id); onTaken(); } catch (e) { setErr((e as Error).message); } }}>Accept for {inr(j.fee)}</button>
        </div>
      )}
      {err && <span className="error">{err}</span>}
    </div>
  );
}

function StopCard({ title, s, now, chatId, showNav }: { title: string; s: Stop; now: boolean; chatId?: string; showNav: boolean }) {
  return (
    <div className={`stop-card ${now ? 'now' : ''}`}>
      <div className="row between"><span className="small muted">{title}</span>{now && <Badge value="now" tone="mint" label="Next stop" />}</div>
      <strong>{s.name}</strong>
      <span className="small">{s.address}, {s.area} {s.pincode}</span>
      {showNav && (
        <div className="row gap-sm wrap">
          <a className="btn ghost small" href={`tel:${s.phone.replace(/\s/g, '')}`}><Icon name="call" size={17} />Call</a>
          {chatId && <Link className="btn ghost small" to={`/messages?chat=${chatId}`}><Icon name="chat" size={17} />Chat</Link>}
          <a className="btn mint-outline small" href={mapLink(s.address, s.area, s.pincode)} target="_blank" rel="noreferrer"><Icon name="navigate" size={17} />Navigate</a>
        </div>
      )}
    </div>
  );
}

/** Demo map: the real app shows Google Maps with live rider location, which the customer also tracks. */
function MapBox({ j }: { j: DeliveryJob }) {
  const toShop = j.status === 'Accepted' || j.status === 'AtPickup';
  const me = { Accepted: [18, 70], AtPickup: [32, 55], PickedUp: [60, 35], AtDrop: [80, 18] }[j.status as 'Accepted'] ?? [50, 50];
  return (
    <div className="map-box">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points="18,70 32,55 48,48 60,35 80,18" fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <polyline points="18,70 32,55 48,48 60,35 80,18" fill="none" stroke="#1d5bb8" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="map-pin pick" style={{ left: '32%', top: '55%' }} />
      <span className="map-pin drop" style={{ left: '80%', top: '18%' }} />
      <span className="map-pin me" style={{ left: `${me[0]}%`, top: `${me[1]}%` }}><Icon name="navigate" size={16} bold /></span>
      <span className="map-note small muted">You are the blue arrow, riding to {toShop ? j.pickup.name : j.drop.area}. The customer sees this too.</span>
    </div>
  );
}

function ActionBox({ j, run }: { j: DeliveryJob; run: (fn: () => void) => void }) {
  const [checked, setChecked] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [problem, setProblem] = useState(false);
  const [reason, setReason] = useState(j.status === 'AtDrop' || j.status === 'PickedUp' ? 'Customer not answering' : 'Vehicle broke down');
  const blocks = blockers(j);
  const beforePickup = j.status === 'Accepted' || j.status === 'AtPickup';
  const reasons = beforePickup
    ? ['Vehicle broke down', 'Parcel too big for my vehicle', 'Shop closed or not ready', 'Other']
    : ['Customer not answering', 'Customer refused the parcel', 'Wrong address', 'Customer asked to come later', 'Other'];

  return (
    <div className="action-box sticky-action">
      {j.status === 'Accepted' && (
        <>
          <strong>Go to {j.pickup.name}</strong>
          <span className="small muted">{j.pickup.address}. The shop knows you are coming.</span>
        </>
      )}
      {j.status === 'AtPickup' && (
        <>
          <strong>Collect the parcel for {j.orderId}</strong>
          <Toggle checked={checked} onChange={setChecked} label={`I checked the parcel: ${j.items.map((i) => (i.partNumber ? `${i.name} (${i.partNumber})` : i.name)).join(', ')}`} />
        </>
      )}
      {j.status === 'PickedUp' && (
        <>
          <strong>Ride to {j.drop.name}</strong>
          <span className="small muted">{j.drop.address}, {j.tripKm} km. The customer sees you on the map.</span>
        </>
      )}
      {j.status === 'AtDrop' && (
        <>
          <strong>Hand over to {j.drop.name}</strong>
          {j.otpChecked ? <span className="success"><Icon name="check" size={18} bold />Delivery OTP matched</span> : (
            <div className="row gap wrap">
              <input className="input otp-input" inputMode="numeric" maxLength={4} placeholder="OTP" value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); setOtpMsg(''); }} />
              <button className="btn ghost" disabled={otp.length !== 4} onClick={() => setOtpMsg(checkDeliveryOtp(j.id, otp) ? '' : 'OTP does not match. Ask the customer to read it from the Autozo app.')}>Check OTP</button>
              <span className="small muted">Ask the customer for the 4-digit code in their app (demo: {j.deliveryOtp})</span>
            </div>
          )}
          {otpMsg && <span className="error">{otpMsg}</span>}
          {j.paymentMethod === 'cod' && (
            <div className="cash-box">
              <strong>Collect {inr(j.codAmount)} cash</strong>
              <Toggle checked={j.cashCollected} onChange={(v) => setCashCollected(j.id, v)} label="I collected the full amount" />
            </div>
          )}
          {j.oldBatteryPickup && <Toggle checked={!!j.oldBatteryPicked} onChange={(v) => setOldBatteryPicked(j.id, v)} label="I took the old battery from the customer" />}
          {blocks.length > 0 && <ul className="req-list">{blocks.map((b) => <li key={b}>{b}</li>)}</ul>}
        </>
      )}

      {problem ? (
        <div className="row gap wrap">
          <select className="input" style={{ flex: '1 1 100%' }} value={reason} onChange={(e) => setReason(e.target.value)}>
            {reasons.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn ghost" onClick={() => setProblem(false)}>Back</button>
          <div className="grow" />
          <button className="btn danger" onClick={() => (beforePickup ? releaseJob(j.id, reason) : returnJob(j.id, reason))}>{beforePickup ? 'Hand back job' : 'Return to shop'}</button>
        </div>
      ) : (
        <div className="row gap">
          <button className="btn ghost" onClick={() => setProblem(true)}>{beforePickup ? "Can't do it" : "Can't deliver"}</button>
          <div className="grow" />
          <button className="btn primary big-action" disabled={blocks.length > 0 || (j.status === 'AtPickup' && !checked)} onClick={() => run(() => advanceJob(j.id))}>{NEXT_ACTION[j.status as never]}</button>
        </div>
      )}
    </div>
  );
}
