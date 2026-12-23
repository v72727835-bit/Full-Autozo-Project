import { DataTable } from '../components/DataTable';
import { useMemo, useState } from 'react';
import { AskButton, Badge, Card, Drawer, Field, KV, PageHeader, Search, Tabs, Toggle } from '../components/ui';
import { canEdit, categoryName, save, useDb } from '../services/admin';
import { BankCheck, Papers } from '../components/Review';
import { date, inr, many, rated } from '../lib';
import type { CategoryId, Partner, Verification } from '../types';

export function PartnersPage() {
  const db = useDb();
  const may = canEdit(db, 'people');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | Verification>('all');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const emptyForm = { name: '', owner: '', phone: '', type: 'Garage', categories: [] as CategoryId[], city: '', pincode: '', serviceRadiusKm: 10, specialist: '', gstin: '' };
  const [form, setForm] = useState(emptyForm);
  const formOk = form.name.trim() && form.owner.trim() && form.phone.length === 10 && form.city.trim() && form.categories.length > 0 && /^\d{6}$/.test(form.pincode);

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
      <PageHeader title="Business partners" sub="Dealers, distributors, retailers, garages, washing, towing, RTO and insurance partners" actions={may && <button className="btn primary" onClick={() => { setForm(emptyForm); setAdding(true); }}>Add partner</button>} />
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
          columns={[
            { key: 'name', label: 'Business', value: (x) => x.name, render: (x) => <><strong>{x.name}</strong>{x.whiteLabelId && <span className="tag">White label</span>}<div className="small muted">{x.type}{x.specialist ? `, ${x.specialist}` : ''}</div></> },
            { key: 'cats', label: 'Categories', value: (x) => x.categories.map(categoryName).join('; '), render: (x) => x.categories.map((c) => <span key={c} className="chip">{categoryName(c)}</span>) },
            { key: 'area', label: 'Area', value: (x) => `${x.city} ${x.pincode}`, render: (x) => <>{x.city} {x.pincode}<div className="small muted">{x.serviceRadiusKm} km radius</div></> },
            { key: 'rating', label: 'Rating', num: true, value: (x) => x.rating, render: (x) => x.rating || 'New' },
            { key: 'orders', label: 'Orders', num: true, value: (x) => x.orders, render: (x) => x.orders },
            { key: 'ver', label: 'Verification', value: (x) => x.verification, render: (x) => <><Badge value={x.verification} />{x.pendingCategories.length > 0 && <div className="small muted">Wants a new category</div>}</> },
            { key: 'status', label: 'Status', value: (x) => x.status, render: (x) => <Badge value={x.status} /> },
          ]}
        />
      </Card>

      <Drawer open={!!p} title={p?.name ?? ''} onClose={() => setOpenId(null)} footer={p && may && (
        <div className="row gap wrap">
          {p.verification !== 'Verified' && <button className="btn primary" onClick={() => void save('setPartnerVerification', { id: p.id, status: 'Verified' }, `${p.name} is approved`)}>Approve partner</button>}
          {p.verification !== 'Rejected' && <AskButton danger label={p.verification === 'Verified' ? 'Take approval back' : 'Reject'} ask="What must they correct? They see this." min={5} onGo={(note) => save('setPartnerVerification', { id: p.id, status: 'Rejected', note })} />}
          {p.status === 'Active' ? <button className="btn ghost" onClick={() => void save('setPartnerStatus', { id: p.id, status: 'Blocked' }, 'Partner is paused')}>Pause partner</button> : <button className="btn ghost" onClick={() => void save('setPartnerStatus', { id: p.id, status: 'Active' }, 'Partner is active')}>Activate</button>}
        </div>
      )}>
        {p && (
          <>
            <KV items={[
              ['Partner ID', p.id],
              ['Owner', `${p.owner}, ${p.phone}`],
              ['Business type', p.type],
              ['Categories', p.categories.map(categoryName).join(', ')],
              ['Address', [p.address, p.city, p.pincode].filter(Boolean).join(', ')],
              ['GSTIN', p.gstin || 'Not given'],
              ['PAN', p.pan || 'Not given'],
              ['Rating', `${rated(p)}, ${many(p.orders, 'order')}`],
              ['Verification', <Badge value={p.verification} />],
              ['Joined', date(p.joinedAt)],
              ['White label', wl ? `${wl.name} (${wl.status})` : 'No'],
            ]} />
            {p.pendingCategories.length > 0 && <h4>New category asked</h4>}
            {p.pendingCategories.map((c) => (
              <div key={c} className="mini-card row between"><span>{categoryName(c)}</span>{may && <span className="row gap-sm"><button className="btn primary small" onClick={() => void save('decideCategory', { id: p.id, categoryId: c, ok: true }, 'Category added')}>Allow</button><button className="btn ghost small" onClick={() => void save('decideCategory', { id: p.id, categoryId: c, ok: false }, 'They are told')}>No</button></span>}</div>
            ))}
            <h4>KYC documents</h4>
            <Papers kind="partner" id={p.id} documents={p.documents} />
            <h4>Bank account for payouts</h4>
            <BankCheck key={p.id} kind="partner" id={p.id} bank={p.bank} />
            {may && <PartnerSettings key={`s${p.id}`} p={p} min={db.settings.minRadiusKm} max={db.settings.maxRadiusKm} />}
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
        <button className="btn primary" disabled={!formOk} onClick={async () => { if ((await save('addPartner', form, 'Added. The owner logs in with this mobile number and uploads the papers.')).ok) { setAdding(false); setTab('Pending'); } }}>Add partner</button>
      }>
        <div className="stack">
          <Field label="Business name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="row gap">
            <Field label="Owner"><input className="input" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} /></Field>
            <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} inputMode="numeric" placeholder="10 digits" /></Field>
          </div>
          <Field label="Business type">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {['Authorised dealer', 'Distributor', 'Retailer', 'Garage', 'Washing centre', 'Battery dealer', 'Tyre dealer', 'Towing', 'RTO agent', 'Insurance advisor'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field group label="Categories">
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
          <Field label={`Service area: ${form.serviceRadiusKm} km`}><input type="range" min={db.settings.minRadiusKm} max={db.settings.maxRadiusKm} value={form.serviceRadiusKm} onChange={(e) => setForm({ ...form, serviceRadiusKm: Number(e.target.value) })} /></Field>
          <Field label="GSTIN (optional)"><input className="input" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></Field>
        </div>
      </Drawer>
    </>
  );
}

function PartnerSettings({ p, min, max }: { p: Partner; min: number; max: number }) {
  const [f, setF] = useState({ serviceRadiusKm: p.serviceRadiusKm, specialist: p.specialist ?? '', photoProofRequired: p.photoProofRequired });
  const changed = f.serviceRadiusKm !== p.serviceRadiusKm || f.specialist !== (p.specialist ?? '') || f.photoProofRequired !== p.photoProofRequired;
  return (
    <div className="stack">
      <h4>Settings</h4>
      <Field label={`Service area: ${f.serviceRadiusKm} km`}><input type="range" min={min} max={max} value={f.serviceRadiusKm} onChange={(e) => setF({ ...f, serviceRadiusKm: Number(e.target.value) })} /></Field>
      <Field label="Specialist (shown to customers)"><input className="input" value={f.specialist} maxLength={120} placeholder="e.g. Engine and AC specialist" onChange={(e) => setF({ ...f, specialist: e.target.value })} /></Field>
      {p.categories.includes('washing') && <Toggle checked={f.photoProofRequired} onChange={(v) => setF({ ...f, photoProofRequired: v })} label="Before and after photo or video for every wash" />}
      {changed && <button className="btn primary small" onClick={() => void save('updatePartner', { id: p.id, ...f }, 'Saved')}>Save changes</button>}
    </div>
  );
}
