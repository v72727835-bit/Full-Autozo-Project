import { Link } from 'react-router-dom';
import { useDb } from '../services/db';
import { demoApprove, nextStatus, setOnline } from '../services/partner.service';
import { categoryName } from '../mocks/data';
import { EXTRA_STEP, inr, NEXT_ACTION, kindOf, statusLabel, timeAgo, timeLeft } from '../lib';
import { Icon } from '../components/Icon';
import { Badge, Card, Empty, PageHeader, Stat, VehicleLine } from '../components/ui';

export function DashboardPage() {
  const db = useDb();
  const p = db.partner!;
  const verified = p.verification === 'Verified';
  const newLeads = db.leads.filter((l) => l.status === 'New').sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || (a.expiresAt < b.expiresAt ? -1 : 1));
  const active = db.orders.filter((o) => !['Completed', 'Closed', 'Cancelled'].includes(o.status));
  const toAct = active.filter((o) => nextStatus(o));
  const pending = db.settlements.filter((s) => s.status === 'Pending').reduce((s, x) => s + x.amount, 0);
  const openComplaints = db.complaints.filter((c) => c.status === 'Open');
  const missingDocs = p.documents.filter((d) => d.required && (d.status === 'Missing' || d.status === 'Rejected'));
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHeader title={`${greet}, ${p.owner.split(' ')[0]}`} sub={`${p.name}, ${p.categories.map(categoryName).join(', ')}, ${p.serviceRadiusKm} km area`} />

      {p.verification === 'Pending' && (
        <div className="banner warn">
          <span className="grow">Autozo is checking your documents. You can set up products and services now; new requests start once you are verified.</span>
          <button className="btn ghost small" onClick={demoApprove}>Demo: approve as admin</button>
        </div>
      )}
      {p.verification === 'Rejected' && <div className="banner danger">Your registration was not approved. Check Business profile for the documents to upload again.</div>}
      {missingDocs.length > 0 && <div className="banner danger"><span className="grow">Missing: {missingDocs.map((d) => d.name).join(', ')}.</span><Link className="btn ghost small" to="/profile">Upload</Link></div>}
      {verified && !p.online && (
        <div className="banner warn"><span className="grow">You are offline, so customers near you can't send you requests.</span><button className="btn primary small" onClick={() => setOnline(true)}>Go online</button></div>
      )}

      <div className="stats">
        <Stat label="New requests" value={newLeads.length} hint={newLeads.some((l) => l.urgent) ? 'includes an emergency' : 'waiting for your quote'} tone={newLeads.some((l) => l.urgent) ? 'red' : 'mint'} />
        <Stat label="Active orders" value={active.length} hint={`${toAct.length} need your action`} tone="violet" />
        <Stat label="Payout pending" value={inr(pending)} hint={p.bank.autoUpdate ? `auto to ${p.bank.bank} ••${p.bank.accountLast4}` : 'auto update is off'} tone="amber" />
        <Stat label="Rating" value={p.ratingCount ? `★ ${p.rating}` : 'New'} hint={p.ratingCount ? `${p.ratingCount} reviews` : 'no reviews yet'} tone="blue" />
      </div>

      <div className="grid-2">
        <Card title="New requests" actions={<Link className="link small" to="/requests">See all</Link>}>
          {!newLeads.length && <Empty text={verified ? 'No new requests right now.' : 'Requests start after approval.'} />}
          <ul className="todo">
            {newLeads.slice(0, 5).map((l) => (
              <li key={l.id}>
                <Link to={`/requests?open=${l.id}`}>
                  <span className="stack" style={{ gap: 4 }}>
                    <span>{l.urgent && <><Badge value="SOS" tone="red" />{' '}</>}<strong>{l.items[0]}</strong>{l.items.length > 1 && <span className="muted"> +{l.items.length - 1}</span>}</span>
                    <VehicleLine v={l.vehicle} small />
                    <span className="small muted">{l.area}, {l.distanceKm} km, {timeAgo(l.createdAt)}</span>
                  </span>
                  <span className={`countdown ${l.urgent ? 'hot' : ''}`}>{timeLeft(l.expiresAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Orders that need you" actions={<Link className="link small" to="/orders">See all</Link>}>
          {!toAct.length && !openComplaints.length && <Empty text="Nothing waiting on you." />}
          <ul className="todo">
            {toAct.slice(0, 6).map((o) => (
              <li key={o.id}>
                <Link to={`/orders?open=${o.id}`}>
                  <span className="stack" style={{ gap: 4 }}>
                    <span><strong>{o.id}</strong> for {o.customerName}</span>
                    <span className="small muted">{o.items[0].name}, {inr(o.total)}</span>
                  </span>
                  <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                    <Badge value={o.status} label={statusLabel(o)} />
                    <span className="small link">{NEXT_ACTION[kindOf(o.categoryId, o)][o.status as never] ?? ''}<Icon name="next" size={14} bold /></span>
                  </span>
                </Link>
              </li>
            ))}
            {openComplaints.map((c) => (
              <li key={c.id}>
                <Link to="/complaints">
                  <span className="stack" style={{ gap: 4 }}>
                    <span><Badge value="Open" label="Complaint" /> <strong>{c.reason}</strong></span>
                    <span className="small muted">{c.customerName}, {c.orderId}</span>
                  </span>
                  <span className="small link">Reply<Icon name="next" size={14} bold /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Your categories and their steps">
        <div className="cards">
          {p.categories.map((c) => (
            <div key={c} className="mini-card">
              <strong>{categoryName(c)}</strong>
              <span className="small muted">{EXTRA_STEP[c] ?? 'Standard steps: accept, payment, work, done.'}</span>
            </div>
          ))}
        </div>
        {(p.pendingCategories ?? []).length > 0 && <p className="small muted">Waiting for approval: {p.pendingCategories!.map(categoryName).join(', ')}</p>}
      </Card>
    </>
  );
}
