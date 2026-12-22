import { Link } from 'react-router-dom';
import { brandVars } from '../lib';
import { CATEGORY_NAME } from '../mocks/data';
import { resetDemo, useDb } from '../services/db';
import { itemsFor } from '../services/store.service';
import { Logo } from '../components/Logo';
import { Badge, PageHeader } from '../components/ui';
import logo from '../assets/logo.png';

/** Demo only: every white label store in one list. A live build is locked to one store with VITE_STORE_SLUG. */
export function DirectoryPage() {
  const db = useDb();
  return (
    <div className="sf">
      <header className="dir-top">
        <div>
          <img className="brand-logo" src={logo} alt="änshpäth" />
          <span className="small">White Label storefront, demo</span>
        </div>
      </header>
      <main className="sf-body">
        <PageHeader
          title="White label stores"
          sub="Each business gets its own store with its own logo, payment gateway, tax and delivery area. Open a store as a customer, or open its owner panel."
          actions={<button className="btn ghost" onClick={() => { if (confirm('Put all demo data back?')) resetDemo(); }}>Reset demo</button>}
        />
        <div className="notice">Demo login: customers and owners use OTP <code>123456</code>. Customer demo number <code>9876543210</code>. Each owner's number is on its card.</div>
        <div className="dir-grid">
          {db.stores.map((s) => (
            <article key={s.id} className="dir-card" style={brandVars(s)}>
              <div className="band row gap">
                <Logo store={s} />
                  <div className="grow">
                  <strong>{s.name}</strong>
                  <div className="small">{s.city}</div>
                </div>
              </div>
              <div className="inner">
                <div className="row between gap">
                  <strong>{s.categories.map((c) => CATEGORY_NAME[c]).join(', ')}</strong>
                  <Badge value={s.status} />
                </div>
                <div className="small muted">{s.tagline}</div>
                <div className="facts small">
                  <div><span className="muted">Payment gateway</span><strong>{s.gateway}{s.gatewayConnected ? '' : ' (not connected)'}</strong></div>
                  <div><span className="muted">Tax</span><strong>GST {s.taxPercent}%</strong></div>
                  <div><span className="muted">Delivery area</span><strong>{s.serviceRadiusKm} km</strong></div>
                  <div><span className="muted">Rider paid by</span><strong>{s.riderPayment === 'business' ? 'Store' : 'Autozo'}</strong></div>
                </div>
                <div className="small muted">{itemsFor(db, s.id).length} items. Owner {s.owner}, {s.ownerPhone}</div>
                <div className="row gap">
                  <Link className="btn primary grow" to={`/s/${s.slug}`}>Open store</Link>
                  <Link className="btn ghost" to={`/owner/${s.slug}`}>Owner panel</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
