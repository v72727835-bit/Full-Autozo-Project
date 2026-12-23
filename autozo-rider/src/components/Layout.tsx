import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { isActive, logout, setOnline, useShareLocation, visibleOffers } from '../services/rider.service';
import { Toggle } from './ui';
import { Icon, IconName } from './Icon';
import logo from '../assets/logo.png';

export function Layout() {
  const db = useDb();
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  const r = db.rider!;
  const verified = r.verification === 'Verified';
  const sharing = useShareLocation(verified && (r.online || db.jobs.some(isActive)));
  const counts = {
    jobs: visibleOffers(db).length + db.jobs.filter(isActive).length,
    messages: db.alerts.filter((a) => !a.read).length + db.conversations.reduce((s, c) => s + c.unread, 0),
    earnings: db.settlements.filter((s) => s.status === 'Pending').length,
  };
  const links: { to: string; label: string; short: string; icon: IconName; badge?: number }[] = [
    { to: '/', label: 'Home', short: 'Home', icon: 'home' },
    { to: '/jobs', label: 'Delivery jobs', short: 'Jobs', icon: 'jobs', badge: counts.jobs },
    { to: '/earnings', label: 'Earnings & payouts', short: 'Earnings', icon: 'earnings', badge: counts.earnings },
    { to: '/messages', label: 'Messages & alerts', short: 'Messages', icon: 'chat', badge: counts.messages },
    { to: '/profile', label: 'My profile', short: 'Profile', icon: 'customer' },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="änshpath Rider" />
          <span className="small muted">Rider</span>
        </div>
        <nav>
          <div className="nav-group">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive: a }) => (a ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon"><Icon name={l.icon} /></span>
                <span className="grow">{l.label}</span>
                {!!l.badge && <span className="nav-badge">{l.badge}</span>}
              </NavLink>
            ))}
          </div>
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="bar-title" id="bar-title" />
          <div className="online-pill">
            <Toggle checked={r.online && verified} onChange={(v) => verified && setOnline(v)} label={!verified ? 'Waiting for approval' : r.online ? 'Online' : 'Offline'} />
          </div>
          {sharing === 'blocked' && <span className="badge badge-red hide-sm">Location is off</span>}
          <button className="icon-btn" onClick={() => nav('/messages')} aria-label="Alerts">
            <Icon name="bell" size={22} />{counts.messages > 0 && <span className="dot-badge">{counts.messages}</span>}
          </button>
          <div className="admin-chip">
            <span className="avatar">{r.name.slice(0, 1)}</span>
            <div>
              <strong className="small">{r.name}</strong>
              <span className="small muted">{r.vehicle.plate}, {r.id}</span>
            </div>
          </div>
          <button className="btn ghost small hide-sm" onClick={() => { logout(); nav('/login'); }}>Log out</button>
        </header>
        <main className="content">
          {sharing === 'blocked' && <div className="banner warn show-sm">Location is off. Turn it on for this site in your browser, so shops and customers can see where you are.</div>}
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive: a }) => (a ? 'active' : '')}>
            <Icon name={l.icon} size={23} />
            {l.short}
            {!!l.badge && <span className="nb">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
