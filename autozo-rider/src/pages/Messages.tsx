import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDb } from '../services/db';
import { markAlertRead, markConversationRead, sendMessage } from '../services/rider.service';
import { dateTime, timeAgo } from '../lib';
import type { Alert, Conversation } from '../types';
import { Icon, IconName } from '../components/Icon';
import { Card, Empty, PageHeader, Tabs } from '../components/ui';

const ICON: Record<Alert['type'], IconName> = { job: 'jobs', delivery: 'parcel', payout: 'earnings', account: 'customer', admin: 'support' };
const WHO: Record<Conversation['with'], { icon: IconName; label: string }> = {
  customer: { icon: 'customer', label: 'Customer' },
  partner: { icon: 'store', label: 'Shop' },
  store: { icon: 'store', label: 'Shop' },
  support: { icon: 'support', label: 'änshpäth support' },
};

export function MessagesPage() {
  const db = useDb();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const chatId = params.get('chat');
  const [tab, setTab] = useState<'alerts' | 'chats'>(chatId ? 'chats' : 'alerts');
  const unreadChats = db.conversations.reduce((s, c) => s + c.unread, 0);
  useEffect(() => { if (chatId) setTab('chats'); }, [chatId]);

  return (
    <>
      <PageHeader title="Messages & alerts" sub="Alerts for every job step and payout, and two-way chat with the customer, the shop and our support team." />
      <div className="toolbar">
        <Tabs value={tab} onChange={(t) => { setTab(t); if (t === 'alerts') setParams({}); }} options={[
          { value: 'alerts', label: 'Alerts', count: db.alerts.filter((a) => !a.read).length },
          { value: 'chats', label: 'Chats', count: unreadChats },
        ]} />
        {tab === 'alerts' && <button className="btn ghost small" onClick={() => markAlertRead()}>Mark all read</button>}
      </div>
      {tab === 'alerts' ? (
        <Card>
          {!db.alerts.length && <Empty text="No alerts." />}
          <div className="list-pane" style={{ maxHeight: 'none' }}>
            {db.alerts.map((a) => (
              <button key={a.id} className={`inbox-item ${a.read ? '' : 'unread'}`} onClick={() => { markAlertRead(a.id); if (a.link) nav(a.link); }}>
                <div className="row">
                  <span className="pill"><Icon name={ICON[a.type] ?? 'bell'} /></span>
                  <strong className="ellipsis">{a.title}</strong>
                  <span className="small muted">{timeAgo(a.at)}</span>
                </div>
                <span className="small muted">{a.body}</span>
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
  const quick = active?.with === 'customer'
    ? ['I am on the way', 'I am at your gate', 'Please keep the delivery OTP ready']
    : active?.with === 'partner'
      ? ['Reaching in 5 minutes', 'I am at the counter', 'Parcel not ready yet?']
      : ['Please call me', 'Need help with a payout', 'Problem with a delivery'];

  return (
    <div className="split">
      <Card className={active ? 'hide-sm' : ''}>
        <div className="list-pane">
          {db.conversations.map((c) => (
            <button key={c.id} className={`inbox-item ${c.id === activeId ? 'active' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => onOpen(c.id)}>
              <div className="row">
                <span className="pill"><Icon name={WHO[c.with].icon} /></span>
                <strong className="ellipsis">{c.title}</strong>
                {c.jobId && <span className="small muted">{c.jobId}</span>}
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
                <span className="small muted">{WHO[active.with].label}{active.jobId ? `, job ${active.jobId}` : ''}</span>
              </div>
              {active.jobId && <Link className="btn ghost small" to={`/jobs/${active.jobId}`}>Open job</Link>}
            </div>
            <div className="chat-pane">
              {!active.messages.length && <Empty text={`Say hello. ${active.with === 'customer' ? 'The customer gets it in the app.' : active.with === 'partner' ? 'The shop gets it in its panel.' : 'Our support team answers here.'}`} />}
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
