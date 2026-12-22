import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { brandVars, onColor } from '../lib';
import { API, link } from '../services/live';
import { cartBill, useShop } from '../services/shop';
import { Icon, IconName } from './Icon';
import { Logo } from './Logo';
import { Empty } from './ui';
import type { Store } from '../types';

/** Customer side of one white label store, painted in the store's own colour. */
export function StoreLayout() {
  const { shop, state, store, catalog, visit, customer, alerts } = useShop();
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  useBrowserIdentity(store);
  if (!store) {
    if (state === 'loading') return <div className="live-wait" role="status"><span className="muted">Opening the store…</span></div>;
    if (state === 'none') return <div className="sf"><div className="sf-body"><Empty text="There is no store at this address." /></div></div>;
    return <div className="live-wait"><h2>The store did not open</h2><p className="muted">{state}</p><button className="btn primary" onClick={() => void shop.load()}>Try again</button></div>;
  }
  const bill = cartBill(store, catalog, visit);
  const base = `/s/${store.slug}`;
  const links: { to: string; label: string; icon: IconName; badge?: number }[] = [
    { to: base, label: 'Shop', icon: 'shop' },
    { to: `${base}/cart`, label: 'Cart', icon: 'cart', badge: bill.count },
    { to: `${base}/orders`, label: 'My orders', icon: 'orders', badge: alerts.filter((a) => !a.read).length },
    { to: `${base}/about`, label: 'Store info', icon: 'info' },
  ];
  return (
    <div className="sf" style={brandVars(store)}>
      <header className="sf-top">
        <button className="sf-home" onClick={() => nav(base)}>
          <Logo store={store} />
          <span className="store-name">
            <strong className="ellipsis">{store.name}</strong>
            <span className="small muted">{store.city}</span>
          </span>
        </button>
        <div className="grow" />
        <nav className="sf-nav hide-sm">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'sf-link active' : 'sf-link')}>
              {l.label}{!!l.badge && <span className="dot-badge">{l.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <button className="icon-btn cart-btn show-sm" onClick={() => nav(`${base}/cart`)} aria-label="Cart">
          <Icon name="cart" size={24} />{bill.count > 0 && <span className="dot-badge">{bill.count}</span>}
        </button>
        {customer?.name && <span className="avatar hide-sm" title={customer.name}>{customer.name.slice(0, 1)}</span>}
      </header>
      {store.status !== 'Live' && (
        <div className="sf-note"><div className="banner warn">{store.status === 'Paused' ? `${store.name} is not taking orders right now.` : `${store.name} is getting ready. Ordering opens once the store goes live.`}</div></div>
      )}
      <main className="sf-body">
        <Outlet />
        <p className="powered">{store.name}{store.gstin ? `, GSTIN ${store.gstin}` : ''}. Powered by änshpäth</p>
      </main>
      <nav className="bottom-nav" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={l.icon} size={23} />
            {l.label}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Tab title, tab icon and "Add to home screen" all carry the store's own name and logo. */
function useBrowserIdentity(store?: Store) {
  const { name, slug, logoColor, logoUrl } = store ?? {};
  useEffect(() => {
    if (!slug || !name) return;
    const before = document.title;
    document.title = name;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', onColor(logoColor!) === '#ffffff' ? logoColor! : '#ffffff');
    const icon = link(logoUrl) ?? `${API}/public/store/${slug}/icon.svg`;
    document.querySelectorAll<HTMLLinkElement>('link[rel=icon], link[rel=apple-touch-icon]').forEach((l) => { l.removeAttribute('type'); l.removeAttribute('sizes'); l.href = icon; });
    let m = document.querySelector<HTMLLinkElement>('link[rel=manifest]');
    if (!m) { m = document.createElement('link'); m.rel = 'manifest'; document.head.append(m); }
    m.href = `${API}/public/store/${slug}/manifest`;
    return () => { document.title = before; };
  }, [name, slug, logoColor, logoUrl]);
}
