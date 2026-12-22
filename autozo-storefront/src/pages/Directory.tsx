import { Link } from 'react-router-dom';
import { brandVars } from '../lib';
import { categoryName, useMaster, useStores, useStoresState } from '../services/master';
import { Logo } from '../components/Logo';
import { Empty } from '../components/ui';
import logo from '../assets/logo.png';

/** The main address: every live store, and the way in for a business that wants its own. */
export function DirectoryPage() {
  const stores = useStores();
  const state = useStoresState();
  const { settings } = useMaster();
  return (
    <div className="sf">
      <header className="dir-top">
        <div>
          <img className="brand-logo" src={logo} alt="änshpäth" />
          <Link className="btn dir-login" to="/owner/login">Owner login</Link>
        </div>
      </header>
      <main className="sf-body">
        <section className="dir-pitch">
          <div>
            <h1>Your auto business, on your own website</h1>
            <p>Your name, your logo, your own payment account and GST. Sell parts, book garage work and washing, or take RTO jobs {settings.minRadiusKm} to {settings.maxRadiusKm} km around you.</p>
          </div>
          <Link className="btn primary" to="/owner/login?new=1">Open your store</Link>
        </section>
        <h2>Shop from a store near you</h2>
        {state === 'loading' ? <Empty text="Loading stores…" /> : state ? <Empty text={state} /> : !stores.length ? <Empty text="The first stores are getting ready. Please come back soon." /> : (
          <div className="dir-grid">
            {stores.map((s) => (
              <Link key={s.id} to={`/s/${s.slug}`} className="dir-card" style={brandVars(s)}>
                <div className="band row gap">
                  <Logo store={s} />
                  <div className="grow"><strong>{s.name}</strong><div className="small">{s.city}</div></div>
                </div>
                <div className="inner">
                  <strong>{s.categories.map(categoryName).join(', ')}</strong>
                  {(s.tagline || s.specialist) && <div className="small muted">{s.tagline || s.specialist}</div>}
                  <div className="small muted">Serves {s.serviceRadiusKm} km, {s.items} item{s.items === 1 ? '' : 's'}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
