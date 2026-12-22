import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { inr } from '../../lib';
import { DEMO_OTP } from '../../mocks/data';
import { useDb } from '../../services/db';
import { cartBill, customerLogin, customerLogout, findCustomer, placeOrder, setExchange, setQty, storeBySlug, vehicleLabel, visitOf } from '../../services/store.service';
import { Icon } from '../../components/Icon';
import { Card, Field, PageHeader } from '../../components/ui';
import type { Store } from '../../types';

const SLOTS = ['Today, 4:00 PM', 'Today, 6:00 PM', 'Tomorrow, 10:00 AM', 'Tomorrow, 12:00 PM', 'Tomorrow, 3:00 PM'];

export function CartPage() {
  const { slug } = useParams();
  const db = useDb();
  const nav = useNavigate();
  const store = storeBySlug(db, slug)!;
  const v = visitOf(db, store.id);
  const bill = cartBill(db, store);
  const [address, setAddress] = useState(v.customer?.address ?? '');
  const [slot, setSlot] = useState('');
  const [payment, setPayment] = useState<'online' | 'cod'>(store.gatewayConnected ? 'online' : 'cod');
  const [err, setErr] = useState('');
  const [paying, setPaying] = useState(false);
  const base = `/s/${store.slug}`;
  const savedAddress = v.customer?.address;
  useEffect(() => { if (savedAddress) setAddress((a) => a || savedAddress); }, [savedAddress]);

  if (!bill.lines.length) {
    return (
      <>
        <PageHeader title="Cart" />
        <Card><div className="empty">Your cart is empty. <Link className="link" to={base}>Shop {store.name}</Link></div></Card>
      </>
    );
  }

  const submit = () => {
    setErr('');
    const res = placeOrder(store, { payment, address, slot: bill.flow === 'service' ? slot : undefined });
    if (res.error) { setErr(res.error); setPaying(false); return; }
    nav(`${base}/orders/${res.id}?new=1`);
  };

  const start = () => {
    setErr('');
    if (payment === 'online') setPaying(true);
    else submit();
  };

  const tripNote = !bill.needsTrip ? ''
    : bill.flow !== 'delivery' ? `${store.name} comes to your address for the doorstep work`
    : store.riderPayment === 'business' ? `${store.name}'s own rider brings it` : 'An Autozo rider brings it for the store';

  return (
    <>
      <PageHeader title="Cart" sub={`${bill.count} item${bill.count > 1 ? 's' : ''} from ${store.name}`} />
      <div className="grid-2">
        <div className="stack">
          <Card title="Items">
            <div className="stack">
              {bill.lines.map(({ c, item }) => (
                <div key={item.id} className="mini-card">
                  <div className="row between gap">
                    <div className="grow">
                      <strong>{item.name}</strong>
                      <div className="small muted">{item.brand ? `${item.brand}, ` : ''}{item.partNumber ? `Part no ${item.partNumber}` : item.description}</div>
                    </div>
                    <div className="qty">
                      <button onClick={() => setQty(store.id, item.id, c.qty - 1)} aria-label={`One less ${item.name}`}>−</button>
                      <span>{c.qty}</span>
                      <button disabled={item.kind !== 'product'} onClick={() => setQty(store.id, item.id, c.qty + 1)} aria-label={`One more ${item.name}`}>+</button>
                    </div>
                    <strong style={{ minWidth: 72, textAlign: 'right' }}>{inr(item.price * c.qty)}</strong>
                  </div>
                  {item.oldBatteryExchange && (
                    <label className="check-chip" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                      <input type="checkbox" checked={!!c.exchange} onChange={(e) => setExchange(store.id, item.id, e.target.checked)} />
                      I will give my old battery (save {inr(item.oldBatteryExchange)})
                    </label>
                  )}
                  {item.needsDocs && <div className="small muted" style={{ marginTop: 6 }}>After booking, upload: {item.needsDocs.join(', ')}</div>}
                </div>
              ))}
            </div>
            {v.vehicleKey && <div className="vehicle-line small" style={{ marginTop: 8 }}>{v.plate && <span className="plate">{v.plate}</span>}<span className="muted">For {vehicleLabel(v.vehicleKey)}</span></div>}
          </Card>

          <LoginCard store={store} />

          {v.customer && (
            <Card title={bill.flow === 'delivery' ? 'Delivery' : bill.flow === 'rto' ? 'Your details' : 'Booking'}>
              <div className="stack">
                <div className="small">
                  {bill.check.known
                    ? bill.check.ok
                      ? <span className="loc-pill ok"><Icon name="check" size={16} bold />{bill.check.place!.area}, {bill.check.distanceKm} km from the store</span>
                      : <span className="loc-pill bad"><Icon name="warning" size={16} bold />{bill.check.distanceKm} km away. {store.name} serves up to {store.serviceRadiusKm} km.</span>
                    : <span className="loc-pill bad">Set your pincode on the <Link className="link" to={base}>shop page</Link> first.</span>}
                </div>
                {(bill.needsTrip || bill.flow === 'rto') && (
                  <Field label={bill.needsTrip ? 'Address' : 'Address (for the new RC by post)'}>
                    <textarea className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House, street, landmark" />
                  </Field>
                )}
                {bill.flow === 'service' && (
                  <Field label="Time slot">
                    <div className="slot-grid">
                      {SLOTS.map((s) => <button key={s} type="button" className={`choice ${slot === s ? 'on' : ''}`} onClick={() => setSlot(s)}>{s}</button>)}
                    </div>
                  </Field>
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
              <div className="bill-row"><span>GST {store.taxPercent}%{store.gstin ? '' : ' (store GSTIN not added yet)'}</span><span>{inr(bill.tax)}</span></div>
              {bill.needsTrip && <div className="bill-row"><span>{bill.flow === 'delivery' ? 'Delivery' : 'Visit charge'}{bill.check.known ? ` (${bill.check.distanceKm} km)` : ''}</span><span>{bill.check.known ? inr(bill.fee) : 'Set pincode'}</span></div>}
              <div className="bill-row total"><span>To pay</span><span>{inr(bill.total)}</span></div>
              {store.gstin && <span className="small muted">Tax invoice from {store.name}, GSTIN {store.gstin}</span>}
            </div>
          </Card>

          <Card title="Payment">
            <div className="stack">
              <label className={`pay-opt ${payment === 'online' ? 'on' : ''} ${store.gatewayConnected ? '' : 'off'}`}>
                <input type="radio" disabled={!store.gatewayConnected} checked={payment === 'online'} onChange={() => setPayment('online')} />
                <div className="grow">
                  <strong>Pay online</strong>
                  <div className="small muted">{store.gatewayConnected ? `UPI, card or net banking through ${store.gateway}. Money goes straight to ${store.name}.` : 'Not set up by the store yet'}</div>
                </div>
              </label>
              <label className={`pay-opt ${payment === 'cod' ? 'on' : ''} ${store.codEnabled ? '' : 'off'}`}>
                <input type="radio" disabled={!store.codEnabled} checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                <div className="grow">
                  <strong>{bill.flow === 'delivery' ? 'Cash on delivery' : 'Pay after the work'}</strong>
                  <div className="small muted">{store.codEnabled ? 'Cash or UPI to the store' : 'This store takes online payment only'}</div>
                </div>
              </label>
              {err && <div className="error">{err}</div>}
              <button className="btn primary block" disabled={!v.customer || store.status !== 'Live'} onClick={start}>
                {store.status !== 'Live' ? 'Store not live yet' : !v.customer ? 'Log in to continue' : payment === 'online' ? `Pay ${inr(bill.total)}` : bill.flow === 'delivery' ? 'Place order' : 'Confirm booking'}
              </button>
            </div>
          </Card>

          {paying && (
            <div className="gateway-sheet">
              <div className="gw-head">
                <strong>{store.gateway} checkout</strong>
                <button className="btn ghost small" onClick={() => setPaying(false)}>Cancel</button>
              </div>
              <div className="gw-body">
                <div className="row between"><span className="muted">Paying</span><strong>{store.name}</strong></div>
                <div className="row between"><span className="muted">Amount</span><strong className="price">{inr(bill.total)}</strong></div>
                <div className="small muted">Demo: no money moves. The live store opens {store.gateway} with the store's own key {store.gatewayKeyId}.</div>
                <button className="btn primary block" onClick={submit}>Pay with UPI (demo)</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function LoginCard({ store }: { store: Store }) {
  const db = useDb();
  const v = visitOf(db, store.id);
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  if (v.customer) {
    return (
      <Card title="Logged in" actions={<button className="btn ghost small" onClick={() => customerLogout(store.id)}>Log out</button>}>
        <div><strong>{v.customer.name}</strong> <span className="muted">{v.customer.phone}</span></div>
      </Card>
    );
  }
  const isNew = sent && !findCustomer(phone);
  return (
    <Card title="Log in with mobile number">
      <div className="stack">
        <div className="row gap">
          <span className="muted">+91</span>
          <input className="input" inputMode="numeric" maxLength={10} value={phone} placeholder="10 digit mobile" onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '')); setSent(false); }} />
          {!sent && <button className="btn primary" disabled={phone.length !== 10} onClick={() => { setSent(true); setErr(''); }}>Get OTP</button>}
        </div>
        {sent && (
          <>
            <span className="small muted">OTP sent to +91 {phone}. Demo OTP is {DEMO_OTP}.</span>
            <div className="row gap wrap">
              <input className="input otp-input" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
              {isNew && <input className="input" style={{ maxWidth: 220 }} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />}
              <button className="btn primary" disabled={otp.length !== 6} onClick={() => setErr(customerLogin(store.id, phone, otp, name) ?? '')}>Verify</button>
            </div>
          </>
        )}
        {err && <span className="error">{err}</span>}
      </div>
    </Card>
  );
}
