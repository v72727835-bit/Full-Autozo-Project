import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { canSee, logout, useDb } from '../services/admin';
import type { Section } from '../types';
import { Icon, IconName } from './Icon';
import logo from '../assets/logo.png';

export function Layout() {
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
  type NavItem = { to: string; label: string; icon: IconName; need?: Section; badge?: number };
  const groups: { title: string; links: NavItem[] }[] = [
    { title: 'Overview', links: [{ to: '/', label: 'Dashboard', icon: 'home' }, { to: '/reports', label: 'Reports', icon: 'reports', need: 'orders' }] },
    {
      title: 'People',
      links: [
        { to: '/customers', label: 'Customers', icon: 'people', need: 'people' },
        { to: '/partners', label: 'Business partners', icon: 'store', need: 'people', badge: db.partners.filter((p) => p.verification === 'Pending' || p.pendingCategories.length).length },
        { to: '/riders', label: 'Riders', icon: 'rider', need: 'people', badge: db.riders.filter((r) => r.verification === 'Pending').length },
      ],
    },
    {
      title: 'Operations',
      links: [
        { to: '/inquiries', label: 'Inquiries & quotes', icon: 'quote', need: 'orders' },
        { to: '/orders', label: 'Orders & bookings', icon: 'orders', need: 'orders' },
        { to: '/complaints', label: 'Complaints', icon: 'complaint', need: 'support', badge: db.complaints.filter((c) => c.status !== 'Resolved').length },
        { to: '/notifications', label: 'Messages', icon: 'mail', badge: db.inbox.filter((m) => !m.read).length + db.alerts.filter((a) => !a.read).length },
      ],
    },
    {
      title: 'Money',
      links: [
        { to: '/payments', label: 'Payments', icon: 'payment', need: 'money' },
        { to: '/refunds', label: 'Refunds', icon: 'refund', need: 'money', badge: db.refunds.filter((r) => r.status === 'Requested' || r.status === 'Failed').length },
        { to: '/settlements', label: 'Settlements', icon: 'settle', need: 'money', badge: db.settlements.filter((s) => s.status === 'Pending' && s.amount > 0 && s.dueOn <= new Date().toISOString()).length },
        { to: '/dues', label: 'Store dues', icon: 'due', need: 'money' },
      ],
    },
    {
      title: 'White label',
      links: [
        { to: '/white-label', label: 'Stores', icon: 'business', need: 'stores', badge: db.whiteLabels.filter((w) => w.status === 'Review').length },
        { to: '/plans', label: 'Plans', icon: 'plan', need: 'stores' },
      ],
    },
    {
      title: 'Setup',
      links: [
        { to: '/vehicles', label: 'Vehicle list', icon: 'car', need: 'master' },
        { to: '/categories', label: 'Categories & status', icon: 'path', need: 'master' },
        { to: '/integrations', label: 'Connections', icon: 'plug', need: 'settings' },
        { to: '/team', label: 'Team & activity', icon: 'team', need: 'staff' },
        { to: '/settings', label: 'Settings', icon: 'settings', need: 'settings' },
      ],
    },
  ];
  const shown = groups.map((g) => ({ ...g, links: g.links.filter((l) => !l.need || canSee(db, l.need)) })).filter((g) => g.links.length);
  const role = db.roles.find((r) => r.id === db.me.role)?.name ?? '';
  return (
    <div className={menu ? 'shell menu-open' : 'shell'}>
      {menu && <button className="menu-shade" onClick={() => setMenu(false)} aria-label="Close menu" />}
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="änshpäth" />
          <span className="small muted">Super Admin</span>
        </div>
        <nav>
          {shown.map((g) => (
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
          <div className="bar-title" id="bar-title" />
          {db.settings.maintenanceMode && <span className="badge badge-amber">Maintenance is on</span>}
          <div className="admin-chip">
            <span className="avatar">{db.me.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong className="small">{db.me.name}</strong>
              <span className="small muted">{role}</span>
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
