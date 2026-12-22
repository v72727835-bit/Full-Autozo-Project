import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { DEMO_PARTNERS, categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { DEMO_OTP, lookupPincode, pincodeFromGps, sendOtp, startSession, verifyOtp } from '../services/partner.service';
import type { PartnerProfile } from '../types';
import { Field } from '../components/ui';
import logo from '../assets/logo.png';

type Step = 'phone' | 'otp' | 'location';

export function LoginPage() {
  const { partner } = useDb();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [found, setFound] = useState<PartnerProfile | null>(null);
  const [loc, setLoc] = useState<{ pincode: string; city: string; area: string; gps?: boolean } | null>(null);
  const [pin, setPin] = useState('');

  if (partner) return <Navigate to="/" replace />;

  const run = async (fn: () => Promise<void>) => {
    setErr('');
    setBusy(true);
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const onPhone = (e: FormEvent) => { e.preventDefault(); run(async () => { await sendOtp(phone); setStep('otp'); }); };
  const onOtp = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const p = await verifyOtp(phone, otp);
      setFound(p);
      setStep('location');
      const g = await pincodeFromGps();
      setLoc(g);
      setPin(g.pincode);
    });
  };
  const onLocation = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const l = pin === loc?.pincode ? loc : await lookupPincode(pin);
      if (found) { startSession(found); nav('/'); }
      else nav('/register', { state: { phone, pincode: l.pincode, city: l.city } });
    });
  };

  const demo = (p: PartnerProfile) => { setPhone(p.phone); setOtp(DEMO_OTP); setStep('otp'); setErr(''); };

  return (
    <div className="login-page">
      <section className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpäth Supplier" /></h1>
        <h2>Business Partner</h2>
        <p>Get requests from vehicle owners near you, send quotes, run your orders and get paid to your bank.</p>
        <div className="hero-types">
          {['Spare parts', 'Garage & mechanic', 'Washing', 'Tyres', 'Battery & alternator', 'Towing & roadside', 'RTO', 'Insurance', 'Warranty'].map((t) => <span key={t}>{t}</span>)}
        </div>
      </section>
      <form className="login-card" onSubmit={step === 'phone' ? onPhone : step === 'otp' ? onOtp : onLocation}>
        <img className="brand-logo login-logo" src={logo} alt="änshpäth Supplier" />
        <div className="wizard-steps">{(['phone', 'otp', 'location'] as Step[]).map((s, i) => <span key={s} className={['phone', 'otp', 'location'].indexOf(step) >= i ? 'on' : ''} />)}</div>
        {step === 'phone' && (
          <>
            <div>
              <h2>Log in or join</h2>
              <p className="muted small">Use your business mobile number. New partners can register after the OTP.</p>
            </div>
            <Field label="Mobile number">
              <div className="row gap-sm">
                <span className="input" style={{ width: 64, textAlign: 'center' }}>+91</span>
                <input className="input" inputMode="numeric" maxLength={10} autoFocus value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="98765 43210" />
              </div>
            </Field>
            {err && <span className="error">{err}</span>}
            <button className="btn primary block" disabled={busy || phone.length !== 10}>{busy ? 'Sending…' : 'Send OTP'}</button>
            <div className="stack" style={{ gap: 8 }}>
              <span className="small muted">Demo businesses (OTP {DEMO_OTP}):</span>
              <div className="demo-list">
                {DEMO_PARTNERS.map((p) => (
                  <button type="button" key={p.id} onClick={() => demo(p)}>
                    <span><strong className="small">{p.name}</strong><br /><span className="small muted">{p.categories.map(categoryName).join(', ')}</span></span>
                    <span className="small muted">{p.phone}</span>
                  </button>
                ))}
              </div>
              <span className="small muted">Any other number starts a new registration.</span>
            </div>
          </>
        )}
        {step === 'otp' && (
          <>
            <div>
              <h2>Enter OTP</h2>
              <p className="muted small">Sent to +91 {phone}. <button type="button" className="link" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => setStep('phone')}>Change</button></p>
            </div>
            <input className="input otp-input" inputMode="numeric" maxLength={6} autoFocus value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" />
            {err && <span className="error">{err}</span>}
            <button className="btn primary block" disabled={busy || otp.length !== 6}>{busy ? 'Checking…' : 'Verify'}</button>
            <span className="small muted">Demo OTP is {DEMO_OTP}. The live app uses Firebase phone OTP.</span>
          </>
        )}
        {step === 'location' && (
          <>
            <div>
              <h2>Your location</h2>
              <p className="muted small">{found ? `Welcome back, ${found.owner}.` : 'New partner.'} We take your pincode from GPS; you can change it.</p>
            </div>
            {!loc ? <span className="muted">Finding your location…</span> : (
              <div className="banner ok">📍 {loc.area ? `${loc.area}, ` : ''}{loc.city} · {loc.pincode}<span className="small muted">{loc.gps ? 'from GPS' : 'GPS not allowed, demo pincode'}</span></div>
            )}
            <Field label="Pincode">
              <input className="input" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            </Field>
            {err && <span className="error">{err}</span>}
            <button className="btn primary block" disabled={busy || pin.length !== 6}>{found ? `Continue as ${found.name}` : 'Register my business'}</button>
          </>
        )}
        <div className="demo-hint">Looking for a vehicle service? Use the <strong>Autozo customer app</strong>.</div>
      </form>
    </div>
  );
}
