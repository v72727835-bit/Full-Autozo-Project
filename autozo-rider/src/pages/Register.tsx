import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { baseDocuments } from '../data/lists';
import { logout, register, RegisterForm } from '../services/rider.service';
import { upload, useDb, useStatus } from '../services/db';
import { Wait } from '../App';
import type { VehicleType } from '../types';
import { Field, FilePick, Toggle } from '../components/ui';
import logo from '../assets/logo.png';

const STEPS = ['You and your vehicle', 'Documents', 'Bank account'];
const VEHICLES: { type: VehicleType; note: string }[] = [
  { type: 'Bike', note: 'Parts, batteries, accessories' },
  { type: 'Scooter', note: 'Parts and accessories' },
  { type: 'Electric scooter', note: 'Parts and accessories' },
  { type: 'Three-wheeler', note: 'Tyres and big parcels too' },
];
const PLATE = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{0,3}\s?\d{4}$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function RegisterPage() {
  const { rider, phone, isNew } = useDb();
  const status = useStatus();
  const nav = useNavigate();
  const loc = useLocation().state as { pincode?: string; city?: string; at?: { lat: number; lng: number } } | null;
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [fail, setFail] = useState('');
  const [f, setF] = useState<RegisterForm>({
    name: '',
    vehicleType: 'Bike',
    vehicleModel: '',
    plate: '',
    baseArea: '',
    city: loc?.city ?? '',
    pincode: loc?.pincode ?? '',
    serviceRadiusKm: 10,
    documents: {},
    at: loc?.at,
    bank: { holder: '', bank: '', account: '', ifsc: '', autoUpdate: true },
  });

  if (rider) return <Navigate to="/" replace />;
  if (status) return <Wait status={status} />;
  if (!isNew) return <Navigate to="/login" replace />;

  const set = <K extends keyof RegisterForm>(k: K, v: RegisterForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const docs = baseDocuments;

  const errors: Record<string, string> = {};
  if (step === 0) {
    if (f.name.trim().length < 3) errors.name = 'Enter your full name';
    if (f.vehicleModel.trim().length < 2) errors.model = 'Enter the vehicle model';
    if (!PLATE.test(f.plate.trim().toUpperCase())) errors.plate = 'Number plate looks like UP65 AB 1234';
    if (f.baseArea.trim().length < 3) errors.area = 'Enter the area you start from';
    if (!/^\d{6}$/.test(f.pincode)) errors.pincode = 'Pincode has 6 digits';
  }
  if (step === 1) {
    for (const d of docs) if (d.required && !f.documents[d.id]) errors[d.id] = 'Required';
  }
  if (step === 2) {
    if (f.bank.holder.trim().length < 3) errors.holder = 'Enter the account holder name';
    if (f.bank.bank.trim().length < 2) errors.bankName = 'Enter the bank name';
    if (!/^\d{9,18}$/.test(f.bank.account)) errors.account = 'Account number has 9 to 18 digits';
    if (!IFSC.test(f.bank.ifsc.toUpperCase())) errors.ifsc = 'IFSC looks like SBIN0001234';
  }
  const ok = Object.keys(errors).length === 0;
  const err = (k: string) => (tried ? errors[k] : undefined);

  const next = async () => {
    setTried(true);
    if (!ok) return;
    setTried(false);
    if (step < STEPS.length - 1) return setStep(step + 1);
    setBusy(true);
    setFail('');
    try { await register({ ...f, at: f.pincode === loc?.pincode ? f.at : undefined }); nav('/'); } catch (e) { setFail((e as Error).message); setBusy(false); }
  };

  return (
    <div className="login-page join">
      <section className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpath Rider" /></h1>
        <h2>Join as a Rider</h2>
        <p>Register once. We check your documents, then you get delivery jobs from shops inside your work area (5 to 50 km).</p>
        <ol className="small muted" style={{ lineHeight: 1.9 }}>
          {STEPS.map((s, i) => <li key={s} style={{ color: '#fff', opacity: i === step ? 1 : 0.65, fontWeight: i === step ? 700 : 400 }}>{s}</li>)}
        </ol>
      </section>
      <div className="login-card" style={{ width: 'min(560px, 94%)', margin: '24px 0' }}>
        <img className="brand-logo login-logo" src={logo} alt="änshpath Rider" />
        <div className="wizard-steps">{STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>
        <div>
          <span className="small muted">Step {step + 1} of {STEPS.length}, +91 {phone}</span>
          <h2>{STEPS[step]}</h2>
        </div>

        {step === 0 && (
          <div className="form-grid">
            <Field label="Full name (as on driving licence)" error={err('name')} className="full"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field group label="Vehicle" className="full">
              <div className="choice-grid">
                {VEHICLES.map((v) => (
                  <button type="button" key={v.type} aria-pressed={f.vehicleType === v.type} className={`choice ${f.vehicleType === v.type ? 'on' : ''}`} onClick={() => set('vehicleType', v.type)}>
                    <span>{v.type}</span>
                    <small>{v.note}</small>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Vehicle model" error={err('model')}><input className="input" value={f.vehicleModel} onChange={(e) => set('vehicleModel', e.target.value)} placeholder="Hero Splendor" /></Field>
            <Field label="Number plate" error={err('plate')}><input className="input" value={f.plate} onChange={(e) => set('plate', e.target.value.toUpperCase())} placeholder="UP65 AB 1234" /></Field>
            <Field label="Area you start from" error={err('area')}><input className="input" value={f.baseArea} onChange={(e) => set('baseArea', e.target.value)} placeholder="Lanka" /></Field>
            <Field label="Pincode" error={err('pincode')}><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="Work area: how far you go for a pickup" className="full">
              <div className="row gap">
                <span className="radius-val">{f.serviceRadiusKm} km</span>
                <input type="range" min={5} max={50} step={1} value={f.serviceRadiusKm} onChange={(e) => set('serviceRadiusKm', Number(e.target.value))} />
              </div>
              <span className="small muted">You get jobs from shops within this distance. You can change it later (5 to 50 km).</span>
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            {docs.map((d) => (
              <div key={d.id}>
                <FilePick label={d.name} accept="image/*,application/pdf" file={f.documents[d.id]?.name} onPick={async (file) => { const up = await upload(file); if (up) setF((x) => ({ ...x, documents: { ...x.documents, [d.id]: { id: up.id, name: up.name } } })); }} hint="Photo or PDF" />
                {err(d.id) && <span className="error small">{err(d.id)}</span>}
              </div>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="form-grid">
            <Field label="Account holder name" error={err('holder')} className="full"><input className="input" value={f.bank.holder} onChange={(e) => set('bank', { ...f.bank, holder: e.target.value })} /></Field>
            <Field label="Bank name" error={err('bankName')}><input className="input" value={f.bank.bank} onChange={(e) => set('bank', { ...f.bank, bank: e.target.value })} /></Field>
            <Field label="IFSC" error={err('ifsc')}><input className="input" maxLength={11} value={f.bank.ifsc} onChange={(e) => set('bank', { ...f.bank, ifsc: e.target.value.toUpperCase() })} /></Field>
            <Field label="Account number" error={err('account')} className="full"><input className="input" inputMode="numeric" value={f.bank.account} onChange={(e) => set('bank', { ...f.bank, account: e.target.value.replace(/\D/g, '') })} /></Field>
            <div className="full">
              <Toggle checked={f.bank.autoUpdate} onChange={(v) => set('bank', { ...f.bank, autoUpdate: v })} label="Bank auto update: send my payouts to this account automatically" />
            </div>
          </div>
        )}

        {tried && !ok && <span className="error">Please fix the marked fields.</span>}
        {fail && <span className="error">{fail}</span>}
        <div className="row gap">
          <button className="btn ghost" onClick={() => { if (step) setStep(step - 1); else { logout(); nav('/login'); } }}>Back</button>
          <div className="grow" />
          <button className="btn primary" disabled={busy} onClick={next}>{step < STEPS.length - 1 ? 'Next' : busy ? 'Submitting…' : 'Submit for approval'}</button>
        </div>
      </div>
    </div>
  );
}
