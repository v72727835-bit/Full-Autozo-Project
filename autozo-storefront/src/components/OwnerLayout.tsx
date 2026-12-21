import { Navigate, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { brandVars, isDone } from '../lib';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';
import { ordersOf, ownerLogout, storeBySlug } from '../services/store.service';
import { Logo } from './Logo';
import { Badge } from './ui';

/** Owner panel of one white label store: orders, items and the store's own settings. */
export function OwnerLayout() {
  const { slug } = useParams();
  const db = useDb();
  const nav = useNavigate();
  const store = storeBySlug(db, slug);
  if (!store) return <Navigate to="/" replace />;
  if (!db.owners.includes(store.id)) return <Navigate to={`/owner/${store.slug}/login`} replace />;
  const base = `/owner/${store.slug}`;
  const openOrders = ordersOf(db, store.id).filter((o) => !isDone(o)).length;
  const links = [
    { to: base, label: 'Home', short: 'Home', icon: '◧' },
    { to: `${base}/orders`, label: 'Orders & bookings', short: 'Orders', icon: '☰', badge: openOrders },
    { to: `${base}/catalogue`, label: 'Items & services', short: 'Items', icon: '▦' },
    { to: `${base}/branding`, label: 'Logo & look', short: 'Logo', icon: '✎' },
    { to: `${base}/payments`, label: 'Payment gateway & tax', short: 'Payment', icon: '₹' },
    { to: `${base}/delivery`, label: 'Delivery area & riders', short: 'Area', icon: '◎', phone: false },
    { to: `${base}/bank`, label: 'Bank account', short: 'Bank', icon: '🏦', phone: false },
  ];
  return (
    <div className="sf shell" style={brandVars(store)}>
      <aside className="sidebar">
        <div className="brand">
          <Logo store={store} />
          <div className="grow" style={{ minWidth: 0 }}>
            <strong className="ellipsis" style={{ letterSpacing: 0 }}>{store.name}</strong>
            <span className="small muted">Owner panel</span>
          </div>
        </div>
        <nav className="nav-group">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              <span className="nav-icon">{l.icon}</span>
              <span className="grow">{l.label}</span>
              {!!l.badge && <span className="nav-badge">{l.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="small muted" style={{ padding: '12px 10px' }}>Powered by Autozo</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="show-sm"><Logo store={store} size="sm" /></span>
          <Badge value={store.status} label={store.status === 'Live' ? 'Store live' : store.status === 'Setup' ? 'Setting up' : 'Paused'} />
          {USE_MOCK && <span className="badge badge-amber hide-sm">Demo data</span>}
          <div className="grow" />
          <a className="btn ghost small" href={`#/s/${store.slug}`} target="_blank" rel="noreferrer">View my store ↗</a>
          <div className="admin-chip">
            <span className="avatar" style={{ background: 'var(--brand)', color: 'var(--on-brand)' }}>{store.owner.slice(0, 1)}</span>
            <div>
              <strong className="small">{store.owner}</strong>
              <span className="small muted">{store.id}</span>
            </div>
          </div>
          <button className="btn ghost hide-sm" onClick={() => { ownerLogout(store.id); nav(`${base}/login`); }}>Log out</button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav">
        {links.filter((l) => l.phone !== false).map((l) => (
          <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="ni">{l.icon}</span>
            {l.short}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
