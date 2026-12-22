import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDb } from '../services/db';
import { markAlertRead, markConversationRead, sendMessage } from '../services/partner.service';
import { categoryName } from '../mocks/data';
import { dateTime, timeAgo } from '../lib';
import type { Alert, CategoryId } from '../types';
import { Icon, IconName } from '../components/Icon';
import { Card, Empty, PageHeader, Tabs } from '../components/ui';

const ICON: Record<Alert['type'], IconName> = { request: 'requests', order: 'orders', payment: 'payment', payout: 'settle', complaint: 'complaint', admin: 'support' };

export function MessagesPage() {
  const db = useDb();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const chatId = params.get('chat');
  const [tab, setTab] = useState<'alerts' | 'chats'>(chatId ? 'chats' : 'alerts');
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const unreadChats = db.conversations.reduce((s, c) => s + c.unread, 0);
  const alerts = db.alerts.filter((a) => cat === 'all' || a.categoryId === cat);

  return (
    <>
      <PageHeader title="Messages & alerts" sub="Alerts for every step in your categories, and two-way chat with customers and our support team." />
      <div className="toolbar">
        <Tabs value={tab} onChange={(t) => { setTab(t); if (t === 'alerts') setParams({}); }} options={[
          { value: 'alerts', label: 'Alerts', count: db.alerts.filter((a) => !a.read).length },
          { value: 'chats', label: 'Chats', count: unreadChats },
        ]} />
        {tab === 'alerts' && (
          <div className="row gap">
            <select className="input" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {db.partner!.categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
            </select>
            <button className="btn ghost small" onClick={() => markAlertRead()}>Mark all read</button>
          </div>
        )}
      </div>
      {tab === 'alerts' ? (
        <Card>
          {!alerts.length && <Empty text="No alerts." />}
          <div className="list-pane" style={{ maxHeight: 'none' }}>
            {alerts.map((a) => (
              <button key={a.id} className={`inbox-item ${a.read ? '' : 'unread'}`} onClick={() => { markAlertRead(a.id); if (a.link) nav(a.link); }}>
                <div className="row">
                  <span className="pill"><Icon name={ICON[a.type] ?? 'bell'} /></span>
                  <strong className="ellipsis">{a.title}</strong>
                  <span className="small muted">{timeAgo(a.at)}</span>
                </div>
                <span className="small muted">{a.body}</span>
                {a.categoryId && <span className="chip" style={{ alignSelf: 'flex-start' }}>{categoryName(a.categoryId)}</span>}
              </button>
            ))}
          </div>
        </Card>
      ) : (
        <Chats activeId={chatId} onOpen={(id) => setParams({ chat: id })} onBack={() => setParams({})} />
      )}
    </>
  );
}

function Chats({ activeId, onOpen, onBack }: { activeId: string | null; onOpen: (id: string) => void; onBack: () => void }) {
  const db = useDb();
  const active = db.conversations.find((c) => c.id === activeId);
  const [text, setText] = useState('');
  useEffect(() => { if (active?.unread) markConversationRead(active.id); }, [active?.id, active?.unread]);
  const send = (e: FormEvent) => { e.preventDefault(); if (active && text.trim()) { sendMessage(active.id, text); setText(''); } };
  const quick = active?.with === 'customer' ? ['On the way, will reach in 20 minutes', 'Your part is packed', 'Please share the delivery OTP at hand-over'] : active?.with === 'rider' ? ['The parcel is ready', 'Please come to the back gate'] : ['Please call me', 'Need help with a payout'];

  return (
    <div className="split">
      <Card className={active ? 'hide-sm' : ''}>
        <div className="list-pane">
          {db.conversations.map((c) => (
            <button key={c.id} className={`inbox-item ${c.id === activeId ? 'active' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => onOpen(c.id)}>
              <div className="row">
                <span className="pill"><Icon name={c.with === 'support' ? 'support' : 'customer'} /></span>
                <strong className="ellipsis">{c.title}</strong>
                {c.orderId && <span className="small muted">{c.orderId}</span>}
              </div>
              <span className="small muted ellipsis">{c.messages[c.messages.length - 1]?.text ?? 'No messages yet'}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card className="detail-pane">
        {!active ? <Empty text="Pick a chat." /> : (
          <>
            <div className="row between">
              <div>
                <button className="link small show-sm with-icon" onClick={onBack}><Icon name="back" size={14} bold />All chats</button>
                <h3>{active.title}</h3>
                <span className="small muted">{active.with === 'support' ? 'änshpäth support team' : `${active.with === 'rider' ? 'Rider' : 'Customer'}, order ${active.orderId}`}</span>
              </div>
              {active.orderId && <Link className="btn ghost small" to={`/orders?open=${active.orderId}`}>Open order</Link>}
            </div>
            <div className="chat-pane">
              {!active.messages.length && <Empty text="Say hello. The customer gets your message in the app." />}
              {active.messages.map((m, i) => (
                <div key={i} className={`bubble ${m.from === 'me' ? 'me' : 'them'}`}>
                  <span>{m.text}</span>
                  <span className="small muted">{dateTime(m.at)}</span>
                </div>
              ))}
            </div>
            <div className="row gap-sm wrap">{quick.map((t) => <button key={t} className="chip btn-chip" onClick={() => setText(t)}>{t}</button>)}</div>
            <form className="reply-box" onSubmit={send}>
              <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" />
              <button className="btn primary" disabled={!text.trim()}>Send</button>
            </form>
          </>
        )}
      </Card>
    </div>
  );
}
