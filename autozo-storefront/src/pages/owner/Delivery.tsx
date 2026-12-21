import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { deliveryFee, inr, km } from '../../lib';
import { PLACES } from '../../mocks/data';
import { useDb } from '../../services/db';
import { RADIUS_MAX, RADIUS_MIN, storeBySlug, updateStore } from '../../services/store.service';
import { Card, Field, PageHeader } from '../../components/ui';

export function DeliveryPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const [radius, setRadius] = useState(store.serviceRadiusKm);
  const [rider, setRider] = useState(store.riderPayment);
  const [baseFee, setBaseFee] = useState(store.deliveryBase);
  const [perKm, setPerKm] = useState(store.deliveryPerKm);
  const [saved, setSaved] = useState(false);
  const draft = { ...store, serviceRadiusKm: radius, deliveryBase: baseFee, deliveryPerKm: perKm };
  const near = PLACES.map((p) => ({ p, d: km(store, p) })).filter((x) => x.d <= 60).sort((a, b) => a.d - b.d);
  const touch = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setSaved(false); };

  return (
    <>
      <PageHeader title="Delivery area & riders" sub="Pick how far you serve (5 to 50 km) and who pays the delivery rider." />
      <div className="grid-2">
        <Card title="Service area">
          <div className="stack">
            <div className="row between"><span className="muted">Around {store.address}, {store.city}</span><span className="radius-val">{radius} km</span></div>
            <input type="range" min={RADIUS_MIN} max={RADIUS_MAX} step={1} value={radius} onChange={(e) => touch(setRadius)(Number(e.target.value))} />
            <div className="row between small muted"><span>{RADIUS_MIN} km</span><span>{RADIUS_MAX} km</span></div>
            <h4 style={{ margin: '6px 0 0' }}>Areas near you</h4>
            <div className="stack" style={{ gap: 6 }}>
              {near.map(({ p, d }) => (
                <div key={p.pincode} className="row between small">
                  <span>{p.area}, {p.city} <span className="muted">· {p.pincode}</span></span>
                  <span className={d <= radius ? 'success' : 'muted'}>{d} km · {d <= radius ? 'served' : 'outside'}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <Card title="Rider payment">
          <div className="stack">
            <label className={`pay-opt ${rider === 'business' ? 'on' : ''}`}>
              <input type="radio" checked={rider === 'business'} onChange={() => touch(setRider)('business')} />
              <div className="grow"><strong>My own rider, I pay</strong><div className="small muted">Your rider delivers. The delivery charge comes to you with the order and you pay your rider.</div></div>
            </label>
            <label className={`pay-opt ${rider === 'autozo' ? 'on' : ''}`}>
              <input type="radio" checked={rider === 'autozo'} onChange={() => touch(setRider)('autozo')} />
              <div className="grow"><strong>Autozo rider, Autozo pays</strong><div className="small muted">An Autozo rider near you picks up. Autozo pays the rider from the delivery charge.</div></div>
            </label>
            <div className="form-grid">
              <Field label="Delivery charge (fixed)"><input className="input" type="number" min={0} value={baseFee} onChange={(e) => touch(setBaseFee)(Math.max(0, Number(e.target.value)))} /></Field>
              <Field label="Plus per km"><input className="input" type="number" min={0} value={perKm} onChange={(e) => touch(setPerKm)(Math.max(0, Number(e.target.value)))} /></Field>
            </div>
            <div className="mini-card small">
              <span>Customer pays at 3 km: <strong>{inr(deliveryFee(draft, 3))}</strong> · at 10 km: <strong>{inr(deliveryFee(draft, 10))}</strong></span>
              <span className="muted">{rider === 'business' ? 'You pay your rider from this.' : 'Autozo pays its rider from this.'}</span>
            </div>
          </div>
        </Card>
      </div>
      <div className="row gap">
        <button className="btn primary" onClick={() => { updateStore(store.id, { serviceRadiusKm: radius, riderPayment: rider, deliveryBase: baseFee, deliveryPerKm: perKm }); setSaved(true); }}>Save</button>
        {saved && <span className="success">Saved. New orders use {radius} km and {rider === 'business' ? 'your own rider' : 'Autozo riders'}.</span>}
      </div>
    </>
  );
}
