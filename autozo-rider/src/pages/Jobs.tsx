import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDb } from '../services/db';
import { isActive, setOnline, setRadius, visibleOffers } from '../services/rider.service';
import { inr } from '../lib';
import type { DeliveryJob } from '../types';
import { Card, Empty, PageHeader, Search, Tabs } from '../components/ui';
import { JobCard } from '../components/JobCard';

type Tab = 'new' | 'active' | 'done' | 'failed';

export function JobsPage() {
  const db = useDb();
  const r = db.rider!;
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? 'new';
  const [q, setQ] = useState('');
  const offers = visibleOffers(db);
  const outside = db.jobs.filter((j) => j.status === 'Offered' && j.toPickupKm > r.serviceRadiusKm);
  const lists: Record<Tab, DeliveryJob[]> = {
    new: offers,
    active: db.jobs.filter(isActive),
    done: db.jobs.filter((j) => j.status === 'Delivered').sort((a, b) => (a.deliveredAt! < b.deliveredAt! ? 1 : -1)),
    failed: db.jobs.filter((j) => j.status === 'Returned'),
  };
  const s = q.trim().toLowerCase();
  const rows = lists[tab].filter((j) => !s || [j.id, j.orderId, j.pickup.name, j.drop.area, j.drop.name, ...j.items.map((i) => i.name)].some((x) => x.toLowerCase().includes(s)));

  return (
    <>
      <PageHeader title="Delivery jobs" sub="Jobs come from shops inside your work area. Take one at a time." />
      <div className="toolbar">
        <Tabs<Tab> value={tab} onChange={(t) => setParams(t === 'new' ? {} : { tab: t })} options={[
          { value: 'new', label: 'New', count: lists.new.length },
          { value: 'active', label: 'Active', count: lists.active.length },
          { value: 'done', label: 'Delivered', count: lists.done.length },
          { value: 'failed', label: 'Not delivered', count: lists.failed.length },
        ]} />
        {tab !== 'new' && <Search value={q} onChange={setQ} placeholder="Search job, order, shop, area…" />}
      </div>

      {tab === 'new' && (
        <Card>
          <div className="stack" style={{ gap: 8 }}>
            <strong>Work area: {r.serviceRadiusKm} km from {r.baseArea}</strong>
            <input type="range" min={5} max={50} step={1} value={r.serviceRadiusKm} onChange={(e) => setRadius(Number(e.target.value))} style={{ width: '100%' }} aria-label="Work area" />
            <div className="small muted">{outside.length ? `${outside.length} more job${outside.length > 1 ? 's' : ''} outside this area (up to ${Math.max(...outside.map((j) => j.toPickupKm))} km). Widen your area to see ${outside.length > 1 ? 'them' : 'it'}.` : 'You see every job inside this area.'}</div>
          </div>
        </Card>
      )}
      {tab === 'new' && r.verification !== 'Verified' && <div className="banner warn">Jobs start after Autozo verifies your documents.</div>}
      {tab === 'new' && r.verification === 'Verified' && !r.online && (
        <div className="banner warn"><span className="grow">You are offline.</span><button className="btn primary small" onClick={() => setOnline(true)}>Go online</button></div>
      )}
      {tab === 'new' && lists.active.length > 0 && offers.length > 0 && <div className="banner warn">Finish your current delivery before you accept a new one.</div>}
      {tab === 'done' && rows.length > 0 && <p className="small muted">{rows.length} deliveries · {inr(rows.reduce((t, j) => t + j.fee, 0))} earned</p>}

      {!rows.length && <Empty text={tab === 'new' ? 'No new jobs right now.' : 'Nothing here.'} />}
      <div className="cards">
        {rows.map((j) => <JobCard key={j.id} j={j} offer={tab === 'new'} />)}
      </div>
    </>
  );
}
