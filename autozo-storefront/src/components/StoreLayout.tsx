import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { brandVars } from '../lib';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';
import { cartBill, storeBySlug, visitOf } from '../services/store.service';
import { Logo } from './Logo';
import { Empty } from './ui';
import type { Store } from '../types';

/** Customer side of one white label store, painted in the store's own colour. */
export function StoreLayout() {
  const { slug } = useParams();
  const db = useDb();
  const nav = useNavigate();
  const store = storeBySlug(db, slug);
  if (!store) return <div className="sf"><div className="sf-body"><Empty text="Store not found" /></div></div>;
  const v = visitOf(db, store.id);
  const bill = cartBill(db, store);
  const base = `/s/${store.slug}`;
  const links = [
    { to: base, label: 'Shop', icon: '⌂' },
    { to: `${base}/cart`, label: 'Cart', icon: '🛒', badge: bill.count },
    { to: `${base}/orders`, label: 'My orders', icon: '☰' },
    { to: `${base}/about`, label: 'Store info', icon: 'ⓘ' },
  ];
  return (
    <div className="sf" style={brandVars(store)}>
      <header className="sf-top">
        <button className="row gap-sm" style={{ background: 'none', border: 'none', color: 'inherit', padding: 0 }} onClick={() => nav(base)}>
          <Logo store={store} />
          <span className="store-name">
            <strong className="ellipsis">{store.name}</strong>
            <span className="small muted">{store.city}</span>
          </span>
        </button>
        <div className="grow" />
        {USE_MOCK && <span className="badge badge-amber hide-sm">Demo data</span>}
        <nav className="row gap-sm hide-sm">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'btn small primary' : 'btn small ghost')}>
              {l.label}{!!l.badge && ` (${l.badge})`}
            </NavLink>
          ))}
        </nav>
        <button className="icon-btn cart-btn show-sm" onClick={() => nav(`${base}/cart`)} aria-label="Cart">
          🛒{bill.count > 0 && <span className="dot-badge">{bill.count}</span>}
        </button>
        {v.customer && <span className="avatar hide-sm" title={v.customer.name} style={{ background: 'var(--brand)', color: 'var(--on-brand)' }}>{v.customer.name.slice(0, 1)}</span>}
      </header>
      {store.status !== 'Live' && <SetupBanner store={store} />}
      <main className="sf-body">
        <Outlet />
        <p className="powered">{store.name} · GSTIN {store.gstin || 'not added'} · Powered by Autozo</p>
      </main>
      <nav className="bottom-nav" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="ni">{l.icon}</span>
            {l.label}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function SetupBanner({ store }: { store: Store }) {
  return (
    <div style={{ maxWidth: 1120, margin: '12px auto 0', padding: '0 24px' }}>
      <div className="banner warn">
        {store.status === 'Paused'
          ? `${store.name} is not taking orders right now.`
          : `${store.name} is still being set up${store.gatewayConnected ? '' : ': its payment gateway is not connected yet'}. You can look around, but ordering opens once the store goes live.`}
      </div>
    </div>
  );
}
