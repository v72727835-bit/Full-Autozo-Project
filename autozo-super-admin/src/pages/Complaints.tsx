import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, Field, KV, PageHeader, Search, Stat, Tabs, Timeline } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { canEdit, categoryName, save, useDb } from '../services/admin';
import { link } from '../services/live';
import { dateTime, inr } from '../lib';
import type { ComplaintStatus } from '../types';

export function ComplaintsPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | ComplaintStatus>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.complaints.filter((c) => (tab === 'all' || c.status === tab) && (!s || [c.id, c.orderId, c.customerName, c.partnerName, c.reason].join(' ').toLowerCase().includes(s)));
  }, [db.complaints, q, tab]);
  const c = db.complaints.find((x) => x.id === openId);
  const order = c ? db.orders.find((o) => o.id === c.orderId) : undefined;
  const n = (s: ComplaintStatus) => db.complaints.filter((x) => x.status === s).length;

  const act = async (status: ComplaintStatus) => {
    if (c && (await save('updateComplaint', { id: c.id, status, note: note.trim() }, 'Customer and partner are told')).ok) setNote('');
  };

  return (
    <>
      <PageHeader title="Complaints" sub="Raised by customers from the app, with photo when they add one" />
      <div className="stats">
        <Stat label="Open" value={n('Open')} tone="red" />
        <Stat label="In review" value={n('InReview')} tone="amber" />
        <Stat label="Resolved" value={n('Resolved')} tone="green" />
      </div>
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.complaints.length },
            { value: 'Open', label: 'Open', count: n('Open') },
            { value: 'InReview', label: 'In review', count: n('InReview') },
            { value: 'Resolved', label: 'Resolved', count: n('Resolved') },
          ]} />
          <Search value={q} onChange={setQ} placeholder="Search complaint, order, customer, partner" />
        </div>
        <DataTable
          rows={list}
          rowKey={(x) => x.id}
          onRowClick={(x) => { setOpenId(x.id); setNote(''); }}
          csvName="complaints"
          columns={[
            { key: 'id', label: 'Complaint', value: (x) => x.createdAt, render: (x) => <><strong>{x.id}</strong><div className="small muted">{dateTime(x.createdAt)}</div></> },
            { key: 'reason', label: 'Reason', value: (x) => x.reason, render: (x) => <>{x.reason}{x.hasPhoto && <span className="tag">Photo</span>}<div className="small muted">{categoryName(x.categoryId)}</div></> },
            { key: 'order', label: 'Order', value: (x) => x.orderId, render: (x) => x.orderId },
            { key: 'cust', label: 'Customer', value: (x) => x.customerName, render: (x) => x.customerName },
            { key: 'partner', label: 'Partner', value: (x) => x.partnerName, render: (x) => x.partnerName },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>
      <Drawer open={!!c} title={c ? `Complaint ${c.id}` : ''} onClose={() => setOpenId(null)} footer={c && canEdit(db, 'support') && c.status !== 'Resolved' && (
        <div className="stack">
          <Field label="Note (customer and partner see this)">
            <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Partner will replace the part tomorrow" />
          </Field>
          <div className="row gap">
            {c.status === 'Open' && <button className="btn ghost" disabled={!note.trim()} onClick={() => void act('InReview')}>Start review</button>}
            {c.status === 'InReview' && <button className="btn ghost" disabled={!note.trim()} onClick={() => void act('InReview')}>Send update</button>}
            <button className="btn primary" disabled={!note.trim()} onClick={() => void act('Resolved')}>Mark resolved</button>
          </div>
        </div>
      )}>
        {c && (
          <>
            <KV items={[
              ['Reason', c.reason],
              ['Customer', c.customerName],
              ['Partner', c.partnerName],
              ['Order', order ? `${order.id}, ${inr(order.total)}` : c.orderId],
              ['Status', <Badge value={c.status} />],
            ]} />
            <h4>What the customer wrote</h4>
            <p className="quote">{c.details}</p>
            {c.photoUrl && <div className="shots"><a href={link(c.photoUrl)} target="_blank" rel="noreferrer"><img src={link(c.photoUrl)} alt="Photo from the customer" /></a></div>}
            <h4>Updates</h4>
            <Timeline events={[...c.updates].reverse()} />
          </>
        )}
      </Drawer>
    </>
  );
}
