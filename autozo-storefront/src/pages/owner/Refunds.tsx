import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dateTime, inr } from '../../lib';
import { canEdit, save, useOwner } from '../../services/owner';
import { OnlyLook } from '../../components/OwnerLayout';
import { Badge, Card, Drawer, Empty, Field, PageHeader } from '../../components/ui';
import type { Refund } from '../../types';

export function RefundsPage() {
  const db = useOwner();
  const { store, refunds, payments } = db;
  const may = canEdit(db, 'money');
  const [open, setOpen] = useState<Refund | null>(null);
  const r = refunds.find((x) => x.id === open?.id);
  /** Money collected on the shared account is returned by our team, not by the store. */
  const mine = (x: Refund) => payments.find((p) => p.orderId === x.orderId && ['Success', 'Refunded'].includes(p.status))?.account === store.id;
  return (
    <>
      <PageHeader title="Refunds" sub="When a paid order is cancelled, the refund waits here for your yes. The gateway sends the money back to the customer." />
      {!may && <OnlyLook />}
      <Card>
        {!refunds.length ? <Empty text="No refunds." /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Why</th><th className="num">Amount</th><th>Status</th><th /></tr></thead>
            <tbody>{refunds.map((x) => <tr key={x.id}><td><Link className="link" to={`/owner/${store.slug}/orders?open=${x.orderId}`}>#{x.orderId}</Link><div className="small muted">{dateTime(x.createdAt)}</div></td><td>{x.customerName}</td><td>{x.reason}{x.note && <div className="small muted">{x.note}</div>}</td><td className="num">{inr(x.amount)}</td><td><Badge value={x.status} />{x.reference && <div className="small muted">{x.reference}</div>}</td><td>{may && ['Requested', 'Failed'].includes(x.status) && (mine(x) ? <button className="btn primary small" onClick={() => setOpen(x)}>Decide</button> : <span className="small muted">änshpäth decides</span>)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      {r && ['Requested', 'Failed'].includes(r.status) && <Decide refund={r} onClose={() => setOpen(null)} />}
    </>
  );
}

function Decide({ refund: r, onClose }: { refund: Refund; onClose: () => void }) {
  const { store } = useOwner();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const decide = async (approve: boolean) => { setBusy(true); const x = await save('decideRefund', { id: r.id, approve, note: note.trim() }, approve ? 'The refund is on its way.' : 'The customer sees your answer.'); setBusy(false); if (x.ok) onClose(); };
  return (
    <Drawer open title={`Refund for #${r.orderId}`} onClose={onClose} footer={<div className="row gap"><button className="btn primary grow" disabled={busy} onClick={() => void decide(true)}>{busy ? 'One moment…' : `Send back ${inr(r.amount)}`}</button><button className="btn danger" disabled={busy || note.trim().length < 5} onClick={() => void decide(false)}>Reject</button></div>}>
      <div className="stack">
        <p>{r.customerName} paid {inr(r.amount)}. Reason: {r.reason}</p>
        {r.status === 'Failed' && <div className="banner danger">The last try did not work: {r.note}</div>}
        <Field label="Note for the customer (needed when you reject)"><textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <p className="small muted">The money leaves your {store.gateway} account. This cannot be undone.</p>
      </div>
    </Drawer>
  );
}
