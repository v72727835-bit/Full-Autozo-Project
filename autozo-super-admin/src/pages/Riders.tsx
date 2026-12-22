import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, Drawer, KV, PageHeader, Search, Stat, Tabs } from '../components/ui';
import { useDb } from '../services/db';
import { setRiderVerification } from '../services/admin.service';
import { date, inr } from '../lib';
import type { RiderStatus } from '../types';

export function RidersPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | RiderStatus | 'Pending'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.riders.filter(
      (r) =>
        (tab === 'all' || (tab === 'Pending' ? r.verification === 'Pending' : r.status === tab)) &&
        (!s || [r.name, r.phone, r.city, r.vehicle, r.id].join(' ').toLowerCase().includes(s)),
    );
  }, [db.riders, q, tab]);

  const r = db.riders.find((x) => x.id === openId);
  const rOrders = r ? db.orders.filter((o) => o.riderId === r.id) : [];
  const due = db.riders.reduce((s, x) => s + x.earningsDue, 0);

  return (
    <>
      <PageHeader title="Riders" sub="Delivery riders, their KYC, live status and payouts" actions={<Link className="btn ghost" to="/settlements">Rider payouts</Link>} />
      <div className="stats">
        <Stat label="Online" value={db.riders.filter((x) => x.status === 'Online').length} tone="green" />
        <Stat label="On delivery" value={db.riders.filter((x) => x.status === 'OnDelivery').length} tone="amber" />
        <Stat label="Waiting for KYC" value={db.riders.filter((x) => x.verification === 'Pending').length} tone="red" />
        <Stat label="Rider payment due" value={inr(due)} tone="blue" />
      </div>
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.riders.length },
            { value: 'Online', label: 'Online' },
            { value: 'OnDelivery', label: 'On delivery' },
            { value: 'Offline', label: 'Offline' },
            { value: 'Pending', label: 'KYC waiting', count: db.riders.filter((x) => x.verification === 'Pending').length },
          ]} />
          <Search value={q} onChange={setQ} placeholder="Search rider, phone, vehicle" />
        </div>
        <DataTable
          rows={list}
          rowKey={(x) => x.id}
          onRowClick={(x) => setOpenId(x.id)}
          csvName="riders"
          columns={[
            { key: 'name', label: 'Rider', value: (x) => x.name, render: (x) => <><strong>{x.name}</strong><div className="small muted">{x.id}, {x.phone}</div></> },
            { key: 'veh', label: 'Vehicle', value: (x) => x.vehicle, render: (x) => <span className="small">{x.vehicle}</span> },
            { key: 'city', label: 'City', value: (x) => x.city, render: (x) => x.city },
            { key: 'del', label: 'Deliveries', num: true, value: (x) => x.deliveries, render: (x) => x.deliveries },
            { key: 'due', label: 'Due', num: true, value: (x) => x.earningsDue, render: (x) => inr(x.earningsDue) },
            { key: 'paid', label: 'Paid', num: true, value: (x) => x.earningsPaid, render: (x) => inr(x.earningsPaid) },
            { key: 'kyc', label: 'KYC', value: (x) => x.verification, render: (x) => <Badge value={x.verification} /> },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>
      <Drawer open={!!r} title={r?.name ?? ''} onClose={() => setOpenId(null)} footer={r && (
        <div className="row gap">
          {r.verification !== 'Verified' && <button className="btn primary" onClick={() => setRiderVerification(r.id, 'Verified')}>Approve rider</button>}
          {r.verification !== 'Rejected' && <button className="btn danger" onClick={() => setRiderVerification(r.id, 'Rejected')}>Reject</button>}
        </div>
      )}>
        {r && (
          <>
            <KV items={[
              ['Rider ID', r.id],
              ['Phone', r.phone],
              ['Vehicle', r.vehicle],
              ['City', r.city],
              ['Rating', `★ ${r.rating}`],
              ['KYC', <Badge value={r.verification} />],
              ['Joined', date(r.joinedAt)],
            ]} />
            <h4>Rider payment</h4>
            <KV items={[
              ['Due now', inr(r.earningsDue)],
              ['Paid so far', inr(r.earningsPaid)],
              ['Bank', `${r.bank.bank} ••${r.bank.accountLast4}, ${r.bank.ifsc}`],
            ]} />
            <h4>Deliveries ({rOrders.length})</h4>
            {rOrders.map((o) => (
              <div key={o.id} className="mini-card row between">
                <div><strong>{o.id}</strong><div className="small muted">From {o.partnerName} to {o.customerName}</div></div>
                <Badge value={o.status} />
              </div>
            ))}
          </>
        )}
      </Drawer>
    </>
  );
}
