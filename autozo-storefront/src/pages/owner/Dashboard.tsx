import { Link, useParams } from 'react-router-dom';
import { dateTime, inr, isDone, stepLabel, toneForOrder } from '../../lib';
import { useDb } from '../../services/db';
import { moneySummary, ordersOf, storeBySlug } from '../../services/store.service';
import { Icon } from '../../components/Icon';
import { Badge, Card, PageHeader, Stat } from '../../components/ui';

export function OwnerDashboardPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const base = `/owner/${store.slug}`;
  const m = moneySummary(db, store);
  const orders = ordersOf(db, store.id);
  const open = orders.filter((o) => !isDone(o));

  const checklist: { ok: boolean; label: string; detail: string; to: string }[] = [
    { ok: true, label: 'Own logo', detail: store.logoFile ? `Logo file ${store.logoFile}` : `Text logo "${store.logoText}" in your colour`, to: 'branding' },
    { ok: store.gatewayConnected, label: 'Own payment gateway', detail: store.gatewayConnected ? `${store.gateway} connected, ${store.gatewayKeyId}` : `${store.gateway} not connected yet`, to: 'payments' },
    { ok: !!store.gstin, label: 'Own tax', detail: store.gstin ? `GSTIN ${store.gstin}, GST ${store.taxPercent}%` : 'GSTIN not added', to: 'payments' },
    { ok: true, label: 'Delivery area', detail: `${store.serviceRadiusKm} km around the store`, to: 'delivery' },
    { ok: true, label: 'Rider payment', detail: store.riderPayment === 'business' ? 'You pay your own rider' : 'Autozo rider, paid by Autozo', to: 'delivery' },
    { ok: !!store.bank.accountLast4, label: 'Bank account', detail: `${store.bank.bank} ••${store.bank.accountLast4}, auto update ${store.bank.autoUpdate ? 'on' : 'off'}`, to: 'bank' },
  ];
  const pending = checklist.filter((c) => !c.ok);

  return (
    <>
      <PageHeader title={`Namaste, ${store.owner.split(' ')[0]}`} sub={`${store.name}, ${store.city}`} actions={<Link className="btn primary" to={`${base}/orders`}>Open orders ({open.length})</Link>} />
      {store.status === 'Setup' && (
        <div className="banner warn">Your store goes live when the payment gateway is connected and the GSTIN is added. {pending.length} step{pending.length === 1 ? '' : 's'} left.</div>
      )}
      <div className="stats">
        <Stat label="Open orders" value={m.open} tone="amber" />
        <Stat label="Paid online into your gateway" value={inr(m.online)} hint={store.gatewayConnected ? store.gateway : 'not connected'} tone="green" />
        <Stat label="Cash or pay later" value={inr(m.cash)} tone="blue" />
        <Stat label="GST on your bills" value={inr(m.tax)} hint={`${store.taxPercent}%`} tone="violet" />
        <Stat label="Rider cost paid by you" value={inr(m.riderCost)} hint={store.riderPayment === 'business' ? 'own rider' : 'Autozo pays'} tone="grey" />
      </div>
      <div className="grid-2">
        <Card title="Store setup">
          <ul className="todo">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link to={`${base}/${c.to}`}>
                  <span className="row gap">
                    <span className={c.ok ? 'success' : 'countdown'}><Icon name={c.ok ? 'check' : 'warning'} bold /></span>
                    <span><strong>{c.label}</strong><br /><span className="small muted">{c.detail}</span></span>
                  </span>
                  <Icon name="next" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest orders" actions={<Link className="link small" to={`${base}/orders`}>All orders</Link>}>
          {orders.length === 0 ? <div className="empty">No orders yet.</div> : (
            <ul className="todo">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link to={`${base}/orders?open=${o.id}`}>
                    <span>
                      <strong>#{o.id}</strong> <span className="small muted">{o.customer.name}, {dateTime(o.createdAt)}</span>
                      <br /><span className="small">{o.lines.filter((l) => !l.exchange).map((l) => l.name).join(', ')}</span>
                    </span>
                    <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                      <Badge value={stepLabel(o)} tone={toneForOrder(o)} />
                      <span className="small">{inr(o.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
