import { FormEvent, useState } from 'react';
import { date, inr } from '../../lib';
import { canEdit, canSee, save, useOwner } from '../../services/owner';
import { OnlyLook } from '../../components/OwnerLayout';
import { Badge, Card, Drawer, Empty, Field, PageHeader, Toggle } from '../../components/ui';
import type { Rider, Settlement } from '../../types';

export function RidersPage() {
  const db = useOwner();
  const { store, riders, orders, riderPayouts } = db;
  const [adding, setAdding] = useState(false);
  const [cash, setCash] = useState<Rider | null>(null);
  const [pay, setPay] = useState<Settlement | null>(null);
  const may = canEdit(db, 'riders'); const money = canEdit(db, 'money');
  return (
    <>
      <PageHeader title="My riders" sub="Your own delivery riders. They take jobs in the änshpäth rider app with this mobile number." actions={may && <button className="btn primary" onClick={() => setAdding(true)}>Add rider</button>} />
      {!may && <OnlyLook />}
      <Card>
        {!riders.length ? <Empty text={store.riderPayment === 'autozo' ? 'You use änshpäth riders. Add your own rider here if you also want to send orders with your own people.' : 'Add your first rider so you can send orders out.'} /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Rider</th><th>Vehicle</th><th>Now</th><th className="num">On the way</th><th className="num">Your cash with rider</th><th>Active</th><th /></tr></thead>
            <tbody>{riders.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.name}</strong><div className="small"><a className="link" href={`tel:${r.phone}`}>{r.phone}</a></div></td>
                <td>{r.vehicle.model} <span className="plate">{r.vehicle.plate}</span></td>
                <td>{r.online ? 'Online' : 'Offline'}</td>
                <td className="num">{orders.filter((o) => !o.cancelled && o.step === 3 && o.rider?.phone === r.phone).length}</td>
                <td className="num">{inr(r.cashInHand)}</td>
                <td><Toggle checked={r.status === 'Active'} onChange={(v) => { if (may) void save('setRiderActive', { id: r.id, active: v }, ''); }} /></td>
                <td>{money && r.cashInHand > 0 && <button className="btn ghost small" onClick={() => setCash(r)}>Take cash</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      {canSee(db, 'money') && riderPayouts.length > 0 && (
        <Card title="What you pay your riders">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Rider</th><th>Deliveries</th><th>Pay by</th><th className="num">Amount</th><th>Status</th><th /></tr></thead>
            <tbody>{riderPayouts.map((s) => <tr key={s.id}><td><strong>{s.payeeName}</strong></td><td>{s.orderIds.length}</td><td>{date(s.dueOn)}</td><td className="num">{inr(s.amount)}</td><td><Badge value={s.status} label={s.status === 'Settled' ? `Paid, ${s.reference}` : 'To pay'} /></td><td>{s.status === 'Pending' && money && <button className="btn ghost small" onClick={() => setPay(s)}>I paid this</button>}</td></tr>)}</tbody>
          </table></div>
        </Card>
      )}
      {adding && <AddRider onClose={() => setAdding(false)} pincode={store.pincode} />}
      {cash && <OneField title={`Cash from ${cash.name}`} label={`Amount you took (the rider holds ${inr(cash.cashInHand)})`} start={String(cash.cashInHand)} cta="Save" onClose={() => setCash(null)} onSave={(v) => save('takeCash', { id: cash.id, amount: Number(v) }, 'Cash noted.')} />}
      {pay && <OneField title={`Pay ${pay.payeeName}`} label={`Send ${inr(pay.amount)} by UPI or bank transfer, then write the bank reference (UTR)`} cta="Mark as paid" onClose={() => setPay(null)} onSave={(v) => save('settleRider', { id: pay.id, reference: v }, `${pay.payeeName} sees this payment now.`)} />}
    </>
  );
}

function OneField({ title, label, start = '', cta, onSave, onClose }: { title: string; label: string; start?: string; cta: string; onSave: (v: string) => Promise<{ ok: boolean }>; onClose: () => void }) {
  const [v, setV] = useState(start);
  return <Drawer open title={title} onClose={onClose}><form className="stack" onSubmit={async (e) => { e.preventDefault(); if ((await onSave(v.trim())).ok) onClose(); }}><Field label={label}><input className="input" value={v} onChange={(e) => setV(e.target.value)} /></Field><button className="btn primary" disabled={!v.trim()}>{cta}</button></form></Drawer>;
}

function AddRider({ onClose, pincode }: { onClose: () => void; pincode: string }) {
  const [f, setF] = useState({ name: '', phone: '', vehicleType: 'Bike', vehicleModel: '', plate: '', pincode });
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await save('addRider', f, `${f.name} can log in to the rider app with this number.`)).ok) onClose(); };
  return (
    <Drawer open title="Add rider" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Mobile number"><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Vehicle"><select className="input" value={f.vehicleType} onChange={(e) => set({ vehicleType: e.target.value })}>{['Bike', 'Scooter', 'Electric scooter', 'Auto', 'Small truck'].map((v) => <option key={v}>{v}</option>)}</select></Field>
        <Field label="Model"><input className="input" value={f.vehicleModel} onChange={(e) => set({ vehicleModel: e.target.value })} placeholder="Splendor Plus" /></Field>
        <Field label="Number plate"><input className="input upper" value={f.plate} onChange={(e) => set({ plate: e.target.value })} /></Field>
        <Field label="Works around pincode"><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <p className="full small muted">You are responsible for your rider's licence and papers.</p>
        <button className="btn primary full" disabled={f.name.trim().length < 3 || f.phone.length !== 10 || !f.vehicleModel.trim() || f.plate.trim().length < 4 || f.pincode.length !== 6}>Add rider</button>
      </form>
    </Drawer>
  );
}
