import { useState } from 'react';
import { AskButton, Badge, Card, Drawer, Empty, Field, KV, PageHeader, Search, Tabs, Toggle } from '../components/ui';
import { BankCheck, Papers } from '../components/Review';
import { Icon } from '../components/Icon';
import { canEdit, categoryName, save, useDb } from '../services/admin';
import { link } from '../services/live';
import { date, dateTime, inr } from '../lib';
import type { StoreData, WhiteLabelBusiness } from '../types';

type Filter = 'all' | WhiteLabelBusiness['status'];
const Logo = ({ w, big }: { w: WhiteLabelBusiness; big?: boolean }) => <span className={`wl-logo ${big ? 'big' : ''}`} style={{ background: w.logoUrl ? '#fff' : w.logoColor, color: '#fff' }}>{w.logoUrl ? <img src={link(w.logoUrl)} alt="" /> : w.logoText || w.name.slice(0, 2).toUpperCase()}</span>;

export function WhiteLabelPage() {
  const db = useDb();
  const may = canEdit(db, 'stores');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Filter>('all');
  const [viewId, setViewId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const w = db.whiteLabels.find((x) => x.id === viewId);
  const n = (s: Filter) => db.whiteLabels.filter((x) => x.status === s).length;
  const s = q.trim().toLowerCase();
  const list = db.whiteLabels.filter((x) => (tab === 'all' || x.status === tab) && (!s || [x.name, x.owner, x.phone, x.city, x.slug, x.domain ?? ''].join(' ').toLowerCase().includes(s)));
  return (
    <>
      <PageHeader title="White label stores" sub="Each business sells under its own name, logo, payment gateway and tax. It goes live after you approve it." actions={may && <button className="btn primary" onClick={() => setAdding(true)}>Add store</button>} />
      <div className="toolbar">
        <Tabs value={tab} onChange={setTab} options={[{ value: 'all', label: 'All', count: db.whiteLabels.length }, { value: 'Review', label: 'To approve', count: n('Review') }, { value: 'Live', label: 'Live', count: n('Live') }, { value: 'Setup', label: 'Setting up', count: n('Setup') }, { value: 'Paused', label: 'Paused', count: n('Paused') }]} />
        <Search value={q} onChange={setQ} placeholder="Search store, owner, phone, city" />
      </div>
      {!list.length && <Card><Empty text={db.whiteLabels.length ? 'No store here.' : 'No store yet. Owners can also register by themselves on the store site.'} /></Card>}
      <div className="wl-grid">
        {list.map((x) => (
          <Card key={x.id} className="wl-card">
            <div className="row gap"><Logo w={x} /><div className="grow"><strong>{x.name}</strong><div className="small muted">{x.owner}, {x.city}</div></div><Badge value={x.status} /></div>
            <div className="wl-facts">
              <div><span className="small muted">Area</span><strong>{x.serviceRadiusKm} km</strong></div><div><span className="small muted">Payments</span><strong>{x.gatewayConnected ? x.gateway : 'Cash only'}</strong></div>
              <div><span className="small muted">Orders</span><strong>{x.orders}</strong></div><div><span className="small muted">Sales</span><strong>{inr(x.sales)}</strong></div>
            </div>
            <div className="checklist">{x.checklist.map((c) => <span key={c.key} className={c.ok ? 'ok' : 'todo'}><Icon name={c.ok ? 'check' : 'open'} size={15} bold={c.ok} />{c.label}</span>)}</div>
            <div className="row gap"><button className={`btn ${x.status === 'Review' ? 'primary' : 'ghost'} small`} onClick={() => setViewId(x.id)}>{x.status === 'Review' ? 'Check and approve' : 'Open'}</button></div>
          </Card>
        ))}
      </div>
      <Drawer open={!!w} title={w?.name ?? ''} onClose={() => setViewId(null)} footer={w && may && (
        <div className="row gap wrap">
          {(w.status === 'Review' || w.status === 'Paused') && <button className="btn primary" onClick={() => void save('setStoreStatus', { id: w.id, status: 'Live' }, `${w.name} is live`)}>{w.status === 'Paused' ? 'Open the store again' : 'Approve and go live'}</button>}
          {w.status === 'Review' && <AskButton danger label="Send back" ask="What must the owner correct? They see this." onGo={(note) => save('setStoreStatus', { id: w.id, status: 'Setup', note }, 'The owner is told')} />}
          {w.status === 'Live' && <AskButton danger label="Pause store" ask="Why? The owner sees this. The store stops taking orders." onGo={(note) => save('setStoreStatus', { id: w.id, status: 'Paused', note }, 'Store is paused')} />}
        </div>
      )}>
        {w && <StoreDetails key={w.id} w={w} may={may} data={db.storeData[w.id]} />}
      </Drawer>
      {adding && <AddStore onClose={() => setAdding(false)} />}
    </>
  );
}

function StoreDetails({ w, may, data }: { w: WhiteLabelBusiness; may: boolean; data?: StoreData }) {
  const db = useDb();
  const [tab, setTab] = useState<'about' | 'papers' | 'terms' | 'private'>(w.status === 'Review' ? 'papers' : 'about');
  const [pct, setPct] = useState(w.commissionPercent === undefined ? '' : String(w.commissionPercent));
  const plan = db.plans.find((p) => p.id === w.subscription.planId);
  const usual = plan?.commissionPercent ?? db.settings.commissionPercent;
  return (
    <>
      <div className="wl-preview"><Logo w={w} big /><div><strong>{w.name}</strong><div className="small muted">{w.tagline || w.domain || w.slug}</div></div></div>
      {w.reviewNote && w.status !== 'Live' && <div className="banner">You wrote: {w.reviewNote}</div>}
      <Tabs value={tab} onChange={setTab} options={[{ value: 'about', label: 'About' }, ...(may ? [{ value: 'papers' as const, label: 'Papers and bank' }] : []), { value: 'terms', label: 'Terms' }, ...(may ? [{ value: 'private' as const, label: 'Private data' }] : [])]} />
      {tab === 'about' && (
        <>
          <KV items={[
            ['Owner', `${w.owner}, ${w.phone}`], ['Address', `${w.address}, ${w.city} ${w.pincode}`], ['Categories', w.categories.map(categoryName).join(', ')], ['Service area', `${w.serviceRadiusKm} km`],
            ['Payments', w.gatewayConnected ? `${w.gateway}, ${w.gatewayMode === 'own' ? 'their own account' : 'your account'}` : 'Online payment is not connected'], ['Pay on delivery', w.codEnabled ? 'Yes' : 'No'],
            ['Tax', `${w.gstin || 'GSTIN not given'}, ${w.taxPercent}% GST`], ['Riders', w.riderPayment === 'business' ? 'Their own riders' : 'Your riders, cost taken from the store'],
            ['Own domain', w.domain ? <>{w.domain} <Badge value={w.domainStatus ?? 'Waiting'} /></> : 'No'], ['Created', date(w.createdAt)],
          ]} />
          <h4>Branches</h4>
          {!w.branches.length && <p className="small muted">Only the main shop.</p>}
          {w.branches.map((b) => <div key={b.id} className="mini-card"><strong>{b.name}</strong><span className="small muted">{b.kind}, {b.address}, {b.city} {b.pincode}</span></div>)}
        </>
      )}
      {tab === 'papers' && (
        <>
          <KV items={[['GSTIN', w.gstin || 'Not given'], ['PAN', w.pan || 'Not given']]} />
          <h4>Documents</h4><Papers kind="store" id={w.id} documents={w.documents} />
          <h4>Bank account</h4><BankCheck kind="store" id={w.id} bank={w.bank} />
        </>
      )}
      {tab === 'terms' && (
        <div className="stack">
          <KV items={[['Plan', plan ? `${plan.name}, ${inr(plan.price)}` : 'Not chosen'], ...(w.subscription.renewsAt ? [['Renews on', date(w.subscription.renewsAt)] as [string, string]] : []), ['Commission', `${w.commissionPercent ?? usual}%`]]} />
          {may && (
            <>
              <Field label={`Special commission for this store (%). Empty means ${usual}%.`}><input className="input" type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} /></Field>
              <button className="btn primary small" onClick={() => void save('setStoreTerms', { id: w.id, commissionPercent: pct === '' ? null : Number(pct) }, 'Commission saved')}>Save commission</button>
              <Toggle checked={w.sharedAllowed} onChange={(v) => void save('setStoreTerms', { id: w.id, sharedAllowed: v }, 'Saved')} label="May take online payments on your gateway" />
              <p className="small muted">Then the customer's money comes to you first, and you pay the store from Settlements.</p>
              {w.domain && w.domainStatus !== 'Live' && <p className="small muted">{w.domain} opens by itself once the owner has pointed it to your server and the certificate is ready.</p>}
            </>
          )}
        </div>
      )}
      {tab === 'private' && (!data ? (
        <div className="stack">
          <p>Orders, customers and payments belong to this business. Open them only when the work needs it. You get 60 minutes, the reason is saved, and the owner gets a message.</p>
          <AskButton primary label="Open private data" ask="Why do you need it?" go="Open for 60 minutes" min={10} placeholder="e.g. Owner asked for help with order WL1042" onGo={(reason) => save('openStoreData', { id: w.id, reason }, 'Open for 60 minutes')} />
        </div>
      ) : (
        <>
          <div className="banner">Open until {dateTime(data.until)}. Reason: {data.reason} <button className="btn ghost small" onClick={() => void save('closeStoreData', { id: w.id }, 'Closed')}>Close now</button></div>
          <h4>Orders ({data.orders.length})</h4>
          {data.orders.map((o) => <div key={o.id} className="mini-card row between"><div><strong>{o.id}</strong><div className="small">{o.items}</div><div className="small muted">{o.customer}, {o.phone}, {dateTime(o.createdAt)}</div></div><div className="right"><div>{inr(o.total)}</div><Badge value={o.status} />{o.otpLocked && canEdit(db, 'orders') && <button className="btn ghost small" onClick={() => void save('unlockOtp', { id: o.id }, 'The OTP can be tried again')}>Unlock the OTP</button>}</div></div>)}
          <h4>Payments ({data.payments.length})</h4>
          {data.payments.map((p) => <div key={p.id} className="mini-card row between"><span>{p.orderId}, {p.gateway}<span className="small muted"> {dateTime(p.at)}</span></span><span className="right">{inr(p.amount)} <Badge value={p.status} /></span></div>)}
          <h4>Customers ({data.customers.length})</h4>
          {data.customers.map((c) => <div key={c.id} className="mini-card"><strong>{c.name || 'No name'}</strong><span className="small muted">{c.phone}{c.city ? `, ${c.city}` : ''}</span></div>)}
          <h4>Complaints ({data.complaints.length})</h4>
          {data.complaints.map((c) => <div key={c.id} className="mini-card"><div className="row between"><strong>{c.reason}</strong><Badge value={c.status} /></div><span className="small">{c.details}</span></div>)}
        </>
      ))}
    </>
  );
}

function AddStore({ onClose }: { onClose: () => void }) {
  const db = useDb();
  const [f, setF] = useState({ name: '', owner: '', phone: '', categories: [] as string[], address: '', city: '', pincode: '', serviceRadiusKm: 10 });
  const ok = f.name.trim().length > 2 && f.owner.trim().length > 2 && f.phone.length === 10 && f.categories.length && f.address.trim().length > 5 && f.pincode.length === 6;
  const text = (k: 'name' | 'owner' | 'address' | 'city', label: string) => <Field label={label}><input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>;
  const digits = (k: 'phone' | 'pincode', label: string, max: number) => <Field label={label}><input className="input" inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, '').slice(0, max) })} /></Field>;
  return (
    <Drawer open title="Add store" onClose={onClose} footer={<button className="btn primary" disabled={!ok} onClick={async () => { if ((await save('addStore', f, 'Added. The owner logs in with this mobile number and finishes the setup.')).ok) onClose(); }}>Add store</button>}>
      <div className="stack">
        {text('name', 'Store name')}
        <div className="row gap">{text('owner', 'Owner')}{digits('phone', 'Owner mobile, 10 digits', 10)}</div>
        <Field group label="What it sells"><div className="row gap-sm wrap">{db.categories.filter((c) => c.enabled).map((c) => <label key={c.id} className="check-chip"><input type="checkbox" checked={f.categories.includes(c.id)} onChange={(e) => setF({ ...f, categories: e.target.checked ? [...f.categories, c.id] : f.categories.filter((x) => x !== c.id) })} /> {c.name}</label>)}</div></Field>
        {text('address', 'Shop address')}
        <div className="row gap">{text('city', 'City')}{digits('pincode', 'Pincode', 6)}</div>
        <Field label={`Service area: ${f.serviceRadiusKm} km`}><input type="range" min={db.settings.minRadiusKm} max={db.settings.maxRadiusKm} value={f.serviceRadiusKm} onChange={(e) => setF({ ...f, serviceRadiusKm: Number(e.target.value) })} /></Field>
        <p className="small muted">Logo, payment gateway, GST and bank are filled by the owner, so nobody else has to hold them.</p>
      </div>
    </Drawer>
  );
}
