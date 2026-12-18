import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, KV, PageHeader, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { useDb } from '../services/db';
import { settle } from '../services/admin.service';
import { date, dateTime, inr } from '../lib';

export function SettlementsPage() {
  const db = useDb();
  const [who, setWho] = useState<'all' | 'partner' | 'rider'>('all');
  const [st, setSt] = useState<'Pending' | 'Settled'>('Pending');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => db.settlements.filter((s) => s.status === st && (who === 'all' || s.payee === who)), [db.settlements, who, st]);
  const pending = db.settlements.filter((s) => s.status === 'Pending');
  const s = db.settlements.find((x) => x.id === openId);
  const bankOf = (payee: 'partner' | 'rider', id: string) =>
    payee === 'partner' ? db.partners.find((p) => p.id === id)?.bank : db.riders.find((r) => r.id === id)?.bank;
  const sBank = s ? bankOf(s.payee, s.payeeId) : undefined;

  return (
    <>
      <PageHeader title="Settlements" sub="Payouts to business partners and riders after orders are completed" />
      <div className="stats">
        <Stat label="Partner payouts pending" value={inr(pending.filter((x) => x.payee === 'partner').reduce((a, x) => a + x.amount, 0))} tone="amber" />
        <Stat label="Rider payouts pending" value={inr(pending.filter((x) => x.payee === 'rider').reduce((a, x) => a + x.amount, 0))} tone="blue" />
        <Stat label="Settled so far" value={inr(db.settlements.filter((x) => x.status === 'Settled').reduce((a, x) => a + x.amount, 0))} tone="green" />
      </div>
      <Card>
        <div className="toolbar">
          <Tabs value={st} onChange={setSt} options={[
            { value: 'Pending', label: 'Pending', count: pending.length },
            { value: 'Settled', label: 'Settled', count: db.settlements.length - pending.length },
          ]} />
          <Tabs value={who} onChange={setWho} options={[
            { value: 'all', label: 'Everyone' },
            { value: 'partner', label: 'Partners' },
            { value: 'rider', label: 'Riders' },
          ]} />
        </div>
        <DataTable
          rows={list}
          rowKey={(x) => x.id}
          onRowClick={(x) => setOpenId(x.id)}
          csvName="settlements"
          bulkActions={st === 'Pending' ? [{ label: 'Mark as settled (demo)', run: (rows) => rows.forEach((x) => settle(x.id)) }] : undefined}
          columns={[
            { key: 'id', label: 'Settlement', value: (x) => x.id, render: (x) => <strong>{x.id}</strong> },
            { key: 'payee', label: 'Pay to', value: (x) => x.payeeName, render: (x) => <>{x.payeeName}<div className="small muted">{x.payee === 'partner' ? 'Business partner' : 'Rider'}</div></> },
            { key: 'orders', label: 'Orders', num: true, value: (x) => x.orderIds.length, render: (x) => x.orderIds.length },
            { key: 'bank', label: 'Bank', value: (x) => bankOf(x.payee, x.payeeId)?.bank ?? '', render: (x) => { const b = bankOf(x.payee, x.payeeId); return b ? <span className="small">{b.bank} ····{b.accountLast4}{b.autoUpdate && <span className="tag">Auto</span>}</span> : '—'; } },
            { key: 'due', label: st === 'Pending' ? 'Due on' : 'Settled on', value: (x) => (st === 'Pending' ? x.dueOn : x.settledAt ?? ''), render: (x) => date(st === 'Pending' ? x.dueOn : x.settledAt ?? x.dueOn) },
            { key: 'amt', label: 'Amount', num: true, value: (x) => x.amount, render: (x) => inr(x.amount) },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>
      <Drawer open={!!s} title={s ? `Settlement ${s.id}` : ''} onClose={() => setOpenId(null)} footer={s?.status === 'Pending' && (
        <button className="btn primary" onClick={() => settle(s.id)}>Mark as settled (demo, no money moves)</button>
      )}>
        {s && (
          <>
            <KV items={[
              ['Pay to', `${s.payeeName} (${s.payee})`],
              ['Amount', inr(s.amount)],
              ['Status', <Badge value={s.status} />],
              ['Due on', date(s.dueOn)],
              ['Settled at', s.settledAt ? dateTime(s.settledAt) : '—'],
              ['Bank reference', s.reference ?? '—'],
              ['Bank', sBank ? `${sBank.holder} · ${sBank.bank} ····${sBank.accountLast4} · ${sBank.ifsc}` : '—'],
              ['Bank auto update', sBank?.autoUpdate ? 'On: payout goes by itself' : 'Off: admin pays by hand'],
            ]} />
            <h4>Orders in this payout</h4>
            {s.orderIds.map((id) => {
              const o = db.orders.find((x) => x.id === id);
              return <div key={id} className="mini-card row between"><span>{id}</span><span>{o ? inr(o.total) : ''}</span></div>;
            })}
          </>
        )}
      </Drawer>
    </>
  );
}
