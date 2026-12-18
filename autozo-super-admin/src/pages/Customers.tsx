import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, KV, PageHeader, Search, Tabs } from '../components/ui';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { setCustomerStatus } from '../services/admin.service';
import { date, dateTime, inr } from '../lib';

export function CustomersPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'Active' | 'Blocked'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.customers.filter(
      (c) =>
        (tab === 'all' || c.status === tab) &&
        (!s || [c.name, c.phone, c.city, c.pincode, c.id, ...c.vehicles.map((v) => v.plateNumber ?? '')].join(' ').toLowerCase().includes(s)),
    );
  }, [db.customers, q, tab]);

  const open = db.customers.find((c) => c.id === openId);
  const orders = open ? db.orders.filter((o) => o.customerId === open.id) : [];

  return (
    <>
      <PageHeader title="Customers" sub="People who log in with OTP on the customer app" />
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.customers.length },
            { value: 'Active', label: 'Active', count: db.customers.filter((c) => c.status === 'Active').length },
            { value: 'Blocked', label: 'Blocked', count: db.customers.filter((c) => c.status === 'Blocked').length },
          ]} />
          <Search value={q} onChange={setQ} placeholder="Search name, phone, pincode, number plate" />
        </div>
        <DataTable
          rows={list}
          rowKey={(c) => c.id}
          onRowClick={(c) => setOpenId(c.id)}
          csvName="customers"
          bulkActions={[
            { label: 'Block', danger: true, run: (rows) => rows.forEach((c) => setCustomerStatus(c.id, 'Blocked')) },
            { label: 'Unblock', run: (rows) => rows.forEach((c) => setCustomerStatus(c.id, 'Active')) },
          ]}
          columns={[
            { key: 'name', label: 'Customer', value: (c) => c.name, render: (c) => <><strong>{c.name}</strong><div className="small muted">{c.id} · {c.phone}</div></> },
            { key: 'city', label: 'Location', value: (c) => `${c.city} ${c.pincode}`, render: (c) => <>{c.city}<div className="small muted">{c.pincode}</div></> },
            { key: 'veh', label: 'Vehicles', value: (c) => c.vehicles.map((v) => `${v.brand} ${v.model} ${v.plateNumber}`).join('; '), render: (c) => c.vehicles.map((v) => <div key={v.plateNumber} className="small">{v.brand} {v.model} <span className="muted">{v.plateNumber}</span></div>) },
            { key: 'orders', label: 'Orders', num: true, value: (c) => c.orders, render: (c) => c.orders },
            { key: 'spent', label: 'Spent', num: true, value: (c) => c.spent, render: (c) => inr(c.spent) },
            { key: 'joined', label: 'Joined', value: (c) => c.joinedAt, render: (c) => date(c.joinedAt) },
            { key: 'status', label: 'Status', value: (c) => c.status, render: (c) => <Badge value={c.status} /> },
          ]}
        />
      </Card>

      <Drawer open={!!open} title={open?.name ?? ''} onClose={() => setOpenId(null)} footer={open && (
        open.status === 'Active'
          ? <button className="btn danger" onClick={() => setCustomerStatus(open.id, 'Blocked')}>Block customer</button>
          : <button className="btn primary" onClick={() => setCustomerStatus(open.id, 'Active')}>Unblock customer</button>
      )}>
        {open && (
          <>
            <KV items={[
              ['Customer ID', open.id],
              ['Phone', open.phone],
              ['Location', `${open.city} ${open.pincode} (GPS)`],
              ['Status', <Badge value={open.status} />],
              ['Joined', date(open.joinedAt)],
              ['Total spent', inr(open.spent)],
            ]} />
            <h4>Saved vehicles</h4>
            {open.vehicles.map((v) => (
              <div key={v.plateNumber} className="mini-card">
                <strong>{v.brand} {v.model} {v.variant}</strong>
                <span className="small muted">{v.year} · {v.fuel} · {v.plateNumber}</span>
              </div>
            ))}
            <h4>Orders ({orders.length})</h4>
            {orders.map((o) => (
              <div key={o.id} className="mini-card row between">
                <div><strong>{o.id}</strong><div className="small muted">{categoryName(o.categoryId)} · {dateTime(o.createdAt)}</div></div>
                <div className="right"><div>{inr(o.total)}</div><Badge value={o.status} /></div>
              </div>
            ))}
          </>
        )}
      </Drawer>
    </>
  );
}
