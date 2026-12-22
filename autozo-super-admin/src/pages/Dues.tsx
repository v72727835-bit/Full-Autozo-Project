import { useState } from 'react';
import { AskButton, Badge, Card, PageHeader, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { canEdit, save, useDb } from '../services/admin';
import { date, inr } from '../lib';
import type { Due } from '../types';

const TYPE: Record<Due['type'], string> = { commission: 'Commission', subscription: 'Plan', rider: 'änshpäth rider', registration: 'Registration' };
export function DuesPage() {
  const db = useDb();
  const [tab, setTab] = useState<Due['status']>('Due');
  const name = (x: Due) => db.whiteLabels.find((w) => w.id === x.storeId)?.name ?? x.storeId;
  const sum = (f: (d: Due) => boolean) => inr(db.dues.filter(f).reduce((s, d) => s + d.amount, 0));
  return (
    <>
      <PageHeader title="Store dues" sub="What white label stores owe you: plans, commission and riders you sent" />
      <div className="stats"><Stat label="To receive" value={sum((d) => d.status === 'Due')} tone="amber" /><Stat label="Received" value={sum((d) => d.status === 'Paid')} tone="green" /><Stat label="From plans, received" value={sum((d) => d.status === 'Paid' && d.type !== 'commission' && d.type !== 'rider')} /></div>
      <Card>
        <div className="toolbar"><Tabs value={tab} onChange={setTab} options={[{ value: 'Due', label: 'To receive', count: db.dues.filter((d) => d.status === 'Due').length }, { value: 'Paid', label: 'Received', count: db.dues.filter((d) => d.status === 'Paid').length }]} /></div>
        <DataTable rows={db.dues.filter((d) => d.status === tab)} rowKey={(x) => x.id} csvName="store-dues" empty="Nothing here." columns={[
          { key: 'store', label: 'Store', value: name, render: (x) => <strong>{name(x)}</strong> }, { key: 'type', label: 'For', value: (x) => TYPE[x.type], render: (x) => <>{TYPE[x.type]}<div className="small muted">{x.note}</div></> },
          { key: 'at', label: 'Date', value: (x) => x.at, render: (x) => date(x.at) }, { key: 'amt', label: 'Amount', num: true, value: (x) => x.amount, render: (x) => inr(x.amount) },
          { key: 'st', label: 'Status', value: (x) => x.reference ?? x.status, render: (x) => x.status === 'Paid' ? <><Badge value="Paid" tone="green" /><div className="small muted">{x.reference}</div></> : canEdit(db, 'money') ? <AskButton small label="Money received" ask="Bank or UPI reference" go="Save" min={4} onGo={(reference) => save('markDuePaid', { id: x.id, reference }, 'Saved as received')} /> : <Badge value="Due" /> },
        ]} />
      </Card>
    </>
  );
}
