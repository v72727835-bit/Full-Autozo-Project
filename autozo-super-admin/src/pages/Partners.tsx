import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { Badge, Card, Drawer, Field, KV, PageHeader, Search, Tabs, Toggle } from '../components/ui';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { addPartner, setPartnerStatus, setPartnerVerification, updatePartner } from '../services/admin.service';
import { date, inr } from '../lib';
import type { CategoryId, Verification } from '../types';

export function PartnersPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | Verification>('all');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const emptyForm = { name: '', owner: '', phone: '', type: 'Garage', categories: [] as CategoryId[], city: '', pincode: '', serviceRadiusKm: 10, specialist: '', gstin: '' };
  const [form, setForm] = useState(emptyForm);
  const formOk = form.name.trim() && form.owner.trim() && form.phone.trim() && form.categories.length > 0 && /^\d{6}$/.test(form.pincode);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.partners.filter(
      (p) =>
        (tab === 'all' || p.verification === tab) &&
        (cat === 'all' || p.categories.includes(cat)) &&
        (!s || [p.name, p.owner, p.phone, p.city, p.pincode, p.type, p.specialist ?? ''].join(' ').toLowerCase().includes(s)),
    );
  }, [db.partners, q, tab, cat]);

  const p = db.partners.find((x) => x.id === openId);
  const pOrders = p ? db.orders.filter((o) => o.partnerId === p.id) : [];
  const wl = p?.whiteLabelId ? db.whiteLabels.find((w) => w.id === p.whiteLabelId) : undefined;

  return (
    <>
      <PageHeader title="Business Partners" sub="Dealers, distributors, retailers, garages, washing, towing, RTO and insurance partners" actions={<button className="btn primary" onClick={() => { setForm(emptyForm); setAdding(true); }}>+ Add partner</button>} />
      <Card>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} options={[
            { value: 'all', label: 'All', count: db.partners.length },
            { value: 'Pending', label: 'Waiting', count: db.partners.filter((x) => x.verification === 'Pending').length },
            { value: 'Verified', label: 'Verified', count: db.partners.filter((x) => x.verification === 'Verified').length },
            { value: 'Rejected', label: 'Rejected', count: db.partners.filter((x) => x.verification === 'Rejected').length },
          ]} />
          <div className="row gap">
            <select className="input" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Search value={q} onChange={setQ} placeholder="Search name, owner, city, specialist" />
          </div>
        </div>
        <DataTable
          rows={list}
          rowKey={(x) => x.id}
          onRowClick={(x) => setOpenId(x.id)}
          csvName="business-partners"
          bulkActions={[
            { label: 'Approve', run: (rows) => rows.forEach((x) => setPartnerVerification(x.id, 'Verified')) },
            { label: 'Reject', danger: true, run: (rows) => rows.forEach((x) => setPartnerVerification(x.id, 'Rejected')) },
          ]}
          columns={[
            { key: 'name', label: 'Business', value: (x) => x.name, render: (x) => <><strong>{x.name}</strong>{x.whiteLabelId && <span className="tag">White label</span>}<div className="small muted">{x.type}{x.specialist ? ` · ${x.specialist}` : ''}</div></> },
            { key: 'cats', label: 'Categories', value: (x) => x.categories.map(categoryName).join('; '), render: (x) => x.categories.map((c) => <span key={c} className="chip">{categoryName(c)}</span>) },
            { key: 'area', label: 'Area', value: (x) => `${x.city} ${x.pincode}`, render: (x) => <>{x.city} {x.pincode}<div className="small muted">{x.serviceRadiusKm} km radius</div></> },
            { key: 'rating', label: 'Rating', num: true, value: (x) => x.rating, render: (x) => `★ ${x.rating}` },
            { key: 'orders', label: 'Orders', num: true, value: (x) => x.orders, render: (x) => x.orders },
            { key: 'ver', label: 'Verification', value: (x) => x.verification, render: (x) => <Badge value={x.verification} /> },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>

      <Drawer open={!!p} title={p?.name ?? ''} onClose={() => setOpenId(null)} footer={p && (
        <div className="row gap wrap">
          {p.verification !== 'Verified' && <button className="btn primary" onClick={() => setPartnerVerification(p.id, 'Verified')}>Approve partner</button>}
          {p.verification !== 'Rejected' && <button className="btn danger" onClick={() => setPartnerVerification(p.id, 'Rejected')}>Reject</button>}
          {p.verification === 'Verified' && (p.status === 'Active'
            ? <button className="btn ghost" onClick={() => setPartnerStatus(p.id, 'Blocked')}>Pause partner</button>
            : <button className="btn ghost" onClick={() => setPartnerStatus(p.id, 'Active')}>Activate</button>)}
        </div>
      )}>
        {p && (
          <>
            <KV items={[
              ['Partner ID', p.id],
              ['Owner', `${p.owner} · ${p.phone}`],
              ['Business type', p.type],
              ['Categories', p.categories.map(categoryName).join(', ')],
              ['Location', `${p.city} ${p.pincode}`],
              ['GSTIN', p.gstin ?? 'Not given'],
              ['Rating', `★ ${p.rating} · ${p.orders} orders`],
              ['Verification', <Badge value={p.verification} />],
              ['Joined', date(p.joinedAt)],
              ['White label', wl ? `${wl.name} (${wl.status})` : 'No'],
            ]} />
            <h4>KYC documents</h4>
            <div className="doc-list">
              {p.documents.map((d) => (
                <div key={d.name} className="mini-card row between">
                  <span>{d.name}</span>
                  <Badge value={d.ok ? 'Verified' : 'Pending'} />
                </div>
              ))}
            </div>
            <h4>Settings</h4>
            <Field label={`Service area: ${p.serviceRadiusKm} km (5 to 50 km)`}>
              <input type="range" min={5} max={50} step={1} value={p.serviceRadiusKm} onChange={(e) => updatePartner(p.id, { serviceRadiusKm: Number(e.target.value) })} />
            </Field>
            <Field label="Specialist (shown to customers)">
              <input className="input" value={p.specialist ?? ''} placeholder="e.g. Engine & AC specialist" onChange={(e) => updatePartner(p.id, { specialist: e.target.value })} />
            </Field>
            {p.categories.includes('washing') && (
              <Toggle checked={p.photoProofRequired} onChange={(v) => updatePartner(p.id, { photoProofRequired: v })} label="Before / after photo or video required for every wash" />
            )}
            <h4>Bank account for payouts</h4>
            <KV items={[
              ['Account holder', p.bank.holder],
              ['Bank', `${p.bank.bank} ····${p.bank.accountLast4}`],
              ['IFSC', p.bank.ifsc],
            ]} />
            <Toggle checked={p.bank.autoUpdate} onChange={(v) => updatePartner(p.id, { bankAutoUpdate: v })} label="Bank auto update (payout goes automatically after settlement)" />
            <h4>Recent orders</h4>
            {pOrders.slice(0, 6).map((o) => (
              <div key={o.id} className="mini-card row between">
                <div><strong>{o.id}</strong><div className="small muted">{o.customerName}</div></div>
                <div className="right"><div>{inr(o.total)}</div><Badge value={o.status} /></div>
              </div>
            ))}
          </>
        )}
      </Drawer>
      <Drawer open={adding} title="Add business partner" onClose={() => setAdding(false)} footer={
        <button className="btn primary" disabled={!formOk} onClick={() => { addPartner(form); setAdding(false); setTab('Pending'); }}>Save (goes to Waiting)</button>
      }>
        <div className="stack">
          <Field label="Business name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="row gap">
            <Field label="Owner"><input className="input" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} /></Field>
            <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91" /></Field>
          </div>
          <Field label="Business type">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {['Authorised dealer', 'Distributor', 'Retailer', 'Garage', 'Washing centre', 'Battery dealer', 'Tyre dealer', 'Towing', 'RTO agent', 'Insurance advisor'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Categories">
            <div className="row gap-sm wrap">
              {db.categories.map((c) => (
                <label key={c.id} className="check-chip">
                  <input type="checkbox" checked={form.categories.includes(c.id)} onChange={(e) => setForm({ ...form, categories: e.target.checked ? [...form.categories, c.id] : form.categories.filter((x) => x !== c.id) })} /> {c.name}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Specialist (optional)"><input className="input" value={form.specialist} onChange={(e) => setForm({ ...form, specialist: e.target.value })} placeholder="e.g. Battery & alternator" /></Field>
          <div className="row gap">
            <Field label="City"><input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
            <Field label="Pincode"><input className="input" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          <Field label={`Service area: ${form.serviceRadiusKm} km`}><input type="range" min={5} max={50} value={form.serviceRadiusKm} onChange={(e) => setForm({ ...form, serviceRadiusKm: Number(e.target.value) })} /></Field>
          <Field label="GSTIN (optional)"><input className="input" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></Field>
        </div>
      </Drawer>
    </>
  );
}
