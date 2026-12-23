import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { brandVars, isDone } from '../lib';
import { canSee, logout, OwnerDb, ROLE_NAME, switchStore, useOwnerMaybe, useStatus, refresh } from '../services/owner';
import { Icon, IconName } from './Icon';
import { Logo } from './Logo';
import { Badge } from './ui';
import type { OwnStore, Section } from '../types';

export const STORE_STATUS: Record<OwnStore['status'], string> = { Setup: 'Setting up', Review: 'Being checked', Live: 'Store live', Paused: 'Paused' };

interface L { to: string; label: string; icon: IconName; badge?: number; need?: Section; short?: string }
function links(db: OwnerDb): { title: string; links: L[] }[] {
  const unread = db.alerts.filter((a) => !a.read).length + db.conversations.reduce((s, c) => s + c.unread, 0);
  const groups: { title: string; links: L[] }[] = [
    { title: 'Work', links: [
      { to: '', label: 'Home', icon: 'home', short: 'Home' },
      { to: '/orders', label: 'Orders & bookings', icon: 'orders', need: 'orders', short: 'Orders', badge: db.orders.filter((o) => !isDone(o) && (o.payment === 'cod' || o.paid)).length },
      { to: '/catalogue', label: 'Items & services', icon: 'items', need: 'items', short: 'Items' },
      { to: '/messages', label: 'Messages & complaints', icon: 'chat', short: 'Messages', badge: unread + db.complaints.filter((c) => c.status === 'Open').length },
    ] },
    { title: 'Money', links: [
      { to: '/reports', label: 'Reports & payouts', icon: 'reports', need: 'money' },
      { to: '/refunds', label: 'Refunds', icon: 'refund', need: 'money', badge: db.refunds.filter((r) => r.status === 'Requested' || r.status === 'Failed').length },
      { to: '/payments', label: 'Payment gateway & tax', icon: 'payment', need: 'money' },
      { to: '/bank', label: 'Bank account', icon: 'bank', need: 'money' },
    ] },
    { title: 'Your business', links: [
      { to: '/setup', label: 'Approval & web address', icon: 'kyc', need: 'setup', badge: db.store?.status === 'Setup' ? db.store.checklist.filter((c) => !c.ok).length : 0 },
      { to: '/branding', label: 'Logo & look', icon: 'look', need: 'brand' },
      { to: '/delivery', label: 'Area & delivery charge', icon: 'pin', need: 'riders' },
      { to: '/riders', label: 'My riders', icon: 'rider', need: 'riders' },
      { to: '/team', label: 'Branches & staff', icon: 'staff', need: 'staff' },
    ] },
  ];
  return groups.map((g) => ({ ...g, links: g.links.filter((l) => !l.need || canSee(db, l.need)) })).filter((g) => g.links.length);
}

/** Owner panel of one white label store: orders, items, money and the store's own settings. */
export function OwnerLayout() {
  const { slug = '' } = useParams();
  const db = useOwnerMaybe();
  const status = useStatus();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); setMore(false); }, [pathname]);
  const store = db.store;
  const other = !!store && store.slug !== slug;
  const mine = db.stores.some((s) => s.slug === slug);
  // The same person can own several stores: the address decides which one is open.
  useEffect(() => { if (other && mine) void switchStore(slug); }, [other, mine, slug]);
  useEffect(() => { if (store) document.title = `${store.name}, owner panel`; }, [store?.name]);

  if (status === 'loading' || (other && mine)) return <div className="live-wait" role="status"><span className="muted">Opening your store…</span></div>;
  if (status) return <div className="live-wait"><h2>We could not open your store</h2><p className="muted">{status}</p><div className="row gap"><button className="btn ghost" onClick={logout}>Log out</button><button className="btn primary" onClick={() => void refresh()}>Try again</button></div></div>;
  if (db.isNew) return <Navigate to="/owner/new" replace />;
  if (!store || other) return <Navigate to={`/owner/${slug}/login`} replace />;

  const base = `/owner/${store.slug}`;
  const groups = links(db);
  const phone = groups.flatMap((g) => g.links).filter((l) => l.short).slice(0, 4);
  const switcher = db.stores.length > 1 && (
    <select className="input" aria-label="Store" value={store.slug} onChange={(e) => nav(`/owner/${e.target.value}`)}>{db.stores.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
  );
  return (
    <div className={`sf shell ${more ? 'menu-open' : ''}`} style={brandVars(store)}>
      <aside className="sidebar">
        <div className="brand store-brand">
          <Logo store={store} />
          <div className="grow" style={{ minWidth: 0 }}>
            <strong className="ellipsis">{store.name}</strong>
            <span className="small muted">Owner panel</span>
          </div>
        </div>
        <nav>
          {groups.map((g) => (
            <div key={g.title} className="nav-group">
              <span className="nav-title">{g.title}</span>
              {g.links.map((l) => (
                <NavLink key={l.to} to={base + l.to} end={!l.to} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  <span className="nav-icon"><Icon name={l.icon} /></span>
                  <span className="grow">{l.label}</span>
                  {!!l.badge && <span className="nav-badge">{l.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="small side-foot">Powered by änshpäth <button className="link show-sm" onClick={logout}>Log out</button></div>
      </aside>
      {more && <button className="menu-shade" aria-label="Close menu" onClick={() => setMore(false)} />}
      <div className="main">
        <header className="topbar">
          <div className="bar-title" id="bar-title" />
          <span className="hide-sm"><Badge value={store.status} label={STORE_STATUS[store.status]} /></span>
          <span className="hide-sm">{switcher}</span>
          <a className="btn ghost small" href={`#/s/${store.slug}`} target="_blank" rel="noreferrer">View<span className="hide-sm"> my store</span><Icon name="open" size={16} /></a>
          <div className="admin-chip">
            <span className="avatar">{db.me!.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{db.me!.name}</strong>
              <span className="small muted">{ROLE_NAME[db.me!.role]}</span>
            </div>
          </div>
          <button className="btn ghost small hide-sm" onClick={logout}>Log out</button>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      <nav className="bottom-nav" style={{ gridTemplateColumns: `repeat(${phone.length + 1}, 1fr)` }}>
        {phone.map((l) => (
          <NavLink key={l.to} to={base + l.to} end={!l.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={l.icon} size={23} />{l.short}{!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
        <button aria-expanded={more} onClick={() => setMore(true)}><Icon name="menu" size={23} />More</button>
      </nav>
    </div>
  );
}

/** Shown when a login may look at a page but not change it. */
export function OnlyLook() { return <div className="banner warn">Your login can look at this page. Ask the owner to change something.</div>; }
