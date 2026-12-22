import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AskButton, Badge, Card, Drawer, KV, PageHeader } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { canEdit, save, useDb } from '../services/admin';
import { dateTime, inr } from '../lib';

export function RefundsPage() {
  const db = useDb();
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const r = db.refunds.find((x) => x.id === openId);
  const open = r && (r.status === 'Requested' || r.status === 'Failed') && canEdit(db, 'money');
  const store = r && db.whiteLabels.find((w) => w.id === r.tenant);
  return (
    <>
      <PageHeader title="Refunds" sub="You decide, and the payment gateway sends the money back to the customer" />
      <Card>
        <DataTable rows={db.refunds} rowKey={(x) => x.id} onRowClick={(x) => setOpenId(x.id)} csvName="refunds" empty="No refunds." columns={[
          { key: 'id', label: 'Refund', value: (x) => x.createdAt, render: (x) => <><strong>{x.id}</strong><div className="small muted">{dateTime(x.createdAt)}</div></> },
          { key: 'order', label: 'Order', value: (x) => x.orderId, render: (x) => x.orderId }, { key: 'cust', label: 'Customer', value: (x) => x.customerName, render: (x) => x.customerName },
          { key: 'why', label: 'Why', value: (x) => x.reason, render: (x) => <span className="small">{x.reason}</span> }, { key: 'amt', label: 'Amount', num: true, value: (x) => x.amount, render: (x) => inr(x.amount) }, { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
        ]} />
      </Card>
      <Drawer open={!!r} title={r ? `Refund ${r.id}` : ''} onClose={() => setOpenId(null)} footer={open && (
        <div className="row gap wrap">
          <button className="btn primary" disabled={busy} onClick={async () => { if (!window.confirm(`Send ${inr(r.amount)} back to ${r.customerName}? This cannot be undone.`)) return; setBusy(true); await save('decideRefund', { id: r.id, approve: true }, 'The refund is on its way'); setBusy(false); }}>{busy ? 'One moment…' : `Send back ${inr(r.amount)}`}</button>
          <AskButton danger label="Reject" ask="Why? The customer sees this." onGo={(note) => save('decideRefund', { id: r.id, approve: false, note }, 'The customer is told')} />
        </div>
      )}>
        {r && (
          <>
            {r.status === 'Failed' && <div className="banner danger">The last try did not work: {r.note}</div>}
            <KV items={[
              ['Order', store ? r.orderId : <Link className="link" to={`/orders?open=${r.orderId}`}>{r.orderId}</Link>], ...(store ? [['Store', store.name] as [string, string]] : []), ['Customer', r.customerName], ['Amount', inr(r.amount)], ['Reason', r.reason], ['Asked by', r.requestedBy], ['Status', <Badge value={r.status} />],
              ...(r.decidedAt ? [['Decided', `${r.decidedBy}, ${dateTime(r.decidedAt)}`] as [string, string]] : []), ...(r.reference ? [['Gateway reference', r.reference] as [string, string]] : []), ...(r.note && r.status !== 'Failed' ? [['Note', r.note] as [string, string]] : []),
            ]} />
          </>
        )}
      </Drawer>
    </>
  );
}
