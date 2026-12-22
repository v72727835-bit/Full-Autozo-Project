import { Link } from 'react-router-dom';
import { dateTime, inr, isDone, stepLabel, toneForOrder } from '../../lib';
import { canSee, moneySummary, useOwner } from '../../services/owner';
import { Icon } from '../../components/Icon';
import { Badge, Card, PageHeader, Stat } from '../../components/ui';

const WHERE: Record<string, string> = { profile: 'branding', items: 'catalogue', tax: 'payments', kyc: 'setup', bank: 'bank', payment: 'payments' };

export function OwnerDashboardPage() {
  const db = useOwner();
  const { store, orders } = db;
  const base = `/owner/${store.slug}`;
  const m = moneySummary(orders);
  const open = orders.filter((o) => !isDone(o));
  const left = store.checklist.filter((c) => !c.ok);
  const low = db.catalog.filter((i) => i.active && i.kind === 'product' && (i.stock ?? 0) <= 3);
  return (
    <>
      <PageHeader title={`Namaste, ${db.me.name.split(' ')[0]}`} sub={`${store.name}, ${store.city}`} actions={canSee(db, 'orders') && open.length > 0 && <Link className="btn primary" to={`${base}/orders`}>{open.length} open order{open.length === 1 ? '' : 's'}</Link>} />
      {canSee(db, 'setup') && store.status !== 'Live' && (
        <div className="banner warn">
          <span className="grow">{store.status === 'Setup' ? (left.length ? `${left.length} step${left.length === 1 ? '' : 's'} left before we can check your store.` : 'Everything is filled in. Send your store for approval.') : store.status === 'Review' ? 'Our team is checking your papers. You get a message when the store is live.' : store.reviewNote ? `Your store is paused: ${store.reviewNote}` : 'Your store is paused. Customers cannot order.'}{store.status === 'Setup' && store.reviewNote ? ` Note from our team: ${store.reviewNote}` : ''}</span>
          <Link className="btn ghost" to={`${base}/setup`}>Open setup</Link>
        </div>
      )}
      {canSee(db, 'orders') && (
        <div className="stats">
          <Stat label="Open orders" value={m.open} />
          {canSee(db, 'money') && <><Stat label="Paid online" value={inr(m.online)} /><Stat label="Cash collected" value={inr(m.cash)} /><Stat label="GST on these bills" value={inr(m.tax)} /></>}
          <Stat label="All orders" value={m.count} />
        </div>
      )}
      <div className="grid-2">
        {canSee(db, 'orders') && (
          <Card title="Latest orders" actions={<Link className="link small" to={`${base}/orders`}>All orders</Link>}>
            {orders.length === 0 ? <div className="empty">Your first order will show here.</div> : (
              <ul className="todo">
                {orders.slice(0, 6).map((o) => (
                  <li key={o.id}>
                    <Link to={`${base}/orders?open=${o.id}`}>
                      <span><strong>#{o.id}</strong> <span className="small muted">{o.customer.name}, {dateTime(o.createdAt)}</span><br /><span className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</span></span>
                      <span className="right">{o.payment === 'online' && !o.paid && !o.cancelled ? <Badge value="Pending" label="Not paid" /> : <Badge value={stepLabel(o)} tone={toneForOrder(o)} />}<br /><span className="small">{inr(o.total)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {canSee(db, 'setup') && store.status !== 'Live' ? (
          <Card title="Before you go live">
            <ul className="todo">
              {store.checklist.map((c) => (
                <li key={c.key}><Link to={`${base}/${WHERE[c.key] ?? 'setup'}`}><span className="row gap"><span className={c.ok ? 'success' : 'countdown'}><Icon name={c.ok ? 'check' : 'warning'} bold /></span><strong>{c.label}</strong></span><Icon name="next" size={16} /></Link></li>
              ))}
            </ul>
          </Card>
        ) : canSee(db, 'items') && (
          <Card title="Running low" actions={<Link className="link small" to={`${base}/catalogue`}>All items</Link>}>
            {!low.length ? <div className="empty">No item is about to finish.</div> : (
              <ul className="todo">{low.slice(0, 6).map((i) => <li key={i.id}><Link to={`${base}/catalogue?q=${encodeURIComponent(i.name)}`}><span><strong>{i.name}</strong> <span className="small muted">{i.brand}</span></span><span className={i.stock ? 'countdown' : 'error'}>{i.stock ? `${i.stock} left` : 'Finished'}</span></Link></li>)}</ul>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
