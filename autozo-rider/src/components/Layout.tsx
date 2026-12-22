import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { USE_MOCK } from '../services/api';
import { isActive, logout, setOnline, visibleOffers } from '../services/rider.service';
import { Toggle } from './ui';

export function Layout() {
  const db = useDb();
  const nav = useNavigate();
  const r = db.rider!;
  const verified = r.verification === 'Verified';
  const counts = {
    jobs: visibleOffers(db).length + db.jobs.filter(isActive).length,
    messages: db.alerts.filter((a) => !a.read).length + db.conversations.reduce((s, c) => s + c.unread, 0),
    earnings: db.settlements.filter((s) => s.status === 'Pending').length,
  };
  const links: { to: string; label: string; short: string; icon: string; badge?: number }[] = [
    { to: '/', label: 'Home', short: 'Home', icon: '◧' },
    { to: '/jobs', label: 'Delivery jobs', short: 'Jobs', icon: '➤', badge: counts.jobs },
    { to: '/earnings', label: 'Earnings & payouts', short: 'Earnings', icon: '₹', badge: counts.earnings },
    { to: '/messages', label: 'Messages & alerts', short: 'Messages', icon: '✉', badge: counts.messages },
    { to: '/profile', label: 'My profile', short: 'Profile', icon: '☺' },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">A</span>
          <div>
            <strong>AUTOZO</strong>
            <span className="small muted">Rider</span>
          </div>
        </div>
        <nav>
          <div className="nav-group">
            <span className="nav-title">Rider</span>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive: a }) => (a ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon">{l.icon}</span>
                <span className="grow">{l.label}</span>
                {!!l.badge && <span className="nav-badge">{l.badge}</span>}
              </NavLink>
            ))}
          </div>
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="online-pill">
            <span className={`online-dot ${r.online && verified ? 'on' : ''}`} />
            <Toggle checked={r.online && verified} onChange={(v) => verified && setOnline(v)} label={!verified ? 'Waiting for approval' : r.online ? 'Online' : 'Offline'} />
          </div>
          {USE_MOCK && <span className="badge badge-amber hide-sm">Demo data</span>}
          <div className="grow" />
          <button className="icon-btn" onClick={() => nav('/messages')} aria-label="Alerts">
            🔔{counts.messages > 0 && <span className="dot-badge">{counts.messages}</span>}
          </button>
          <div className="admin-chip">
            <span className="avatar">{r.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{r.name}</strong>
              <span className="small muted">{r.vehicle.plate} · {r.id}</span>
            </div>
          </div>
          <button className="btn ghost hide-sm" onClick={() => { logout(); nav('/login'); }}>Log out</button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive: a }) => (a ? 'active' : '')}>
            <span className="ni">{l.icon}</span>
            {l.short}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
