import { useState } from 'react';
import { deliveryFee, inr } from '../../lib';
import { useMaster } from '../../services/master';
import { canEdit, save, useOwner } from '../../services/owner';
import { OnlyLook } from '../../components/OwnerLayout';
import { Card, Field, PageHeader } from '../../components/ui';

export function DeliveryPage() {
  const db = useOwner();
  const { store } = db;
  const { settings } = useMaster();
  const may = canEdit(db, 'riders');
  const [d, setD] = useState({ serviceRadiusKm: store.serviceRadiusKm, riderPayment: store.riderPayment, deliveryBase: store.deliveryBase, deliveryPerKm: store.deliveryPerKm, washProof: store.washProof });
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const places = 1 + store.branches.filter((b) => b.active).length;
  return (
    <>
      <PageHeader title="Area & delivery charge" sub="How far you serve and what a delivery or a home visit costs." actions={may && <button className="btn primary" onClick={() => void save('updateDelivery', d, 'Saved. New orders use it.')}>Save</button>} />
      {!may && <OnlyLook />}
      <div className="grid-2">
        <Card title="Service area">
          <div className="stack">
            <span className="radius-val">{d.serviceRadiusKm} km</span>
            <input type="range" aria-label="Service area in km" disabled={!may} min={settings.minRadiusKm} max={settings.maxRadiusKm} value={d.serviceRadiusKm} onChange={(e) => set({ serviceRadiusKm: Number(e.target.value) })} />
            <div className="row between small muted"><span>{settings.minRadiusKm} km</span><span>{settings.maxRadiusKm} km</span></div>
            <p className="small muted">{places > 1 ? `Measured from each of your ${places} places. An order goes to the nearest one.` : `Measured from ${store.address}, ${store.city}. Add branches to reach further.`}</p>
          </div>
        </Card>
        <Card title="Who pays the rider?">
          <div className="stack">
            <label className={`pay-opt ${d.riderPayment === 'business' ? 'on' : ''}`}>
              <input type="radio" name="rider" disabled={!may} checked={d.riderPayment === 'business'} onChange={() => set({ riderPayment: 'business' })} />
              <div className="grow"><strong>My own riders, I pay</strong><div className="small muted">Add them on the My riders page. The delivery charge comes to you with the bill.</div></div>
            </label>
            <label className={`pay-opt ${d.riderPayment === 'autozo' ? 'on' : ''}`}>
              <input type="radio" name="rider" disabled={!may} checked={d.riderPayment === 'autozo'} onChange={() => set({ riderPayment: 'autozo' })} />
              <div className="grow"><strong>änshpäth riders, änshpäth pays</strong><div className="small muted">The nearest verified rider picks up. You keep the delivery charge, and the rider's trip cost is taken from your payout.</div></div>
            </label>
            <div className="form-grid">
              <Field label="Fixed charge (₹)"><input className="input" type="number" min={0} disabled={!may} value={d.deliveryBase} onChange={(e) => set({ deliveryBase: Math.max(0, Number(e.target.value)) })} /></Field>
              <Field label="Plus for each km (₹)"><input className="input" type="number" min={0} disabled={!may} value={d.deliveryPerKm} onChange={(e) => set({ deliveryPerKm: Math.max(0, Number(e.target.value)) })} /></Field>
            </div>
            <p>A customer 3 km away pays <strong>{inr(deliveryFee(d, 3))}</strong>, and 10 km away <strong>{inr(deliveryFee(d, 10))}</strong>.</p>
          </div>
        </Card>
        {store.categories.includes('washing') && (
          <Card title="Washing proof">
            <div className="choice-grid">{([['photo', 'Photos', 'Before and after'], ['photo_video', 'Photos and video', 'Before and after']] as const).map(([v, a, b]) => <button key={v} disabled={!may} aria-pressed={d.washProof === v} className={`choice ${d.washProof === v ? 'on' : ''}`} onClick={() => set({ washProof: v })}>{a}<small>{b}</small></button>)}</div>
          </Card>
        )}
      </div>
    </>
  );
}
