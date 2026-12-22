import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { brandVars } from '../../lib';
import { call, gps, placeByPincode, placeByPoint } from '../../services/live';
import type { PlaceFound } from '../../services/live';
import { useMaster } from '../../services/master';
import { logout, registerStore, sendOtp, useOwnerMaybe, useStatus, verifyOtp } from '../../services/owner';
import { Logo } from '../../components/Logo';
import { OtpLogin } from '../../components/OtpLogin';
import { Field } from '../../components/ui';
import type { Store } from '../../types';
import logo from '../../assets/logo.png';

/** Owner and staff login. With a store in the address it wears that store's own look. */
export function OwnerLoginPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const db = useOwnerMaybe();
  const status = useStatus();
  const [store, setStore] = useState<Store | null>();
  const [pick, setPick] = useState<{ slug: string; name: string }[]>([]);
  useEffect(() => { if (slug) call<{ store: Store }>(`/public/store?slug=${encodeURIComponent(slug)}`).then((r) => setStore(r.store), () => setStore(null)); }, [slug]);

  if (status === '' && !pick.length) {
    if (db.store && (!slug || slug === db.store.slug)) return <Navigate to={`/owner/${db.store.slug}`} replace />;
    if (db.isNew && !slug) return <Navigate to="/owner/new" replace />;
  }
  if (slug && store === null) return <Navigate to="/owner/login" replace />;

  const verify = async (phone: string, code: string) => {
    const r = await verifyOtp(phone, code, slug);
    if (r.isNew) nav('/owner/new');
    else if (!slug && (r.stores?.length ?? 0) > 1) setPick(r.stores!);
    else nav(`/owner/${slug ?? r.stores![0].slug}`);
  };
  return (
    <div className="sf login-page" style={store ? brandVars(store) : undefined}>
      <section className="login-hero">
        {store ? <><Logo store={store} size="big" /><h1>{store.name}</h1><p>Orders, items, payments and settings of your store.</p></>
          : <><img className="brand-logo big" src={logo} alt="änshpäth" /><h1>Your store, in your name</h1><p>Your logo, your own payment account, your GST and your delivery area. Open it in a few minutes and go live after a quick check of your papers.</p></>}
      </section>
      <div className="login-card">
        {pick.length ? (
          <>
            <h2>Which store?</h2>
            <div className="stack">{pick.map((s) => <Link key={s.slug} className="btn ghost block" to={`/owner/${s.slug}`}>{s.name}</Link>)}</div>
          </>
        ) : (
          <>
            <div>
              <h2>{slug ? 'Owner and staff login' : params.get('new') ? 'Open your store' : 'Log in to your store'}</h2>
              <p className="muted small">{slug ? 'Use the mobile number that the store added for you.' : 'Use your business mobile number. If it has no store yet, you can open one after the OTP.'}</p>
            </div>
            <OtpLogin send={(p) => sendOtp(p, slug)} verify={verify} />
            <Link className="link small" to={store ? `/s/${store.slug}` : '/'}>{store ? `Go to the ${store.name} shop` : 'See all stores'}</Link>
          </>
        )}
      </div>
    </div>
  );
}

/** First form after the OTP. The store starts in "Setting up" and goes live after approval. */
export function NewStorePage() {
  const db = useOwnerMaybe();
  const status = useStatus();
  const nav = useNavigate();
  const { categories, settings } = useMaster();
  const [f, setF] = useState({ name: '', owner: '', address: '', pincode: '', cats: [] as string[], km: 15 });
  const [place, setPlace] = useState<PlaceFound>();
  const [at, setAt] = useState<{ lat: number; lng: number }>();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => { setF((x) => ({ ...x, ...p })); setErr(''); };
  useEffect(() => {
    if (f.pincode.length !== 6) { setPlace(undefined); return; }
    let on = true; placeByPincode(f.pincode).then((p) => on && setPlace(p), (e) => on && setErr((e as Error).message)); return () => { on = false; };
  }, [f.pincode]);
  if (status === 'loading') return <div className="live-wait" role="status"><span className="muted">One moment…</span></div>;
  if (!db.isNew && !db.store) return <Navigate to="/owner/login?new=1" replace />;

  const useGps = async () => { const p = await gps(); if (!p) return setErr('GPS is off or not allowed. Type the pincode.'); try { const x = await placeByPoint(p); setAt(p); set({ pincode: x.pincode }); } catch (e) { setErr((e as Error).message); } };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const slug = await registerStore({ name: f.name.trim(), owner: f.owner.trim(), address: f.address.trim(), pincode: f.pincode, city: place?.city ?? '', categories: f.cats, serviceRadiusKm: f.km, at }); nav(`/owner/${slug}/setup`); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  const ok = f.name.trim().length > 2 && f.owner.trim().length > 2 && f.address.trim().length > 5 && f.pincode.length === 6 && f.cats.length > 0;
  return (
    <div className="sf">
      <header className="dir-top"><div><img className="brand-logo" src={logo} alt="änshpäth" /><button className="btn dir-login" onClick={() => { if (db.store) nav(`/owner/${db.store.slug}`); else { logout(); nav('/'); } }}>{db.store ? 'Back to my store' : 'Log out'}</button></div></header>
      <main className="sf-body">
        <form className="card new-store stack" onSubmit={submit}>
          <div><h1>Tell us about your business</h1><p className="muted">You can change all of this later.</p></div>
          <div className="form-grid">
            <Field label="Business name"><input className="input" autoFocus autoComplete="organization" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Owner's full name"><input className="input" autoComplete="name" value={f.owner} onChange={(e) => set({ owner: e.target.value })} /></Field>
            <Field label="Shop address" className="full"><input className="input" autoComplete="street-address" value={f.address} onChange={(e) => set({ address: e.target.value })} placeholder="Shop number, road, landmark" /></Field>
            <Field label="Pincode"><div className="row gap-sm"><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => { setAt(undefined); set({ pincode: e.target.value.replace(/\D/g, '') }); }} /><button type="button" className="btn ghost" onClick={() => void useGps()}>Use GPS</button></div></Field>
            <Field label="City"><span className="input city-found">{place ? `${place.city}, ${place.state}` : 'Comes from the pincode'}</span></Field>
          </div>
          <fieldset className="field plain">
            <legend>What do you sell or do?</legend>
            <div className="choice-grid">
              {categories.map((c) => { const on = f.cats.includes(c.id); return <button key={c.id} type="button" aria-pressed={on} className={`choice ${on ? 'on' : ''}`} onClick={() => set({ cats: on ? f.cats.filter((x) => x !== c.id) : [...f.cats, c.id] })}>{c.name}</button>; })}
            </div>
          </fieldset>
          <label className="field"><span>How far do you serve? {f.km} km</span><input type="range" min={settings.minRadiusKm} max={settings.maxRadiusKm} value={f.km} onChange={(e) => set({ km: Number(e.target.value) })} /></label>
          {err && <span className="error" role="alert">{err}</span>}
          <button className="btn primary block" disabled={busy || !ok}>{busy ? 'Opening…' : 'Open my store'}</button>
        </form>
      </main>
    </div>
  );
}
