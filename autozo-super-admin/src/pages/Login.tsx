import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { DEMO_ADMIN } from '../services/admin.service';
import { USE_MOCK } from '../services/api';
import logo from '../assets/logo.png';

export function LoginPage() {
  const { admin, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (admin) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      nav('/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpäth" /></h1>
        <p>Super Admin for customers, business partners, riders, orders, payments and white-label businesses.</p>
      </div>
      <form className="login-card" onSubmit={submit}>
        <img className="brand-logo login-logo" src={logo} alt="änshpäth" />
        <h2>Admin login</h2>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@autozo.in" autoFocus />
        </label>
        <label className="field">
          <span>Password</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {USE_MOCK && (
          <div className="demo-hint">
            <span>Demo login</span>
            <code>{DEMO_ADMIN.email}</code>
            <code>{DEMO_ADMIN.password}</code>
            <button type="button" className="btn ghost small" onClick={() => { setEmail(DEMO_ADMIN.email); setPassword(DEMO_ADMIN.password); }}>Fill demo login</button>
          </div>
        )}
      </form>
    </div>
  );
}
