import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, KV, PageHeader, Search, Tabs } from '../components/ui';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { dateTime, inr } from '../lib';
import type { InquiryStatus } from '../types';

export function InquiriesPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | InquiryStatus>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.inquiries.filter(
      (i) =>
        (tab === 'all' || i.status === tab) &&
        (!s || [i.id, i.customerName, i.vehicle.brand, i.vehicle.model, i.vehicle.plateNumber ?? '', ...i.items].join(' ').toLowerCase().includes(s)),
    );
  }, [db.inquiries, q, tab]);
  const iq = db.inquiries.find((x) => x.id === openId);
  const count = (s: InquiryStatus) => db.inquiries.filter((x) => x.status === s).length;

  return (
    <>
      <PageHeader title="Inquiries & quotes" sub="Customers ask, partners send quotes, and the customer books the one they like" />
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.inquiries.length },
            { value: 'Sent', label: 'Waiting for quotes', count: count('Sent') },
            { value: 'Quoted', label: 'Quoted', count: count('Quoted') },
            { value: 'Booked', label: 'Booked', count: count('Booked') },
            { value: 'Expired', label: 'Expired', count: count('Expired') },
            { value: 'Cancelled', label: 'Cancelled', count: count('Cancelled') },
          ]} />
          <Search value={q} onChange={setQ} placeholder="Search inquiry, customer, vehicle, part" />
        </div>
        <DataTable
          rows={list}
          rowKey={(i) => i.id}
          onRowClick={(i) => setOpenId(i.id)}
          csvName="inquiries"
          columns={[
            { key: 'id', label: 'Inquiry', value: (i) => i.createdAt, render: (i) => <><strong>{i.id}</strong><div className="small muted">{categoryName(i.categoryId)}, {dateTime(i.createdAt)}</div></> },
            { key: 'cust', label: 'Customer', value: (i) => i.customerName, render: (i) => <>{i.customerName}<div className="small muted">{i.pincode}</div></> },
            { key: 'veh', label: 'Vehicle', value: (i) => `${i.vehicle.brand} ${i.vehicle.model} ${i.vehicle.plateNumber ?? ''}`, render: (i) => <>{i.vehicle.brand} {i.vehicle.model}<div className="small muted">{i.vehicle.year}, {i.vehicle.plateNumber}</div></> },
            { key: 'need', label: 'Need', value: (i) => i.items.join('; '), render: (i) => <span className="small">{i.items.join(', ')}</span> },
            { key: 'q', label: 'Quotes', num: true, value: (i) => i.quotes.length, render: (i) => i.quotes.length },
            { key: 'best', label: 'Best price', num: true, value: (i) => (i.quotes.length ? Math.min(...i.quotes.map((x) => x.price + x.deliveryFee)) : 0), render: (i) => (i.quotes.length ? inr(Math.min(...i.quotes.map((x) => x.price + x.deliveryFee))) : '—') },
            { key: 'status', label: 'Status', value: (i) => i.status, render: (i) => <Badge value={i.status} /> },
          ]}
        />
      </Card>
      <Drawer open={!!iq} title={iq ? `Inquiry ${iq.id}` : ''} onClose={() => setOpenId(null)}>
        {iq && (
          <>
            <KV items={[
              ['Customer', iq.customerName],
              ['Category', categoryName(iq.categoryId)],
              ['Vehicle', `${iq.vehicle.brand} ${iq.vehicle.model} ${iq.vehicle.variant} ${iq.vehicle.year} (${iq.vehicle.fuel})`],
              ['Number plate', iq.vehicle.plateNumber ?? '—'],
              ['Need', iq.items.join(', ')],
              ['Pincode', iq.pincode],
              ['Status', <Badge value={iq.status} />],
              ['Created', dateTime(iq.createdAt)],
            ]} />
            <h4>Quotes compared ({iq.quotes.length})</h4>
            {!iq.quotes.length && <p className="muted small">No partner has sent a quote yet.</p>}
            {iq.quotes.length > 0 && (
              <table className="table compact">
                <thead><tr><th>Partner</th><th>Part</th><th>Stock</th><th className="num">Price</th><th className="num">ETA</th></tr></thead>
                <tbody>
                  {iq.quotes.map((x) => (
                    <tr key={x.id} className={x.selected ? 'row-selected' : ''}>
                      <td>{x.partnerName}{x.selected && <span className="tag">Booked</span>}<div className="small muted">Warranty {x.warrantyMonths ? `${x.warrantyMonths} mo` : 'none'}</div></td>
                      <td className="small">{x.partSource ? <><Badge value={x.partSource} tone={x.partSource === 'OEM' ? 'green' : x.partSource === 'OES' ? 'blue' : 'grey'} /> {x.partBrand}<div className="muted">{x.partNumber}</div></> : '—'}</td>
                      <td>{x.stock ? <><Badge value={x.stock} />{x.stockQty !== undefined && <div className="small muted">{x.stockQty} pcs</div>}</> : '—'}</td>
                      <td className="num">{inr(x.price)}<div className="small muted">+{inr(x.deliveryFee)} delivery</div></td>
                      <td className="num">{x.etaMins} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}
