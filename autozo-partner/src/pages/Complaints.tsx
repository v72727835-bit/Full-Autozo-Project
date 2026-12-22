import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb } from '../services/db';
import { replyComplaint } from '../services/partner.service';
import { categoryName } from '../mocks/data';
import { dateTime, timeAgo } from '../lib';
import type { Complaint, ComplaintStatus } from '../types';
import { Badge, Drawer, Empty, FilePick, PageHeader, Tabs, Timeline } from '../components/ui';

export function ComplaintsPage() {
  const db = useDb();
  const [tab, setTab] = useState<ComplaintStatus>('Open');
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = db.complaints.filter((c) => c.status === tab);
  const open = db.complaints.find((c) => c.id === openId);
  return (
    <>
      <PageHeader title="Complaints" sub="Customers can raise a complaint on a booking. Reply with what you will do; our support team closes it with the customer." />
      <Tabs<ComplaintStatus> value={tab} onChange={setTab} options={(['Open', 'InReview', 'Resolved'] as ComplaintStatus[]).map((s) => ({ value: s, label: s === 'InReview' ? 'In review' : s, count: db.complaints.filter((c) => c.status === s).length }))} />
      {!rows.length && <Empty text={tab === 'Open' ? 'No open complaints. Good work.' : 'Nothing here.'} />}
      <div className="cards">
        {rows.map((c) => (
          <button key={c.id} className="item-card" onClick={() => setOpenId(c.id)}>
            <div className="row between"><Badge value={c.status} /><span className="small muted">{timeAgo(c.createdAt)}</span></div>
            <strong>{c.reason}</strong>
            <span className="small muted">“{c.details}”</span>
            <span className="small muted">{c.customerName}, {c.orderId}, {categoryName(c.categoryId)}</span>
          </button>
        ))}
      </div>
      {open && <ComplaintDrawer key={open.id} c={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

function ComplaintDrawer({ c, onClose }: { c: Complaint; onClose: () => void }) {
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File>();
  return (
    <Drawer open title={`Complaint ${c.id}`} onClose={onClose} footer={c.status !== 'Resolved' ? (
      <div className="stack">
        <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened and what you will do (replace, refund labour, revisit…)" />
        <FilePick label="Photo or invoice (optional)" accept="image/*,application/pdf" file={photo?.name} onPick={setPhoto} />
        <button className="btn primary" disabled={note.trim().length < 5} onClick={async () => { if ((await replyComplaint(c.id, note.trim(), photo)).ok) { setNote(''); setPhoto(undefined); } }}>Send reply</button>
      </div>
    ) : undefined}>
      <div className="row gap-sm" style={{ marginTop: 12 }}><Badge value={c.status} /><span className="small muted">{dateTime(c.createdAt)}</span></div>
      <h3 style={{ marginTop: 12 }}>{c.reason}</h3>
      <p className="quote">{c.details}</p>
      {c.hasPhoto && <div className="photo-placeholder">Customer photo</div>}
      <p className="small">Order <Link className="link" to={`/orders?open=${c.orderId}`}>{c.orderId}</Link>, {c.customerName}, {categoryName(c.categoryId)}</p>
      <h4>Updates</h4>
      <Timeline events={[...c.updates].reverse().map((u) => ({ ...u, label: u.status === 'InReview' ? 'In review' : u.status }))} />
    </Drawer>
  );
}
