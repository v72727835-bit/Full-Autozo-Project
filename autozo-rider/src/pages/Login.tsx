import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { lookupPincode, placeFromGps, sendOtp, verifyOtp } from '../services/rider.service';
import { toast } from '../services/live';
import type { PlaceFound } from '../services/live';
import { Field } from '../components/ui';
import { AndroidApp } from '../components/AndroidApp';
import logo from '../assets/logo.png';

type Step = 'phone' | 'otp' | 'location';

export function LoginPage() {
  const { rider } = useDb();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [loc, setLoc] = useState<PlaceFound | null | undefined>(null);
  const [pin, setPin] = useState('');

  if (rider) return <Navigate to="/" replace />;

  const run = async (fn: () => Promise<void>) => {
    setErr('');
    setBusy(true);
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const onPhone = (e: FormEvent) => { e.preventDefault(); run(async () => { await sendOtp(phone); setStep('otp'); }); };
  const onOtp = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (!(await verifyOtp(phone, otp))) return nav('/');
      setStep('location');
      const g = await placeFromGps();
      setLoc(g);
      if (g) setPin(g.pincode);
    });
  };
  const onLocation = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const l = pin === loc?.pincode ? loc : await lookupPincode(pin);
      nav('/register', { state: { pincode: l.pincode, city: l.city, at: l === loc ? { lat: l.lat, lng: l.lng } : undefined } });
    });
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpath Rider" /></h1>
        <h2>Rider</h2>
        <p>Pick up parts from shops near you, deliver them to vehicle owners with an OTP, and get your delivery fees paid to your bank.</p>
        <div className="hero-types">
          {['Jobs within 5 to 50 km', 'Delivery OTP', 'Pay on delivery cash', 'Old battery pickup', 'Chat with customer & shop', 'Fees paid to your bank'].map((t) => <span key={t}>{t}</span>)}
        </div>
      </section>
      <form className="login-card" onSubmit={step === 'phone' ? onPhone : step === 'otp' ? onOtp : onLocation}>
        <img className="brand-logo login-logo" src={logo} alt="änshpath Rider" />
        <div className="wizard-steps">{(['phone', 'otp', 'location'] as Step[]).map((s, i) => <span key={s} className={['phone', 'otp', 'location'].indexOf(step) >= i ? 'on' : ''} />)}</div>
        {step === 'phone' && (
          <>
            <div>
              <h2>Log in or join</h2>
              <p className="muted small">Use your mobile number. New riders can register after the OTP.</p>
            </div>
            <Field label="Mobile number">
              <div className="row gap-sm">
                <span className="input" style={{ width: 64, textAlign: 'center' }}>+91</span>
                <input className="input" inputMode="numeric" maxLength={10} autoFocus value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="98765 43210" />
              </div>
            </Field>
            {err && <span className="error">{err}</span>}
            <button className="btn primary block" disabled={busy || phone.length !== 10}>{busy ? 'Sending…' : 'Send OTP'}</button>
            <AndroidApp />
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
            <button type="button" className="btn ghost" disabled={busy} onClick={() => run(async () => { await sendOtp(phone); setOtp(''); toast('A new OTP is on the way.', 'ok'); })}>Send the OTP again</button>
          </>
        )}
        {step === 'location' && (
          <>
            <div>
              <h2>Your location</h2>
              <p className="muted small">Your pincode decides which jobs reach you. We read it from GPS and you can change it.</p>
            </div>
            {loc === null ? <span className="muted">Finding your location…</span> : loc ? (
              <div className="banner ok">{loc.area ? `${loc.area}, ` : ''}{loc.city} {loc.pincode}</div>
            ) : <div className="banner warn">GPS is off or not allowed. Type your pincode.</div>}
            <Field label="Pincode">
              <input className="input" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            </Field>
            {err && <span className="error">{err}</span>}
            <button className="btn primary block" disabled={busy || pin.length !== 6}>Register as a rider</button>
          </>
        )}
        <div className="login-hint">Run a shop or garage? Use the <strong>änshpäth Supplier</strong> panel.</div>
      </form>
    </div>
  );
}
