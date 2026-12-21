import { Link, useParams } from 'react-router-dom';
import { dateTime, inr, stepLabel, toneForOrder } from '../../lib';
import { useDb } from '../../services/db';
import { storeBySlug, visitOf } from '../../services/store.service';
import { Badge, Card, PageHeader } from '../../components/ui';

export function MyOrdersPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const v = visitOf(db, store.id);
  const base = `/s/${store.slug}`;
  if (!v.customer) {
    return (
      <>
        <PageHeader title="My orders" />
        <Card><div className="empty">Log in from the <Link className="link" to={`${base}/cart`}>cart</Link> to see your orders.</div></Card>
      </>
    );
  }
  const orders = db.orders.filter((o) => o.storeId === store.id && o.customer.phone === v.customer!.phone);
  return (
    <>
      <PageHeader title="My orders" sub={`${v.customer.name} · ${v.customer.phone}`} />
      {orders.length === 0 ? <Card><div className="empty">No orders yet.</div></Card> : (
        <div className="cards">
          {orders.map((o) => (
            <Link key={o.id} to={`${base}/orders/${o.id}`} className="item-card">
              <div className="row between">
                <strong>#{o.id}</strong>
                <Badge value={stepLabel(o)} tone={toneForOrder(o)} />
              </div>
              <div className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</div>
              <div className="row between small muted">
                <span>{dateTime(o.createdAt)}</span>
                <strong style={{ color: 'var(--text)' }}>{inr(o.total)}</strong>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
