import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CATEGORIES, PARTNER_TYPES, baseDocuments } from '../data/lists';
import { logout, register, RegisterForm } from '../services/partner.service';
import { upload, useDb, useStatus } from '../services/db';
import { Wait } from '../App';
import type { CategoryId } from '../types';
import { Field, FilePick, Toggle } from '../components/ui';
import logo from '../assets/logo.png';

const STEPS = ['Business type', 'Business details', 'Documents', 'Bank account'];
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function RegisterPage() {
  const { partner, phone, isNew } = useDb();
  const status = useStatus();
  const nav = useNavigate();
  const loc = useLocation().state as { pincode?: string; city?: string; at?: { lat: number; lng: number } } | null;
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [fail, setFail] = useState('');
  const [f, setF] = useState<RegisterForm>({
    phone: phone ?? '',
    type: '',
    categories: [],
    specialist: '',
    name: '',
    owner: '',
    gstin: '',
    pan: '',
    address: '',
    city: loc?.city ?? '',
    pincode: loc?.pincode ?? '',
    serviceRadiusKm: 10,
    documents: {},
    at: loc?.at,
    bank: { holder: '', bank: '', account: '', ifsc: '', autoUpdate: true },
  });

  if (partner) return <Navigate to="/" replace />;
  if (status) return <Wait status={status} />;
  if (!isNew) return <Navigate to="/login" replace />;

  const set = <K extends keyof RegisterForm>(k: K, v: RegisterForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggleCat = (c: CategoryId) => set('categories', f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c]);
  const docs = baseDocuments(f.categories);
  const needsSpecialist = f.categories.some((c) => c === 'garage' || c === 'battery');
  const needsGst = docs.find((d) => d.id === 'gst')!.required;

  const errors: Record<string, string> = {};
  if (step === 0) {
    if (!f.type) errors.type = 'Pick what your business does';
    if (!f.categories.length) errors.categories = 'Pick at least one category';
  }
  if (step === 1) {
    if (f.name.trim().length < 3) errors.name = 'Enter the business name';
    if (f.owner.trim().length < 3) errors.owner = 'Enter the owner name';
    if (!PAN.test(f.pan.toUpperCase())) errors.pan = 'PAN looks like ABCDE1234F';
    if (needsGst && !GSTIN.test(f.gstin.toUpperCase())) errors.gstin = 'GSTIN has 15 characters, like 09ABCDE1234F1Z5';
    if (!needsGst && f.gstin && !GSTIN.test(f.gstin.toUpperCase())) errors.gstin = 'GSTIN has 15 characters, like 09ABCDE1234F1Z5';
    if (f.address.trim().length < 6) errors.address = 'Enter the shop / office address';
    if (!/^\d{6}$/.test(f.pincode)) errors.pincode = 'Pincode has 6 digits';
  }
  if (step === 2) {
    for (const d of docs) if (d.required && !f.documents[d.id]) errors[d.id] = 'Required';
  }
  if (step === 3) {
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
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    setFail('');
    try { await register({ ...f, pincode: f.pincode, at: f.pincode === loc?.pincode ? f.at : undefined }); nav('/'); } catch (e) { setFail((e as Error).message); setBusy(false); }
  };

  return (
    <div className="login-page join">
      <section className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpäth Supplier" /></h1>
        <h2>Join as a Business Partner</h2>
        <p>Register once for all your categories. änshpäth checks your documents, then you start getting requests from customers within your service area (5 to 50 km).</p>
        <ol className="small muted" style={{ lineHeight: 1.9 }}>
          {STEPS.map((s, i) => <li key={s} style={{ color: '#fff', opacity: i === step ? 1 : 0.65, fontWeight: i === step ? 700 : 400 }}>{s}</li>)}
        </ol>
      </section>
      <div className="login-card" style={{ width: 'min(560px, 94%)', margin: '24px 0' }}>
        <img className="brand-logo login-logo" src={logo} alt="änshpäth Supplier" />
        <div className="wizard-steps">{STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>
        <div>
          <span className="small muted">Step {step + 1} of 4, +91 {phone}</span>
          <h2>{STEPS[step]}</h2>
        </div>

        {step === 0 && (
          <>
            <Field group label="What does your business do?" error={err('type')}>
              <div className="choice-grid">
                {PARTNER_TYPES.map((t) => (
                  <button type="button" key={t.type} aria-pressed={f.type === t.type} className={`choice ${f.type === t.type ? 'on' : ''}`} onClick={() => setF((x) => ({ ...x, type: t.type, categories: [...new Set([...x.categories, ...t.categories])] }))}>
                    {t.type}
                  </button>
                ))}
              </div>
            </Field>
            <Field group label="Categories you serve (pick all that apply)" error={err('categories')}>
              <div className="choice-grid">
                {CATEGORIES.map((c) => (
                  <button type="button" key={c.id} aria-pressed={f.categories.includes(c.id)} className={`choice ${f.categories.includes(c.id) ? 'on' : ''}`} onClick={() => toggleCat(c.id)}>
                    <span>{c.name}</span>
                    <small>{c.description}</small>
                  </button>
                ))}
              </div>
            </Field>
            {needsSpecialist && (
              <Field label="Specialist in (optional)">
                <input className="input" value={f.specialist} onChange={(e) => set('specialist', e.target.value)} placeholder="Engine & AC, electrical, denting & painting, two-wheeler…" />
              </Field>
            )}
          </>
        )}

        {step === 1 && (
          <div className="form-grid">
            <Field label="Business name" error={err('name')} className="full"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field label="Owner name" error={err('owner')}><input className="input" value={f.owner} onChange={(e) => set('owner', e.target.value)} /></Field>
            <Field label="PAN" error={err('pan')}><input className="input" maxLength={10} value={f.pan} onChange={(e) => set('pan', e.target.value.toUpperCase())} /></Field>
            <Field label={needsGst ? 'GSTIN' : 'GSTIN (optional)'} error={err('gstin')} className="full"><input className="input" maxLength={15} value={f.gstin} onChange={(e) => set('gstin', e.target.value.toUpperCase())} /></Field>
            <Field label="Shop / office address" error={err('address')} className="full"><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
            <Field label="City"><input className="input" value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
            <Field label="Pincode" error={err('pincode')}><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="Service area: how far you go or deliver" className="full">
              <div className="row gap">
                <span className="radius-val">{f.serviceRadiusKm} km</span>
                <input type="range" min={5} max={50} step={1} value={f.serviceRadiusKm} onChange={(e) => set('serviceRadiusKm', Number(e.target.value))} />
              </div>
              <span className="small muted">You get requests from customers within this distance. You can change it later (5 to 50 km).</span>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            {docs.map((d) => (
              <div key={d.id}>
                <FilePick label={`${d.name}${d.required ? '' : ' (optional)'}`} accept="image/*,application/pdf" file={f.documents[d.id]?.name} onPick={async (file) => { const up = await upload(file); if (up) setF((x) => ({ ...x, documents: { ...x.documents, [d.id]: { id: up.id, name: up.name } } })); }} hint="Photo or PDF" />
                {err(d.id) && <span className="error small">{err(d.id)}</span>}
              </div>
            ))}
            {f.categories.includes('washing') && <div className="banner warn">Washing partners upload a before and after photo or video on every job.</div>}
          </div>
        )}

        {step === 3 && (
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
          <button className="btn primary" disabled={busy} onClick={next}>{step < 3 ? 'Next' : busy ? 'Submitting…' : 'Submit for approval'}</button>
        </div>
      </div>
    </div>
  );
}
