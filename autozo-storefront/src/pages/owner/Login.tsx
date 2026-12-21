import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { brandVars } from '../../lib';
import { DEMO_OTP } from '../../mocks/data';
import { useDb } from '../../services/db';
import { ownerLogin, storeBySlug } from '../../services/store.service';
import { Logo } from '../../components/Logo';
import { Field } from '../../components/ui';

export function OwnerLoginPage() {
  const { slug } = useParams();
  const db = useDb();
  const nav = useNavigate();
  const store = storeBySlug(db, slug);
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  if (!store) return <Navigate to="/" replace />;
  if (db.owners.includes(store.id)) return <Navigate to={`/owner/${store.slug}`} replace />;
  const verify = () => {
    const e = ownerLogin(store, phone, otp);
    if (e) setErr(e);
    else nav(`/owner/${store.slug}`);
  };
  return (
    <div className="sf login-page" style={brandVars(store)}>
      <section className="login-hero" style={{ background: 'radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--brand) 40%, transparent), transparent 60%), var(--ink900)' }}>
        <Logo store={store} size="big" />
        <h1 style={{ letterSpacing: 0 }}>{store.name}</h1>
        <p>Your own store on Autozo: your logo, your payment gateway, your tax and your delivery area. Manage orders and settings here.</p>
      </section>
      <div className="login-card">
        <div className="row gap"><Logo store={store} size="sm" /><h2>Owner login</h2></div>
        <Field label="Owner mobile number">
          <input className="input" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '')); setSent(false); }} placeholder="10 digit mobile" />
        </Field>
        {sent && (
          <Field label={`OTP sent to +91 ${phone}`}>
            <input className="input otp-input" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          </Field>
        )}
        {err && <span className="error">{err}</span>}
        {!sent
          ? <button className="btn primary block" disabled={phone.length !== 10} onClick={() => { setSent(true); setErr(''); }}>Get OTP</button>
          : <button className="btn primary block" disabled={otp.length !== 6} onClick={verify}>Log in</button>}
        <div className="demo-hint">
          Demo: owner number {store.ownerPhone}, OTP {DEMO_OTP}
          <button className="btn ghost small" onClick={() => { setPhone(store.ownerPhone); setSent(true); setOtp(DEMO_OTP); setErr(''); }}>Fill demo login</button>
        </div>
        <Link className="small link" to="/">← All demo stores</Link>
      </div>
    </div>
  );
}
