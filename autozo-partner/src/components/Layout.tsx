import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';
import { logout, setOnline } from '../services/partner.service';
import { Toggle } from './ui';
import { Icon, IconName } from './Icon';
import logo from '../assets/logo.png';

export function Layout() {
  const db = useDb();
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  const p = db.partner!;
  const verified = p.verification === 'Verified';
  const counts = {
    requests: db.leads.filter((l) => l.status === 'New').length,
    orders: db.orders.filter((o) => ['Received', 'Paid', 'Processing', 'OutForDelivery'].includes(o.status) || (o.categoryId === 'towing' && o.status === 'Accepted')).length,
    messages: db.alerts.filter((a) => !a.read).length + db.conversations.reduce((s, c) => s + c.unread, 0),
    complaints: db.complaints.filter((c) => c.status === 'Open').length,
    earnings: db.settlements.filter((s) => s.status === 'Pending').length,
  };
  const groups: { title: string; links: { to: string; label: string; icon: IconName; badge?: number }[] }[] = [
    { title: 'Work', links: [
      { to: '/', label: 'Home', icon: 'home' },
      { to: '/requests', label: 'New requests', icon: 'requests', badge: counts.requests },
      { to: '/orders', label: 'Orders & bookings', icon: 'orders', badge: counts.orders },
      { to: '/catalog', label: 'Products & services', icon: 'items' },
    ] },
    { title: 'Talk', links: [
      { to: '/messages', label: 'Messages & alerts', icon: 'chat', badge: counts.messages },
      { to: '/complaints', label: 'Complaints', icon: 'complaint', badge: counts.complaints },
    ] },
    { title: 'Money & business', links: [
      { to: '/earnings', label: 'Earnings & payouts', icon: 'earnings', badge: counts.earnings },
      { to: '/profile', label: 'Business profile', icon: 'store' },
    ] },
  ];
  const bottom: { to: string; label: string; icon: IconName; badge?: number }[] = [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/requests', label: 'Requests', icon: 'requests', badge: counts.requests },
    { to: '/orders', label: 'Orders', icon: 'orders', badge: counts.orders },
    { to: '/messages', label: 'Messages', icon: 'chat', badge: counts.messages },
    { to: '/profile', label: 'More', icon: 'menu' },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="änshpäth Supplier" />
          <span className="small muted">Business Partner</span>
        </div>
        <nav>
          {groups.map((g) => (
            <div key={g.title} className="nav-group">
              <span className="nav-title">{g.title}</span>
              {g.links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  <span className="nav-icon"><Icon name={l.icon} /></span>
                  <span className="grow">{l.label}</span>
                  {!!l.badge && <span className="nav-badge">{l.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="online-pill">
            <Toggle checked={p.online && verified} onChange={(v) => verified && setOnline(v)} label={!verified ? 'Waiting for approval' : p.online ? 'Online' : 'Offline'} />
          </div>
          {USE_MOCK && <span className="badge badge-amber hide-sm">Demo data</span>}
          <div className="grow" />
          <button className="icon-btn" onClick={() => nav('/messages')} aria-label="Alerts">
            <Icon name="bell" size={22} />{counts.messages > 0 && <span className="dot-badge">{counts.messages}</span>}
          </button>
          <div className="admin-chip">
            <span className="avatar">{p.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{p.name}</strong>
              <span className="small muted">{p.owner}, {p.id}</span>
            </div>
          </div>
          <button className="btn ghost small hide-sm" onClick={() => { logout(); nav('/login'); }}>Log out</button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav">
        {bottom.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={l.icon} size={23} />
            {l.label}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
