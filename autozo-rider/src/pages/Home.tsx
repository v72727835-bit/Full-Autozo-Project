import { Link } from 'react-router-dom';
import { useDb } from '../services/db';
import { demoApprove, isActive, setOnline, visibleOffers } from '../services/rider.service';
import { inr, isToday, NEXT_ACTION, ORDER_SEES, STEP_LABEL } from '../lib';
import { Badge, Card, Empty, PageHeader, Stat } from '../components/ui';
import { JobCard, Route } from '../components/JobCard';

export function HomePage() {
  const db = useDb();
  const r = db.rider!;
  const verified = r.verification === 'Verified';
  const active = db.jobs.find(isActive);
  const offers = visibleOffers(db);
  const outside = db.jobs.filter((j) => j.status === 'Offered' && j.toPickupKm > r.serviceRadiusKm).length;
  const today = db.jobs.filter((j) => j.status === 'Delivered' && j.deliveredAt && isToday(j.deliveredAt));
  const pending = db.settlements.filter((s) => s.status === 'Pending').reduce((s, x) => s + x.amount, 0);
  const missingDocs = r.documents.filter((d) => d.required && (d.status === 'Missing' || d.status === 'Rejected'));
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHeader title={`${greet}, ${r.name.split(' ')[0]}`} sub={`${r.vehicle.type} · ${r.vehicle.model} · ${r.vehicle.plate} · ${r.serviceRadiusKm} km from ${r.baseArea}`} />

      {r.verification === 'Pending' && (
        <div className="banner warn">
          <span className="grow">Autozo is checking your documents. Delivery jobs start once you are verified.</span>
          <button className="btn ghost small" onClick={demoApprove}>Demo: approve as admin</button>
        </div>
      )}
      {r.verification === 'Rejected' && <div className="banner danger">Your registration was not approved. Check My profile for the documents to upload again.</div>}
      {missingDocs.length > 0 && <div className="banner danger"><span className="grow">Missing: {missingDocs.map((d) => d.name).join(', ')}.</span><Link className="btn ghost small" to="/profile">Upload</Link></div>}
      {verified && !r.online && (
        <div className="banner warn"><span className="grow">You are offline, so you won't get new jobs.</span><button className="btn primary small" onClick={() => setOnline(true)}>Go online</button></div>
      )}

      {active && (
        <Card title="Your delivery now" className="active-job" actions={<Badge value={active.status} label={STEP_LABEL[active.status]} />}>
          <div className="stack">
          <div className="row between wrap">
            <span><strong>{active.id}</strong> <span className="small muted">for order {active.orderId}</span></span>
            <span className="fee">{inr(active.fee)}</span>
          </div>
          <span>{active.items.map((i) => i.name).join(', ')}</span>
          <Route j={active} />
          <span className="small muted">Customer and shop see: {ORDER_SEES[active.status]}</span>
          <Link className="btn primary block big-action" to={`/jobs/${active.id}`}>{NEXT_ACTION[active.status as never] ?? 'Open'} ›</Link>
          </div>
        </Card>
      )}

      <div className="stats">
        <Stat label="New jobs" value={offers.length} hint={!verified ? 'after approval' : !r.online ? 'go online to see' : outside ? `${outside} more outside ${r.serviceRadiusKm} km` : 'inside your area'} tone="mint" />
        <Stat label="Delivered today" value={today.length} hint={`${today.reduce((s, j) => s + j.tripKm, 0).toFixed(1)} km ridden`} tone="violet" />
        <Stat label="Earned today" value={inr(today.reduce((s, j) => s + j.fee, 0))} hint={`payout pending ${inr(pending)}`} tone="amber" />
        <Stat label="Rating" value={r.ratingCount ? `★ ${r.rating}` : '—'} hint={r.ratingCount ? `${r.ratingCount} ratings` : 'no ratings yet'} tone="blue" />
      </div>

      <Card title="New jobs near you" actions={<Link className="link small" to="/jobs">See all</Link>}>
        {!offers.length && <Empty text={!verified ? 'Jobs start after approval.' : !r.online ? 'Go online to get jobs.' : 'No new jobs right now. Stay online.'} />}
        {active && offers.length > 0 && <p className="small muted">Finish your current delivery to take the next one.</p>}
        <div className="cards">
          {offers.slice(0, 3).map((j) => <JobCard key={j.id} j={j} offer />)}
        </div>
      </Card>
    </>
  );
}
