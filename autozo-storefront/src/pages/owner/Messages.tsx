import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { dateTime, timeAgo } from '../../lib';
import { link } from '../../services/live';
import { canEdit, canSee, save, send, useOwner } from '../../services/owner';
import { Chat } from '../../components/Chat';
import { Icon, IconName } from '../../components/Icon';
import { Badge, Card, Drawer, Empty, Field, PageHeader, Tabs, Timeline } from '../../components/ui';
import type { Complaint, ComplaintStatus } from '../../types';

const ICON: Record<string, IconName> = { order: 'orders', payment: 'payment', payout: 'bank', complaint: 'complaint', chat: 'chat', admin: 'kyc' };

export function OwnerMessagesPage() {
  const db = useOwner();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const chatId = params.get('chat');
  const [tab, setTab] = useState<'alerts' | 'chats' | 'complaints'>(chatId ? 'chats' : 'alerts');
  const base = `/owner/${db.store.slug}`;
  const read = (id?: string) => send('markAlertRead', { id }, (d) => { d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }); });
  return (
    <>
      <PageHeader title="Messages & complaints" sub="Alerts, chats with your customers and our support team, and complaints." />
      <div className="toolbar">
        <Tabs value={tab} onChange={(t) => { setTab(t); if (t !== 'chats') setParams({}); }} options={[
          { value: 'alerts', label: 'Alerts', count: db.alerts.filter((a) => !a.read).length },
          ...(canSee(db, 'orders') ? [{ value: 'chats' as const, label: 'Chats', count: db.conversations.reduce((s, c) => s + c.unread, 0) }, { value: 'complaints' as const, label: 'Complaints', count: db.complaints.filter((c) => c.status !== 'Resolved').length }] : []),
        ]} />
        {tab === 'alerts' && db.alerts.some((a) => !a.read) && <button className="btn ghost small" onClick={() => void read()}>Mark all read</button>}
      </div>
      {tab === 'alerts' && (
        <Card className="list-pane" >
          {!db.alerts.length && <Empty text="No alerts yet." />}
          {db.alerts.map((a) => (
            <button key={a.id} className={`inbox-item ${a.read ? '' : 'unread'}`} onClick={() => { if (!a.read) void read(a.id); if (a.link) nav(base + (a.link === '/earnings' ? '/reports' : a.link)); }}>
              <div className="row"><Icon name={ICON[a.type] ?? 'bell'} /><strong className="ellipsis">{a.title}</strong><span className="small muted">{timeAgo(a.at)}</span></div>
              <span className="small muted">{a.body}</span>
            </button>
          ))}
        </Card>
      )}
      {tab === 'chats' && <Chats activeId={chatId} onOpen={(id) => setParams(id ? { chat: id } : {})} />}
      {tab === 'complaints' && <Complaints />}
    </>
  );
}

function Chats({ activeId, onOpen }: { activeId: string | null; onOpen: (id: string) => void }) {
  const db = useOwner();
  const active = db.conversations.find((c) => c.id === activeId);
  return (
    <div className="split">
      <Card className={`list-pane ${active ? 'hide-sm' : ''}`}>
        {!db.conversations.length && <Empty text="Chats start from an order." />}
        {db.conversations.map((c) => (
          <button key={c.id} className={`inbox-item ${c.id === activeId ? 'active' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => onOpen(c.id)}>
            <div className="row"><strong className="ellipsis">{c.with === 'support' ? 'änshpäth support' : c.title}</strong>{c.orderId && <span className="small muted">#{c.orderId}</span>}</div>
            <span className="small muted ellipsis">{c.messages.at(-1)?.text ?? 'No messages yet'}</span>
          </button>
        ))}
      </Card>
      <Card className={`detail-pane ${active ? '' : 'hide-sm'}`}>
        {!active ? <Empty text="Pick a chat." /> : (
          <>
            <div className="row between">
              <div><button className="link small show-sm with-icon" onClick={() => onOpen('')}><Icon name="back" size={14} bold />All chats</button><h3>{active.with === 'support' ? 'änshpäth support' : active.title}</h3></div>
              {active.orderId && <Link className="btn ghost small" to={`/owner/${db.store.slug}/orders?open=${active.orderId}`}>Open order</Link>}
            </div>
            <Chat chat={active} hello={active.with === 'support' ? 'Ask us anything about your store.' : 'Write to the customer. The message shows on their order page.'} quick={active.with === 'support' ? [] : ['Your order is packed', 'We will reach you in 20 minutes', 'Please share your exact address']}
              onRead={() => void send('markConversationRead', { id: active.id }, undefined, true)} onSend={(text) => send('sendMessage', { id: active.id, text })} />
          </>
        )}
      </Card>
    </div>
  );
}

function Complaints() {
  const db = useOwner();
  const [tab, setTab] = useState<ComplaintStatus>('Open');
  const [open, setOpen] = useState('');
  const rows = db.complaints.filter((c) => c.status === tab);
  const current = db.complaints.find((c) => c.id === open);
  return (
    <>
      <div className="seg">{(['Open', 'InReview', 'Resolved'] as const).map((s) => <button key={s} className={`seg-btn ${tab === s ? 'active' : ''}`} onClick={() => setTab(s)}>{s === 'InReview' ? 'In review' : s} ({db.complaints.filter((c) => c.status === s).length})</button>)}</div>
      {!rows.length ? <Card><Empty text={tab === 'Open' ? 'No open complaints.' : 'Nothing here.'} /></Card> : (
        <div className="cards">{rows.map((c) => (
          <button key={c.id} className="item-card" onClick={() => setOpen(c.id)}>
            <div className="row between"><Badge value={c.status} /><span className="small muted">{timeAgo(c.createdAt)}</span></div>
            <strong>{c.reason}</strong><span className="small muted">{c.details}</span><span className="small muted">{c.customerName}, #{c.orderId}</span>
          </button>
        ))}</div>
      )}
      {current && <ComplaintDrawer key={current.id} c={current} onClose={() => setOpen('')} />}
    </>
  );
}

function ComplaintDrawer({ c, onClose }: { c: Complaint; onClose: () => void }) {
  const db = useOwner();
  const [note, setNote] = useState('');
  const reply = async (status: ComplaintStatus) => { if ((await save('replyComplaint', { id: c.id, note: note.trim(), status }, status === 'Resolved' ? 'Closed.' : 'The customer sees your reply.')).ok) setNote(''); };
  return (
    <Drawer open title={c.reason} onClose={onClose} footer={c.status !== 'Resolved' && canEdit(db, 'orders') && (
      <div className="stack">
        <Field label="Your reply"><textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened and what you will do" /></Field>
        <div className="row gap"><button className="btn primary grow" disabled={note.trim().length < 5} onClick={() => void reply('InReview')}>Send reply</button><button className="btn ghost" disabled={note.trim().length < 5} onClick={() => void reply('Resolved')}>Reply and close</button></div>
      </div>
    )}>
      <div className="row gap-sm"><Badge value={c.status} /><span className="small muted">{dateTime(c.createdAt)}</span></div>
      <p className="quote" style={{ marginTop: 14 }}>{c.details}</p>
      {c.photoUrl && <a href={link(c.photoUrl)} target="_blank" rel="noreferrer"><img className="complaint-photo" src={link(c.photoUrl)} alt="From the customer" /></a>}
      <p style={{ marginTop: 12 }}>{c.customerName}, <Link className="link" to={`/owner/${db.store.slug}/orders?open=${c.orderId}`}>order #{c.orderId}</Link></p>
      <h4>Updates</h4>
      <Timeline events={[...c.updates].reverse().map((u) => ({ at: u.at, note: u.note, status: u.status, label: u.status === 'InReview' ? 'In review' : u.status, by: u.by === 'partner' ? 'you' : u.by === 'admin' ? 'änshpäth' : undefined }))} />
    </Drawer>
  );
}
