import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { inr, nextSlots } from '../../lib';
import { cartBill, payNow, placeOrder, sendOtp, setExchange, setQty, useShop, verifyOtp } from '../../services/shop';
import { Icon } from '../../components/Icon';
import { OtpLogin } from '../../components/OtpLogin';
import { Card, Field, PageHeader } from '../../components/ui';

export function CartPage() {
  const { shop, store, catalog, visit: v, customer } = useShop();
  const nav = useNavigate();
  const bill = cartBill(store, catalog, v);
  const [address, setAddress] = useState(customer?.address ?? '');
  const [slot, setSlot] = useState('');
  const [pick, setPick] = useState<'online' | 'cod' | ''>('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const slots = useMemo(() => nextSlots(), []);
  const days = [...new Set(slots.map((s) => s.day))];
  const [day, setDay] = useState(days[0]);
  const payment = pick || (store.gatewayConnected ? 'online' : 'cod');
  const base = `/s/${store.slug}`;
  const savedAddress = customer?.address;
  useEffect(() => { if (savedAddress) setAddress((a) => a || savedAddress); }, [savedAddress]);

  if (!bill.lines.length) {
    return (
      <>
        <PageHeader title="Cart" />
        <Card><div className="empty">Your cart is empty. <Link className="link" to={base}>Shop {store.name}</Link></div></Card>
      </>
    );
  }

  const missing = store.status !== 'Live' ? 'The store is not taking orders yet'
    : !customer ? 'Log in to continue'
    : !customer.name ? 'Tell us your name'
    : !bill.check.known ? 'Set your pincode on the shop page'
    : !bill.check.ok ? `${store.name} does not reach your pincode`
    : bill.needsTrip && address.trim().length < 5 ? 'Write your address'
    : bill.flow === 'service' && !slot ? 'Pick a time'
    : payment === 'cod' && !store.codEnabled ? 'Payment is not open yet' : '';

  const submit = async () => {
    setErr(''); setBusy(true);
    const r = await placeOrder(shop, { payment, address: address.trim(), slot: bill.flow === 'service' ? slot : undefined });
    if (!r.ok) { setErr(r.error); setBusy(false); return; }
    nav(`${base}/orders/${r.result.id}?new=1`);
    // The order is saved now. If the payment page does not open, the order page has a pay button.
    if (payment === 'online') await payNow(shop, r.result.id);
  };

  const tripNote = !bill.needsTrip ? '' : bill.flow !== 'delivery' ? `${store.name} comes to your address for this work` : store.riderPayment === 'business' ? `${store.name}'s own rider brings it` : 'A verified rider brings it for the store';

  return (
    <>
      <PageHeader title="Cart" sub={`${bill.count} item${bill.count > 1 ? 's' : ''} from ${store.name}`} />
      <div className="grid-2">
        <div className="stack">
          <Card title="Items">
            {bill.lines.map(({ c, item }) => (
              <div key={item.id} className="mini-card">
                <div className="row between gap">
                  <div className="grow">
                    <strong>{item.name}</strong>
                    <div className="small muted">{[item.brand, item.partNumber ? `part no ${item.partNumber}` : item.description].filter(Boolean).join(', ')}</div>
                  </div>
                  <div className="qty">
                    <button onClick={() => setQty(shop, item.id, c.qty - 1)} aria-label={`One less ${item.name}`}>−</button>
                    <span>{c.qty}</span>
                    <button disabled={item.kind !== 'product' || c.qty >= (item.stock ?? 0)} onClick={() => setQty(shop, item.id, c.qty + 1)} aria-label={`One more ${item.name}`}>+</button>
                  </div>
                  <strong className="line-total">{inr(item.price * c.qty)}</strong>
                </div>
                {!!item.oldBatteryExchange && (
                  <label className="check-chip" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                    <input type="checkbox" checked={!!c.exchange} onChange={(e) => setExchange(shop, item.id, e.target.checked)} />
                    I will give my old battery (save {inr(item.oldBatteryExchange)})
                  </label>
                )}
                {!!item.needsDocs?.length && <div className="small muted">After booking, upload: {item.needsDocs.join(', ')}</div>}
              </div>
            ))}
            {v.vehicle && <div className="vehicle-line small" style={{ marginTop: 10 }}>{v.vehicle.plate && <span className="plate">{v.vehicle.plate}</span>}<span className="muted">For {v.vehicle.label}</span></div>}
          </Card>

          <LoginCard />

          {customer && (
            <Card title={bill.flow === 'delivery' ? 'Delivery' : bill.flow === 'rto' ? 'Your details' : 'Booking'}>
              <div className="stack">
                {bill.check.known
                  ? <span className={`loc-pill ${bill.check.ok ? 'ok' : 'bad'}`}><Icon name={bill.check.ok ? 'check' : 'warning'} size={16} bold />{v.place!.area || v.place!.city} {v.place!.pincode}, about {bill.check.distanceKm} km from the store{bill.check.ok ? '' : `. ${store.name} serves up to ${store.serviceRadiusKm} km.`}</span>
                  : <span className="loc-pill bad">Set your pincode on the <Link className="link" to={base}>shop page</Link> first.</span>}
                {(bill.needsTrip || bill.flow === 'rto') && (
                  <Field label={bill.needsTrip ? 'Address' : 'Address (papers come here by post)'}>
                    <textarea className="input" rows={2} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House, street, landmark" />
                  </Field>
                )}
                {bill.flow === 'service' && (
                  <div className="field">
                    <span>When should the work start?</span>
                    <div className="seg">{days.map((d) => <button key={d} type="button" className={`seg-btn ${day === d ? 'active' : ''}`} onClick={() => setDay(d)}>{d}</button>)}</div>
                    <div className="slot-grid">{slots.filter((s) => s.day === day).map((s) => <button key={s.label} type="button" aria-pressed={slot === s.label} className={`choice ${slot === s.label ? 'on' : ''}`} onClick={() => setSlot(s.label)}>{s.time}</button>)}</div>
                  </div>
                )}
                {tripNote && <div className="small muted with-icon"><Icon name="rider" size={17} />{tripNote}.</div>}
              </div>
            </Card>
          )}
        </div>

        <div className="stack">
          <Card title="Bill">
            <div className="bill">
              <div className="bill-row"><span>Items</span><span>{inr(bill.subtotal)}</span></div>
              {bill.discount > 0 && <div className="bill-row success"><span>Old battery exchange</span><span>−{inr(bill.discount)}</span></div>}
              <div className="bill-row"><span>GST {store.taxPercent}%</span><span>{inr(bill.tax)}</span></div>
              {bill.needsTrip && <div className="bill-row"><span>{bill.flow === 'delivery' ? 'Delivery' : 'Visit charge'}{bill.check.known ? ` (${bill.check.distanceKm} km)` : ''}</span><span>{bill.check.known ? inr(bill.fee) : 'Needs your pincode'}</span></div>}
              <div className="bill-row total"><span>To pay</span><span>{inr(bill.total)}</span></div>
              {store.gstin && <span className="small muted">Tax invoice from {store.name}, GSTIN {store.gstin}</span>}
            </div>
          </Card>

          <Card title="Payment">
            <div className="stack">
              <label className={`pay-opt ${payment === 'online' ? 'on' : ''} ${store.gatewayConnected ? '' : 'off'}`}>
                <input type="radio" name="pay" disabled={!store.gatewayConnected} checked={payment === 'online'} onChange={() => setPick('online')} />
                <div className="grow">
                  <strong>Pay online</strong>
                  <div className="small muted">{store.gatewayConnected ? `UPI, card or net banking on ${store.gateway}'s own page` : 'This store has not opened online payment yet'}</div>
                </div>
              </label>
              <label className={`pay-opt ${payment === 'cod' ? 'on' : ''} ${store.codEnabled ? '' : 'off'}`}>
                <input type="radio" name="pay" disabled={!store.codEnabled} checked={payment === 'cod'} onChange={() => setPick('cod')} />
                <div className="grow">
                  <strong>{bill.flow === 'delivery' ? 'Cash on delivery' : 'Pay after the work'}</strong>
                  <div className="small muted">{store.codEnabled ? (bill.flow === 'delivery' ? 'Cash to the rider' : 'Cash or UPI to the store') : 'This store takes online payment only'}</div>
                </div>
              </label>
              {err && <div className="error" role="alert">{err}</div>}
              <button className="btn primary block" disabled={busy || !!missing} onClick={() => void submit()}>
                {busy ? 'Placing your order…' : missing || (payment === 'online' ? `Pay ${inr(bill.total)}` : bill.flow === 'delivery' ? 'Place order' : 'Confirm booking')}
              </button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function LoginCard() {
  const { shop, customer } = useShop();
  const [name, setName] = useState('');
  if (!customer) return <Card title="Log in with your mobile number"><OtpLogin send={(p) => sendOtp(shop, p)} verify={(p, c) => verifyOtp(shop, p, c)} /></Card>;
  if (!customer.name) {
    return (
      <Card title="Your name">
        <form className="row gap" onSubmit={(e: FormEvent) => { e.preventDefault(); void shop.live.send('updateProfile', { name: name.trim() }); }}>
          <input className="input" autoFocus autoComplete="name" aria-label="Your name" placeholder="Name for the bill" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn primary" disabled={name.trim().length < 2}>Save</button>
        </form>
      </Card>
    );
  }
  return (
    <Card title="Ordering as" actions={<button className="btn ghost small" onClick={shop.live.logout}>Log out</button>}>
      <div><strong>{customer.name}</strong> <span className="muted">{customer.phone}</span></div>
    </Card>
  );
}
