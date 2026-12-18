import { useState } from 'react';
import { Badge, Card, Field, PageHeader, Tabs } from '../components/ui';
import { useDb } from '../services/db';
import { markInboxRead, replyInbox, sendNotification } from '../services/admin.service';
import { dateTime } from '../lib';
import type { Audience } from '../types';

const TEMPLATES: { title: string; body: string }[] = [
  { title: 'Order update', body: 'Your order status has changed. Open the app to see details.' },
  { title: 'Update your stock', body: 'Please mark out-of-stock parts so customers get correct quotes.' },
  { title: 'Payout credited', body: 'Your payout for this week has been sent to your bank account.' },
];

export function NotificationsPage() {
  const db = useDb();
  const [tab, setTab] = useState<'inbox' | 'send'>('inbox');
  const [audience, setAudience] = useState<Audience>('Customers');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sent, setSent] = useState(false);
  const [openId, setOpenId] = useState<string | null>(db.inbox[0]?.id ?? null);
  const [reply, setReply] = useState('');
  const msg = db.inbox.find((m) => m.id === openId);

  return (
    <>
      <PageHeader title="Notifications" sub="Two-way: send to customers, partners and riders, and answer what they send back" />
      <Tabs value={tab} onChange={setTab} options={[
        { value: 'inbox', label: 'Inbox', count: db.inbox.filter((m) => !m.read).length },
        { value: 'send', label: 'Send notification' },
      ]} />
      {tab === 'inbox' ? (
        <div className="split">
          <Card className="list-pane">
            {db.inbox.map((m) => (
              <button key={m.id} className={`inbox-item ${m.id === openId ? 'active' : ''} ${m.read ? '' : 'unread'}`} onClick={() => { setOpenId(m.id); markInboxRead(m.id); }}>
                <div className="row between"><strong>{m.from}</strong><span className="small muted">{dateTime(m.at)}</span></div>
                <div className="row gap-sm"><Badge value={m.role} tone={m.role === 'Partner' ? 'green' : m.role === 'Rider' ? 'blue' : 'violet'} /><span className="small ellipsis">{m.text}</span></div>
              </button>
            ))}
          </Card>
          <Card className="detail-pane">
            {msg ? (
              <>
                <div className="row between"><h3>{msg.from}</h3><Badge value={msg.role} /></div>
                <div className="bubble them">{msg.text}<span className="small muted">{dateTime(msg.at)}</span></div>
                {msg.replies.map((r, i) => <div key={i} className="bubble me">{r.text}<span className="small muted">{dateTime(r.at)}</span></div>)}
                <form className="reply-box" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { replyInbox(msg.id, reply.trim()); setReply(''); } }}>
                  <input className="input grow" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={`Reply to ${msg.from}…`} />
                  <button className="btn primary">Send reply</button>
                </form>
              </>
            ) : <p className="muted">No messages</p>}
          </Card>
        </div>
      ) : (
        <div className="grid-2">
          <Card title="New notification">
            <form className="stack" onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim() || !body.trim()) return;
              sendNotification(audience, title.trim(), body.trim());
              setTitle(''); setBody(''); setSent(true);
              setTimeout(() => setSent(false), 2500);
            }}>
              <Field label="Send to">
                <div className="seg">
                  {(['All', 'Customers', 'Partners', 'Riders'] as Audience[]).map((a) => (
                    <button type="button" key={a} className={a === audience ? 'seg-btn active' : 'seg-btn'} onClick={() => setAudience(a)}>{a}</button>
                  ))}
                </div>
              </Field>
              <Field label="Use a template">
                <div className="row gap-sm wrap">
                  {TEMPLATES.map((t) => <button type="button" key={t.title} className="chip btn-chip" onClick={() => { setTitle(t.title); setBody(t.body); }}>{t.title}</button>)}
                </div>
              </Field>
              <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></Field>
              <Field label={`Message (${body.length}/240)`}><textarea className="input" rows={4} value={body} maxLength={240} onChange={(e) => setBody(e.target.value)} /></Field>
              <div className="preview">
                <span className="small muted">Phone preview</span>
                <div className="push"><strong>AUTOZO · {title || 'Title'}</strong><span>{body || 'Message text'}</span></div>
              </div>
              <button className="btn primary" disabled={!title.trim() || !body.trim()}>Send now (demo)</button>
              {sent && <div className="success">Added to the sent list. On demo data nothing reaches real phones.</div>}
            </form>
          </Card>
          <Card title="Sent">
            {db.sent.map((n) => (
              <div key={n.id} className="mini-card">
                <div className="row between"><strong>{n.title}</strong><Badge value={n.audience} tone="violet" /></div>
                <span className="small">{n.body}</span>
                <span className="small muted">{dateTime(n.sentAt)} · reached {n.reach}</span>
              </div>
            ))}
          </Card>
        </div>
      )}
    </>
  );
}
