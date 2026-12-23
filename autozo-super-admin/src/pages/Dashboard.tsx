import { Link } from 'react-router-dom';
import { Badge, Card, Empty, PageHeader, Stat } from '../components/ui';
import { canSee, categoryName, useDb } from '../services/admin';
import { dateTime, inr, many, STATUS_LABEL } from '../lib';
import { ORDER_FLOW, OrderStatus, Section } from '../types';

export function DashboardPage() {
  const db = useDb();
  const see = (s: Section) => canSee(db, s);
  const live = db.orders.filter((o) => !['Completed', 'Closed', 'Cancelled'].includes(o.status));
  const received = db.payments.filter((p) => p.status === 'Success');
  const pending = db.settlements.filter((s) => s.status === 'Pending' && s.amount > 0);
  const waiting = db.inquiries.filter((i) => i.status === 'Sent' || i.status === 'Quoted').length;
  const statuses: OrderStatus[] = [...ORDER_FLOW, 'Cancelled'];
  const byStatus = statuses.map((s) => ({ s, n: db.orders.filter((o) => o.status === s).length }));
  const max = Math.max(...byStatus.map((x) => x.n), 1);

  const todo: { label: string; n: number; to: string; need: Section }[] = [
    { label: 'Partners waiting for approval', n: db.partners.filter((p) => p.verification === 'Pending').length, to: '/partners', need: 'people' },
    { label: 'Partners asking for a new category', n: db.partners.filter((p) => p.pendingCategories.length).length, to: '/partners', need: 'people' },
    { label: 'Riders waiting for approval', n: db.riders.filter((r) => r.verification === 'Pending').length, to: '/riders', need: 'people' },
    { label: 'Stores waiting for approval', n: db.whiteLabels.filter((w) => w.status === 'Review').length, to: '/white-label', need: 'stores' },
    { label: 'Orders locked after wrong OTPs', n: live.filter((o) => o.otpLocked).length, to: '/orders', need: 'orders' },
    { label: 'Open complaints', n: db.complaints.filter((c) => c.status !== 'Resolved').length, to: '/complaints', need: 'support' },
    { label: 'Unread messages', n: db.inbox.filter((m) => !m.read).length, to: '/notifications', need: 'support' },
    { label: 'Refunds to decide', n: db.refunds.filter((r) => r.status === 'Requested' || r.status === 'Failed').length, to: '/refunds', need: 'money' },
    { label: 'Payouts to make', n: pending.length, to: '/settlements', need: 'money' },
  ];
  const i = db.integrations;
  const setup = [
    { label: 'Login OTP (Firebase)', ok: i.firebaseReady, to: '/integrations' }, { label: 'Online payments', ok: i.gatewayReady, to: '/integrations' }, { label: 'WhatsApp updates', ok: i.whatsappReady, to: '/integrations' },
    { label: 'Number plate search', ok: i.vehicleReady, to: '/integrations' }, { label: 'Support phone and email', ok: !!(db.settings.supportPhone && db.settings.supportEmail), to: '/settings' }, { label: 'Commission', ok: db.settings.commissionPercent > 0, to: '/settings' }, { label: 'White label plans', ok: db.plans.some((p) => p.active), to: '/plans' },
  ];
  return (
    <>
      <PageHeader title="Dashboard" sub="What is happening now, and what is waiting for you" />
      {see('settings') && setup.some((x) => !x.ok) && (
        <Card title="Finish the setup" actions={<span className="small muted">{setup.filter((x) => x.ok).length} of {setup.length} done</span>}>
          <ul className="todo">{setup.filter((x) => !x.ok).map((x) => <li key={x.label}><Link to={x.to}><span>{x.label}</span><Badge value="To do" tone="amber" /></Link></li>)}</ul>
        </Card>
      )}
      <div className="stats">
        {see('people') && <Stat label="Customers" value={db.customers.length} hint={`${db.customers.filter((c) => c.status === 'Blocked').length} blocked`} />}
        {see('people') && <Stat label="Business partners" value={db.partners.length} hint={`${db.partners.filter((p) => p.online).length} online now`} tone="green" />}
        {see('people') && <Stat label="Riders" value={db.riders.length} hint={`${db.riders.filter((r) => r.status !== 'Offline').length} online now`} tone="blue" />}
        {see('orders') && <Stat label="Live orders" value={live.length} hint={`${waiting} requests waiting`} tone="amber" />}
        {see('stores') && <Stat label="Stores live" value={db.whiteLabels.filter((w) => w.status === 'Live').length} hint={`${db.whiteLabels.length} in all`} />}
        {see('money') && <Stat label="Payments received" value={inr(received.reduce((s, p) => s + p.amount, 0))} hint={many(received.length, 'payment')} tone="green" />}
        {see('money') && <Stat label="Payouts to make" value={inr(pending.reduce((s, x) => s + x.amount, 0))} hint={many(pending.length, 'account')} tone="red" />}
      </div>
      <div className="grid-2">
        <Card title="Needs your action">
          <ul className="todo">{todo.filter((t) => see(t.need)).map((t) => <li key={t.label}><Link to={t.to}><span>{t.label}</span><span className={t.n ? 'todo-n' : 'todo-n none'}>{t.n}</span></Link></li>)}</ul>
        </Card>
        {see('orders') && (
          <Card title="Orders by status">
            <div className="bars">{byStatus.map((x) => <div key={x.s} className="bar-row"><span className="bar-label">{STATUS_LABEL[x.s]}</span><span className="bar"><span style={{ width: `${(x.n / max) * 100}%` }} className={`bar-fill ${x.s === 'Cancelled' ? 'fill-red' : ''}`} /></span><span className="bar-n">{x.n}</span></div>)}</div>
          </Card>
        )}
      </div>
      {see('orders') && (
        <Card title="Latest orders" actions={<Link to="/orders" className="link small">See all</Link>}>
          {!db.orders.length ? <Empty text="The first booking will show here." /> : (
            <div className="table-wrap"><table className="table compact"><tbody>
              {db.orders.slice(0, 7).map((o) => <tr key={o.id}><td><Link className="link" to={`/orders?open=${o.id}`}>{o.id}</Link><div className="small muted">{categoryName(o.categoryId)}</div></td><td>{o.customerName}<div className="small muted">{dateTime(o.createdAt)}</div></td><td className="num">{inr(o.total)}</td><td><Badge value={o.status} /></td></tr>)}
            </tbody></table></div>
          )}
        </Card>
      )}
    </>
  );
}
