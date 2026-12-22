import { Link } from 'react-router-dom';
import { Badge, Card, PageHeader, Stat } from '../components/ui';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { dateTime, inr, STATUS_LABEL } from '../lib';
import { ORDER_FLOW, OrderStatus } from '../types';

export function DashboardPage() {
  const db = useDb();
  const live = db.orders.filter((o) => !['Completed', 'Closed', 'Cancelled'].includes(o.status));
  const gmv = db.payments.filter((p) => p.status === 'Success').reduce((s, p) => s + p.amount, 0);
  const pendingSettle = db.settlements.filter((s) => s.status === 'Pending').reduce((s, x) => s + x.amount, 0);
  const openInq = db.inquiries.filter((i) => i.status === 'Sent' || i.status === 'Quoted').length;

  const statuses: OrderStatus[] = [...ORDER_FLOW, 'Cancelled'];
  const byStatus = statuses.map((s) => ({ s, n: db.orders.filter((o) => o.status === s).length }));
  const maxS = Math.max(...byStatus.map((x) => x.n), 1);

  const byCat = db.categories
    .map((c) => ({ c, n: db.orders.filter((o) => o.categoryId === c.id).length, amt: db.orders.filter((o) => o.categoryId === c.id && o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const maxC = Math.max(...byCat.map((x) => x.n), 1);

  const todo = [
    { label: 'Partners waiting for verification', n: db.partners.filter((p) => p.verification === 'Pending').length, to: '/partners' },
    { label: 'Riders waiting for verification', n: db.riders.filter((r) => r.verification === 'Pending').length, to: '/riders' },
    { label: 'Open complaints', n: db.complaints.filter((c) => c.status !== 'Resolved').length, to: '/complaints' },
    { label: 'Unread messages', n: db.inbox.filter((m) => !m.read).length, to: '/notifications' },
    { label: 'Payouts to settle', n: db.settlements.filter((s) => s.status === 'Pending').length, to: '/settlements' },
    { label: 'White label setups not finished', n: db.whiteLabels.filter((w) => w.status === 'Setup').length, to: '/white-label' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" sub="What is happening across the platform, and what is waiting for you" />
      <div className="stats">
        <Stat label="Customers" value={db.customers.length} hint={`${db.customers.filter((c) => c.status === 'Blocked').length} blocked`} />
        <Stat label="Business partners" value={db.partners.length} hint={`${db.partners.filter((p) => p.verification === 'Verified').length} verified`} tone="green" />
        <Stat label="Riders" value={db.riders.length} hint={`${db.riders.filter((r) => r.status !== 'Offline').length} online now`} tone="blue" />
        <Stat label="Live orders" value={live.length} hint={`${openInq} inquiries waiting`} tone="amber" />
        <Stat label="Payments received" value={inr(gmv)} hint={`${db.payments.filter((p) => p.status === 'Success').length} payments`} tone="green" />
        <Stat label="Payouts pending" value={inr(pendingSettle)} hint="partners + riders" tone="red" />
      </div>

      <div className="grid-2">
        <Card title="Needs your action">
          <ul className="todo">
            {todo.map((t) => (
              <li key={t.label}>
                <Link to={t.to}>
                  <span>{t.label}</span>
                  <span className={t.n ? 'todo-n' : 'todo-n none'}>{t.n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Orders by status">
          <div className="bars">
            {byStatus.map((x) => (
              <div key={x.s} className="bar-row">
                <span className="bar-label">{STATUS_LABEL[x.s]}</span>
                <span className="bar"><span style={{ width: `${(x.n / maxS) * 100}%` }} className={`bar-fill ${x.s === 'Cancelled' ? 'fill-red' : ''}`} /></span>
                <span className="bar-n">{x.n}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Orders by category">
          <div className="bars">
            {byCat.map((x) => (
              <div key={x.c.id} className="bar-row">
                <span className="bar-label">{x.c.name}</span>
                <span className="bar"><span style={{ width: `${(x.n / maxC) * 100}%` }} className="bar-fill" /></span>
                <span className="bar-n">{x.n} <span className="muted">{inr(x.amt)}</span></span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Latest orders" actions={<Link to="/orders" className="link small">See all</Link>}>
          <div className="table-wrap"><table className="table compact">
            <tbody>
              {db.orders.slice(0, 7).map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.id}</strong><div className="small muted">{categoryName(o.categoryId)}</div></td>
                  <td>{o.customerName}<div className="small muted">{dateTime(o.createdAt)}</div></td>
                  <td className="num">{inr(o.total)}</td>
                  <td><Badge value={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </Card>
      </div>
    </>
  );
}
