import { FormEvent, useEffect, useRef, useState } from 'react';
import { dateTime } from '../lib';
import type { Conversation } from '../types';

/** One chat: the messages and the box to write in. */
export function Chat({ chat, onSend, onRead, quick = [], hello }: { chat: Conversation; onSend: (text: string) => Promise<{ ok: boolean }>; onRead: () => void; quick?: string[]; hello: string }) {
  const [text, setText] = useState('');
  const pane = useRef<HTMLDivElement>(null);
  const read = useRef(onRead); read.current = onRead;
  useEffect(() => { if (chat.unread) read.current(); }, [chat.id, chat.unread]);
  useEffect(() => { const p = pane.current; if (p) p.scrollTop = p.scrollHeight; }, [chat.id, chat.messages.length]);
  const submit = async (e: FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(''); if (!(await onSend(t)).ok) setText(t); };
  return (
    <>
      <div className="chat-pane" ref={pane} style={{ maxHeight: 440, overflowY: 'auto' }}>
        {!chat.messages.length && <div className="empty">{hello}</div>}
        {chat.messages.map((m, i) => (
          <div key={i} className={`bubble ${m.from === 'me' ? 'me' : 'them'}`}><span>{m.text}</span><span className="small muted">{dateTime(m.at)}</span></div>
        ))}
      </div>
      {quick.length > 0 && <div className="row gap-sm wrap">{quick.map((t) => <button type="button" key={t} className="chip btn-chip" onClick={() => setText(t)}>{t}</button>)}</div>}
      <form className="reply-box" onSubmit={submit}>
        <input className="input" aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" />
        <button className="btn primary" disabled={!text.trim()}>Send</button>
      </form>
    </>
  );
}
