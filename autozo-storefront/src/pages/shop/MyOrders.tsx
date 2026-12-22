import { Link, useNavigate } from 'react-router-dom';
import { dateTime, inr, stepLabel, timeAgo, toneForOrder } from '../../lib';
import { sendOtp, useShop, verifyOtp } from '../../services/shop';
import { OtpLogin } from '../../components/OtpLogin';
import { Badge, Card, PageHeader } from '../../components/ui';

export function MyOrdersPage() {
  const { shop, store, customer, orders, alerts } = useShop();
  const nav = useNavigate();
  const base = `/s/${store.slug}`;
  if (!customer) {
    return (
      <>
        <PageHeader title="My orders" />
        <Card title="Log in with your mobile number" className="narrow"><OtpLogin send={(p) => sendOtp(shop, p)} verify={(p, c) => verifyOtp(shop, p, c)} /></Card>
      </>
    );
  }
  const news = alerts.filter((a) => !a.read);
  const read = (id?: string) => shop.live.send('markAlertRead', { id }, (d) => { d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }); });
  return (
    <>
      <PageHeader title="My orders" sub={`${customer.name ? `${customer.name}, ` : ''}${customer.phone}`} actions={<button className="btn ghost" onClick={shop.live.logout}>Log out</button>} />
      {news.length > 0 && (
        <Card title="New for you" actions={<button className="btn ghost small" onClick={() => void read()}>Mark all read</button>}>
          <div className="list-pane">
            {news.slice(0, 8).map((a) => (
              <button key={a.id} className="inbox-item unread" onClick={() => { void read(a.id); if (a.orderId) nav(`${base}/orders/${a.orderId}`); }}>
                <div className="row"><strong className="ellipsis">{a.title}</strong><span className="small muted">{timeAgo(a.at)}</span></div>
                <span className="small muted">{a.body}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
      {orders.length === 0 ? <Card><div className="empty">No orders yet. <Link className="link" to={base}>Shop {store.name}</Link></div></Card> : (
        <div className="cards">
          {orders.map((o) => (
            <Link key={o.id} to={`${base}/orders/${o.id}`} className="item-card">
              <div className="row between">
                <strong>#{o.id}</strong>
                {o.payUrl || (o.payment === 'online' && !o.paid && !o.cancelled) ? <Badge value="Pending" label="Payment pending" /> : <Badge value={stepLabel(o)} tone={toneForOrder(o)} />}
              </div>
              <div className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</div>
              <div className="row between small muted"><span>{dateTime(o.createdAt)}</span><strong>{inr(o.total)}</strong></div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
