import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Card, Empty, Field, PageHeader, Tabs } from '../components/ui';
import { canEdit, canSee, save, useDb } from '../services/admin';
import { dateTime } from '../lib';
import type { Audience } from '../types';

const TEMPLATES = [
  { title: 'Update your stock', body: 'Please mark parts that are out of stock, so customers get correct quotes.' },
  { title: 'Festival timing', body: 'Our support team is away on the holiday. Orders keep running as usual.' },
];

export function NotificationsPage() {
  const db = useDb();
  const nav = useNavigate();
  const support = canSee(db, 'support'); const may = canEdit(db, 'support');
  const [tab, setTab] = useState<'inbox' | 'updates' | 'send'>(support ? 'inbox' : 'updates');
  const [audience, setAudience] = useState<Audience>('Customers');
  const [f, setF] = useState({ title: '', body: '' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const msg = db.inbox.find((m) => m.id === openId);
  const unread = db.alerts.filter((a) => !a.read).length;
  useEffect(() => { if (may && msg && !msg.read) void save('markInboxRead', { id: msg.id }); }, [may, msg?.id, msg?.read]);

  const answer = async (e: FormEvent) => { e.preventDefault(); if (msg && reply.trim() && (await save('replyInbox', { id: msg.id, text: reply.trim() })).ok) setReply(''); };
  const reach = { All: 'everyone', Customers: 'all customers', Partners: 'all partners', Riders: 'all riders', Stores: 'all store owners' }[audience];
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.confirm(`Send this to ${reach}? It cannot be taken back.`)) return;
    const r = await save('sendNotification', { audience, title: f.title.trim(), body: f.body.trim() }, 'Sent'); if (r.ok) setF({ title: '', body: '' });
  };
  return (
    <>
      <PageHeader title="Messages" sub="Answer people who write to support, see updates, and send news to the apps" />
      <Tabs value={tab} onChange={setTab} options={[...(support ? [{ value: 'inbox' as const, label: 'Support chats', count: db.inbox.filter((m) => !m.read).length }] : []), { value: 'updates', label: 'Updates', count: unread }, ...(support ? [{ value: 'send' as const, label: 'Send news' }] : [])]} />
      {tab === 'inbox' && (
        <div className="split">
          <Card className="list-pane">
            {!db.inbox.length && <Empty text="Nobody has written yet." />}
            {db.inbox.map((m) => (
              <button key={m.id} className={`inbox-item ${m.id === openId ? 'active' : ''} ${m.read ? '' : 'unread'}`} onClick={() => { setOpenId(m.id); setReply(''); }}>
                <div className="row between"><strong>{m.from}</strong><span className="small muted">{dateTime(m.at)}</span></div>
                <div className="row gap-sm"><Badge value={m.role} tone={m.role === 'Partner' ? 'green' : m.role === 'Rider' ? 'blue' : 'violet'} /><span className="small ellipsis">{m.text}</span></div>
              </button>
            ))}
          </Card>
          <Card className="detail-pane">
            {!msg ? <Empty text="Pick a chat to read it." /> : (
              <>
                <div className="row between"><h3>{msg.from}</h3><Badge value={msg.role} /></div>
                <div className="chat-pane">{msg.messages.map((m, i) => <div key={i} className={`bubble ${m.mine ? 'me' : 'them'}`}>{m.text}<span className="small muted">{dateTime(m.at)}</span></div>)}</div>
                {may && <form className="reply-box" onSubmit={answer}><input className="input grow" aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={`Reply to ${msg.from}`} /><button className="btn primary" disabled={!reply.trim()}>Send</button></form>}
              </>
            )}
          </Card>
        </div>
      )}
      {tab === 'updates' && (
        <Card actions={unread > 0 && <button className="btn ghost small" onClick={() => void save('markAlertRead', {})}>Mark all as read</button>}>
          {!db.alerts.length && <Empty text="New sign ups, refunds and problems show here." />}
          {db.alerts.map((a) => (
            <button key={a.id} className={`inbox-item ${a.read ? '' : 'unread'}`} onClick={() => { if (!a.read) void save('markAlertRead', { id: a.id }); if (a.link) nav(a.link); }}>
              <div className="row between"><strong>{a.title}</strong><span className="small muted">{dateTime(a.at)}</span></div><span className="small">{a.body}</span>
            </button>
          ))}
        </Card>
      )}
      {tab === 'send' && (
        <div className="grid-2">
          <Card title="New message">
            <form className="stack" onSubmit={send}>
              <Field group label="Send to"><div className="seg">{(['All', 'Customers', 'Partners', 'Riders', 'Stores'] as Audience[]).map((a) => <button type="button" key={a} className={a === audience ? 'seg-btn active' : 'seg-btn'} onClick={() => setAudience(a)}>{a}</button>)}</div></Field>
              <Field group label="Start from"><div className="row gap-sm wrap">{TEMPLATES.map((t) => <button type="button" key={t.title} className="chip btn-chip" onClick={() => setF(t)}>{t.title}</button>)}</div></Field>
              <Field label="Title"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={60} /></Field>
              <Field label={`Message (${f.body.length} of 240)`}><textarea className="input" rows={4} value={f.body} maxLength={240} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
              <button className="btn primary" disabled={!may || !f.title.trim() || !f.body.trim()}>Send to {reach}</button>
              <p className="small muted">It shows in the updates list of the app. It does not go by SMS.</p>
            </form>
          </Card>
          <Card title="Sent">
            {!db.sent.length && <Empty text="Nothing sent yet." />}
            {db.sent.map((n) => <div key={n.id} className="mini-card"><div className="row between"><strong>{n.title}</strong><Badge value={n.audience} tone="violet" /></div><span className="small">{n.body}</span><span className="small muted">{dateTime(n.sentAt)}, {n.reach} people</span></div>)}
          </Card>
        </div>
      )}
    </>
  );
}
