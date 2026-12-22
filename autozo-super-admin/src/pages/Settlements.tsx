import { useMemo, useState } from 'react';
import { AskButton, Card, Drawer, KV, PageHeader, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { BankCheck } from '../components/Review';
import { canEdit, save, useDb } from '../services/admin';
import { date, dateTime, inr } from '../lib';
import type { PayeeKind, Settlement } from '../types';

const WHO: Record<PayeeKind, string> = { partner: 'Business partner', rider: 'Rider', store: 'White label store' };
export function SettlementsPage() {
  const db = useDb();
  const [who, setWho] = useState<'all' | PayeeKind>('all');
  const [st, setSt] = useState<'Pending' | 'Settled'>('Pending');
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(() => db.settlements.filter((s) => s.status === st && (who === 'all' || s.payee === who)), [db.settlements, who, st]);
  const pending = db.settlements.filter((s) => s.status === 'Pending');
  const sum = (l: Settlement[]) => inr(l.reduce((a, x) => a + x.amount, 0));
  const bankOf = (x: Settlement) => (x.payee === 'partner' ? db.partners : x.payee === 'rider' ? db.riders : db.whiteLabels).find((p) => p.id === x.payeeId)?.bank;
  const s = db.settlements.find((x) => x.id === openId);
  const bank = s && bankOf(s);
  return (
    <>
      <PageHeader title="Settlements" sub="What you owe partners, riders and stores. Send the money from your bank, then enter the bank reference here." />
      <div className="stats">
        <Stat label="Partners" value={sum(pending.filter((x) => x.payee === 'partner'))} tone="amber" /><Stat label="Riders" value={sum(pending.filter((x) => x.payee === 'rider'))} tone="blue" /><Stat label="Stores" value={sum(pending.filter((x) => x.payee === 'store'))} />
        <Stat label="Paid so far" value={sum(db.settlements.filter((x) => x.status === 'Settled'))} tone="green" />
      </div>
      <Card>
        <div className="toolbar">
          <Tabs value={st} onChange={setSt} options={[{ value: 'Pending', label: 'To pay', count: pending.length }, { value: 'Settled', label: 'Paid', count: db.settlements.length - pending.length }]} />
          <Tabs value={who} onChange={setWho} options={[{ value: 'all', label: 'Everyone' }, { value: 'partner', label: 'Partners' }, { value: 'rider', label: 'Riders' }, { value: 'store', label: 'Stores' }]} />
        </div>
        <DataTable rows={list} rowKey={(x) => x.id} onRowClick={(x) => setOpenId(x.id)} csvName="settlements" empty={st === 'Pending' ? 'Nothing to pay. Money shows here when an order is completed.' : 'No payout made yet.'} columns={[
          { key: 'id', label: 'Payout', value: (x) => x.id, render: (x) => <strong>{x.id}</strong> },
          { key: 'payee', label: 'Pay to', value: (x) => x.payeeName, render: (x) => <>{x.payeeName}<div className="small muted">{WHO[x.payee]}</div></> },
          { key: 'orders', label: 'Orders', num: true, value: (x) => x.orderIds.length, render: (x) => x.orderIds.length },
          { key: 'bank', label: 'Bank', value: (x) => bankOf(x)?.bank ?? '', render: (x) => { const b = bankOf(x); return b?.accountLast4 ? <span className="small">{b.bank}, ends in {b.accountLast4}<div className="muted">{b.verified ? 'Checked' : 'Not checked yet'}</div></span> : <span className="small muted">Not added</span>; } },
          { key: 'due', label: st === 'Pending' ? 'Pay on' : 'Paid on', value: (x) => x.settledAt ?? x.dueOn, render: (x) => date(x.settledAt ?? x.dueOn) },
          ...(st === 'Settled' ? [{ key: 'ref', label: 'Bank reference', value: (x: Settlement) => x.reference ?? '', render: (x: Settlement) => <span className="small">{x.reference}</span> }] : []),
          { key: 'amt', label: 'Amount', num: true, value: (x) => x.amount, render: (x) => <strong>{inr(x.amount)}</strong> },
        ]} />
      </Card>
      <Drawer open={!!s} title={s ? `Payout ${s.id}` : ''} onClose={() => setOpenId(null)} footer={s?.status === 'Pending' && canEdit(db, 'money') && s.amount > 0 && (
        bank?.verified ? <AskButton primary label="I have sent the money" ask="Bank reference (UTR) of the transfer" go="Mark as paid" min={8} placeholder="e.g. SBIN52634829174" onGo={(reference) => save('settle', { id: s.id, reference }, 'Marked as paid. They get a message with the reference.')} /> : <p className="small muted">Check and approve the bank account above first.</p>
      )}>
        {s && (
          <>
            {s.amount <= 0 && <div className="banner">This account owes {inr(-s.amount)} from cash orders. It is taken from the next orders.</div>}
            <KV items={[['Pay to', `${s.payeeName}, ${WHO[s.payee].toLowerCase()}`], ['Amount', inr(s.amount)], ['Commission kept', inr(s.commission)], ['Pay on', date(s.dueOn)], ...(s.settledAt ? [['Paid', `${dateTime(s.settledAt)} by ${s.settledBy ?? ''}`] as [string, string], ['Bank reference', s.reference ?? ''] as [string, string]] : [])]} />
            <h4>Bank account</h4>
            {bank ? <BankCheck key={s.id} kind={s.payee} id={s.payeeId} bank={bank} /> : <p className="small muted">Your login cannot see this bank account.</p>}
            <h4>Orders in this payout</h4>
            {s.orderIds.map((x) => { const o = db.orders.find((y) => y.id === x); return <div key={x} className="mini-card row between"><span>{x}</span><span>{o ? inr(o.total) : ''}</span></div>; })}
          </>
        )}
      </Drawer>
    </>
  );
}
