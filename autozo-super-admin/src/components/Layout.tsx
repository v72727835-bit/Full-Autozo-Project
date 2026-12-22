import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';
import { Icon, IconName } from './Icon';
import logo from '../assets/logo.png';

export function Layout() {
  const { admin, logout } = useAuth();
  const db = useDb();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    setMenu(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    document.body.classList.add('locked');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('locked');
    };
  }, [menu]);
  const counts = {
    partners: db.partners.filter((p) => p.verification === 'Pending').length,
    riders: db.riders.filter((r) => r.verification === 'Pending').length,
    complaints: db.complaints.filter((c) => c.status !== 'Resolved').length,
    inbox: db.inbox.filter((m) => !m.read).length,
    settlements: db.settlements.filter((s) => s.status === 'Pending').length,
  };
  const groups: { title: string; links: { to: string; label: string; icon: IconName; badge?: number }[] }[] = [
    { title: 'Overview', links: [{ to: '/', label: 'Dashboard', icon: 'home' }] },
    {
      title: 'People',
      links: [
        { to: '/customers', label: 'Customers', icon: 'people' },
        { to: '/partners', label: 'Business partners', icon: 'store', badge: counts.partners },
        { to: '/riders', label: 'Riders', icon: 'rider', badge: counts.riders },
      ],
    },
    {
      title: 'Operations',
      links: [
        { to: '/inquiries', label: 'Inquiries & quotes', icon: 'quote' },
        { to: '/orders', label: 'Orders & bookings', icon: 'orders' },
        { to: '/complaints', label: 'Complaints', icon: 'complaint', badge: counts.complaints },
        { to: '/notifications', label: 'Notifications', icon: 'mail', badge: counts.inbox },
      ],
    },
    {
      title: 'Money',
      links: [
        { to: '/payments', label: 'Payments', icon: 'payment' },
        { to: '/settlements', label: 'Settlements', icon: 'settle', badge: counts.settlements },
      ],
    },
    {
      title: 'Setup',
      links: [
        { to: '/vehicles', label: 'Vehicle list', icon: 'car' },
        { to: '/categories', label: 'Categories & status', icon: 'path' },
        { to: '/white-label', label: 'White label', icon: 'business' },
        { to: '/settings', label: 'Settings', icon: 'settings' },
      ],
    },
  ];
  return (
    <div className={menu ? 'shell menu-open' : 'shell'}>
      {menu && <button className="menu-shade" onClick={() => setMenu(false)} aria-label="Close menu" />}
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="änshpäth" />
          <span className="small muted">Super Admin</span>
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
          <button className="icon-btn menu-btn" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}><Icon name="menu" size={24} /></button>
          {USE_MOCK && <span className="badge badge-amber">Demo data</span>}
          <div className="grow" />
          <div className="admin-chip">
            <span className="avatar">{admin?.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{admin?.name}</strong>
              <span className="small muted">{admin?.email}</span>
            </div>
          </div>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
