import { FormEvent, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { login, needsSetup, setup, token, useStatus } from '../services/admin';
import logo from '../assets/logo.png';

export function LoginPage() {
  useStatus();
  const [first, setFirst] = useState(false);
  const [f, setF] = useState({ code: '', name: '', email: '', password: '', again: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { needsSetup().then(setFirst).catch((e) => setError((e as Error).message)); }, []);
  if (token()) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (first && f.password !== f.again) return setError('The two passwords are not the same');
    setBusy(true); setError('');
    try { await (first ? setup({ code: f.code.trim(), name: f.name, email: f.email, password: f.password }) : login(f.email, f.password)); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const field = (k: keyof typeof f, label: string, type = 'text', auto?: string) => (
    <label className="field"><span>{label}</span><input className="input" type={type} required value={f[k]} autoComplete={auto} minLength={first && type === 'password' && k !== 'code' ? 10 : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  );
  return (
    <div className="login-page">
      <div className="login-hero">
        <h1><img className="brand-logo big" src={logo} alt="änshpäth" /></h1>
        <p>Super Admin for customers, business partners, riders, orders, payments and white label stores.</p>
      </div>
      <form className="login-card" onSubmit={submit}>
        <img className="brand-logo login-logo" src={logo} alt="änshpäth" />
        <h2>{first ? 'Make the owner login' : 'Admin login'}</h2>
        {first && <p className="small muted">This page opens only once. The setup code is the ANSHPATH_SETUP_CODE you saved in GitHub.</p>}
        {first && field('code', 'Setup code', 'password', 'off')}
        {first && field('name', 'Your name', 'text', 'name')}
        {field('email', 'Email', 'email', 'username')}
        {field('password', first ? 'Password, 10 characters or more' : 'Password', 'password', first ? 'new-password' : 'current-password')}
        {first && field('again', 'Password again', 'password', 'new-password')}
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'One moment…' : first ? 'Create login' : 'Log in'}</button>
      </form>
    </div>
  );
}
