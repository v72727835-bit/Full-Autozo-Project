import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';

export function Layout() {
  const { admin, logout } = useAuth();
  const db = useDb();
  const counts = {
    partners: db.partners.filter((p) => p.verification === 'Pending').length,
    riders: db.riders.filter((r) => r.verification === 'Pending').length,
    complaints: db.complaints.filter((c) => c.status !== 'Resolved').length,
    inbox: db.inbox.filter((m) => !m.read).length,
    settlements: db.settlements.filter((s) => s.status === 'Pending').length,
  };
  const groups: { title: string; links: { to: string; label: string; icon: string; badge?: number }[] }[] = [
    { title: 'Overview', links: [{ to: '/', label: 'Dashboard', icon: '◧' }] },
    {
      title: 'People',
      links: [
        { to: '/customers', label: 'Customers', icon: '☺' },
        { to: '/partners', label: 'Business Partners', icon: '◆', badge: counts.partners },
        { to: '/riders', label: 'Riders', icon: '➤', badge: counts.riders },
      ],
    },
    {
      title: 'Operations',
      links: [
        { to: '/inquiries', label: 'Inquiries & Quotes', icon: '?' },
        { to: '/orders', label: 'Orders & Bookings', icon: '▤' },
        { to: '/complaints', label: 'Complaints', icon: '!', badge: counts.complaints },
        { to: '/notifications', label: 'Notifications', icon: '✉', badge: counts.inbox },
      ],
    },
    {
      title: 'Money',
      links: [
        { to: '/payments', label: 'Payments', icon: '₹' },
        { to: '/settlements', label: 'Settlements', icon: '⇄', badge: counts.settlements },
      ],
    },
    {
      title: 'Setup',
      links: [
        { to: '/vehicles', label: 'Vehicle Master', icon: '🚗' },
        { to: '/categories', label: 'Categories & Status', icon: '▦' },
        { to: '/white-label', label: 'White Label', icon: '◎' },
        { to: '/settings', label: 'Settings', icon: '⚙' },
      ],
    },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">A</span>
          <div>
            <strong>AUTOZO</strong>
            <span className="small muted">Super Admin</span>
          </div>
        </div>
        <nav>
          {groups.map((g) => (
            <div key={g.title} className="nav-group">
              <span className="nav-title">{g.title}</span>
              {g.links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  <span className="nav-icon">{l.icon}</span>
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
          {USE_MOCK && <span className="badge badge-amber">Demo data</span>}
          <div className="grow" />
          <div className="admin-chip">
            <span className="avatar">{admin?.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{admin?.name}</strong>
              <span className="small muted">{admin?.email}</span>
            </div>
          </div>
          <button className="btn ghost" onClick={logout}>Log out</button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
