import { useState } from 'react';
import { Badge, Card, Drawer, Field, KV, PageHeader, Toggle } from '../components/ui';
import { Icon } from '../components/Icon';
import { categoryName } from '../mocks/data';
import { useDb } from '../services/db';
import { saveWhiteLabel } from '../services/admin.service';
import { date, inr } from '../lib';
import type { CategoryId, Gateway, WhiteLabelBusiness } from '../types';

const GATEWAYS: Gateway[] = ['Razorpay', 'Cashfree', 'PayU', 'PhonePe', 'Paytm'];
const COLORS = ['#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EF4444', '#EC4899', '#14B8A6'];

const blank = (): WhiteLabelBusiness => ({
  id: `WL${String(Date.now()).slice(-5)}`,
  name: '', owner: '', phone: '', city: '',
  logoColor: COLORS[3], logoText: '', categories: ['spare_parts'], serviceRadiusKm: 10,
  gateway: 'Razorpay', gatewayKeyId: '', gatewayConnected: false,
  gstin: '', taxPercent: 18, riderPayment: 'business',
  bank: { holder: '', bank: '', accountLast4: '', ifsc: '', autoUpdate: true },
  status: 'Setup', orders: 0, createdAt: new Date().toISOString(),
});

export function WhiteLabelPage() {
  const db = useDb();
  const [edit, setEdit] = useState<WhiteLabelBusiness | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const view = db.whiteLabels.find((w) => w.id === viewId);

  const set = <K extends keyof WhiteLabelBusiness>(k: K, v: WhiteLabelBusiness[K]) => edit && setEdit({ ...edit, [k]: v });
  const valid = edit && edit.name.trim() && edit.owner.trim() && edit.phone.trim();
  const steps = (w: WhiteLabelBusiness) => [
    { label: 'Logo', ok: !!w.logoText },
    { label: 'Payment gateway', ok: w.gatewayConnected },
    { label: 'GST and tax', ok: !!w.gstin },
    { label: 'Bank account', ok: !!w.bank.accountLast4 },
  ];

  return (
    <>
      <PageHeader title="White label" sub="A business runs Autozo under its own logo, payment gateway, tax and service area (5 to 50 km)" actions={<button className="btn primary" onClick={() => setEdit(blank())}>New white label business</button>} />
      <div className="wl-grid">
        {db.whiteLabels.map((w) => {
          const st = steps(w);
          const sales = db.orders.filter((o) => o.whiteLabelId === w.id && o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
          return (
            <Card key={w.id} className="wl-card">
              <div className="row gap">
                <span className="wl-logo" style={{ background: w.logoColor }}>{w.logoText || '?'}</span>
                <div className="grow">
                  <strong>{w.name}</strong>
                  <div className="small muted">{w.owner}, {w.city}</div>
                </div>
                <Badge value={w.status} tone={w.status === 'Live' ? 'green' : w.status === 'Paused' ? 'red' : 'amber'} />
              </div>
              <div className="wl-facts">
                <div><span className="small muted">Area</span><strong>{w.serviceRadiusKm} km</strong></div>
                <div><span className="small muted">Gateway</span><strong>{w.gateway}</strong></div>
                <div><span className="small muted">Tax</span><strong>{w.taxPercent}% GST</strong></div>
                <div><span className="small muted">Sales</span><strong>{inr(sales)}</strong></div>
              </div>
              <div className="checklist">
                {st.map((x) => <span key={x.label} className={x.ok ? 'ok' : 'todo'}><Icon name={x.ok ? 'check' : 'open'} size={15} bold={x.ok} />{x.label}</span>)}
              </div>
              <div className="row gap">
                <button className="btn ghost small" onClick={() => setViewId(w.id)}>Details</button>
                <button className="btn ghost small" onClick={() => setEdit(JSON.parse(JSON.stringify(w)))}>Edit</button>
                {w.status === 'Live' && <button className="btn ghost small" onClick={() => saveWhiteLabel({ ...w, status: 'Paused' })}>Pause</button>}
                {w.status !== 'Live' && st.every((x) => x.ok) && <button className="btn primary small" onClick={() => saveWhiteLabel({ ...w, status: 'Live' })}>Go live</button>}
              </div>
            </Card>
          );
        })}
      </div>

      <Drawer open={!!view} title={view?.name ?? ''} onClose={() => setViewId(null)}>
        {view && (
          <>
            <div className="wl-preview">
              <span className="wl-logo big" style={{ background: view.logoColor }}>{view.logoText}</span>
              <div><strong>{view.name}</strong><div className="small muted">Customers see this name and logo in the app</div></div>
            </div>
            <KV items={[
              ['Owner', `${view.owner}, ${view.phone}`],
              ['City', view.city],
              ['Categories', view.categories.map(categoryName).join(', ')],
              ['Service area', `${view.serviceRadiusKm} km`],
              ['Payment gateway', `${view.gateway}, ${view.gatewayConnected ? `connected (${view.gatewayKeyId})` : 'not connected'}`],
              ['GSTIN', view.gstin || 'Not given'],
              ['Tax on invoice', `${view.taxPercent}%`],
              ['Rider payment', view.riderPayment === 'business' ? 'Business pays its riders' : 'Autozo pays riders, takes from business'],
              ['Bank', view.bank.accountLast4 ? `${view.bank.holder}, ${view.bank.bank} ••${view.bank.accountLast4}, ${view.bank.ifsc}` : 'Not given'],
              ['Bank auto update', view.bank.autoUpdate ? 'On' : 'Off'],
              ['Orders', view.orders],
              ['Created', date(view.createdAt)],
            ]} />
          </>
        )}
      </Drawer>

      <Drawer open={!!edit} title={edit && db.whiteLabels.some((w) => w.id === edit.id) ? `Edit ${edit.name}` : 'New white label business'} onClose={() => setEdit(null)} footer={edit && (
        <button className="btn primary" disabled={!valid} onClick={() => { saveWhiteLabel(edit); setEdit(null); }}>Save</button>
      )}>
        {edit && (
          <div className="stack">
            <h4>Business</h4>
            <Field label="Business name"><input className="input" value={edit.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <div className="row gap">
              <Field label="Owner"><input className="input" value={edit.owner} onChange={(e) => set('owner', e.target.value)} /></Field>
              <Field label="Phone"><input className="input" value={edit.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
            </div>
            <Field label="City"><input className="input" value={edit.city} onChange={(e) => set('city', e.target.value)} /></Field>
            <Field label="Categories">
              <div className="row gap-sm wrap">
                {db.categories.map((c) => (
                  <label key={c.id} className="check-chip">
                    <input type="checkbox" checked={edit.categories.includes(c.id)} onChange={(e) => set('categories', e.target.checked ? [...edit.categories, c.id] : edit.categories.filter((x: CategoryId) => x !== c.id))} /> {c.name}
                  </label>
                ))}
              </div>
            </Field>
            <h4>Own logo</h4>
            <div className="row gap">
              <span className="wl-logo big" style={{ background: edit.logoColor }}>{edit.logoText || '?'}</span>
              <div className="stack grow">
                <Field label="Logo letters (upload comes with the backend)"><input className="input" maxLength={3} value={edit.logoText} onChange={(e) => set('logoText', e.target.value.toUpperCase())} /></Field>
                <div className="row gap-sm">{COLORS.map((c) => <button key={c} type="button" className={`swatch ${edit.logoColor === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set('logoColor', c)} aria-label={c} />)}</div>
              </div>
            </div>
            <h4>Service area</h4>
            <Field label={`${edit.serviceRadiusKm} km around the shop (5 to 50 km)`}>
              <input type="range" min={5} max={50} value={edit.serviceRadiusKm} onChange={(e) => set('serviceRadiusKm', Number(e.target.value))} />
            </Field>
            <h4>Own payment gateway</h4>
            <div className="row gap">
              <Field label="Gateway">
                <select className="input" value={edit.gateway} onChange={(e) => set('gateway', e.target.value as Gateway)}>{GATEWAYS.map((g) => <option key={g}>{g}</option>)}</select>
              </Field>
              <Field label="Key ID (secret key is stored only on the server)"><input className="input" value={edit.gatewayKeyId} onChange={(e) => set('gatewayKeyId', e.target.value)} placeholder="rzp_live_…" /></Field>
            </div>
            <Toggle checked={edit.gatewayConnected} onChange={(v) => set('gatewayConnected', v)} label="Mark gateway as connected (demo)" />
            <h4>Own tax</h4>
            <div className="row gap">
              <Field label="GSTIN"><input className="input" value={edit.gstin} onChange={(e) => set('gstin', e.target.value.toUpperCase())} maxLength={15} /></Field>
              <Field label="GST %">
                <select className="input" value={edit.taxPercent} onChange={(e) => set('taxPercent', Number(e.target.value))}>{[0, 5, 12, 18, 28].map((t) => <option key={t} value={t}>{t}%</option>)}</select>
              </Field>
            </div>
            <h4>Rider payment</h4>
            <div className="seg">
              <button type="button" className={edit.riderPayment === 'business' ? 'seg-btn active' : 'seg-btn'} onClick={() => set('riderPayment', 'business')}>Business pays riders</button>
              <button type="button" className={edit.riderPayment === 'autozo' ? 'seg-btn active' : 'seg-btn'} onClick={() => set('riderPayment', 'autozo')}>Autozo pays riders</button>
            </div>
            <h4>Bank account</h4>
            <div className="row gap">
              <Field label="Account holder"><input className="input" value={edit.bank.holder} onChange={(e) => set('bank', { ...edit.bank, holder: e.target.value })} /></Field>
              <Field label="Bank"><input className="input" value={edit.bank.bank} onChange={(e) => set('bank', { ...edit.bank, bank: e.target.value })} /></Field>
            </div>
            <div className="row gap">
              <Field label="Account no. last 4"><input className="input" maxLength={4} value={edit.bank.accountLast4} onChange={(e) => set('bank', { ...edit.bank, accountLast4: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="IFSC"><input className="input" maxLength={11} value={edit.bank.ifsc} onChange={(e) => set('bank', { ...edit.bank, ifsc: e.target.value.toUpperCase() })} /></Field>
            </div>
            <Toggle checked={edit.bank.autoUpdate} onChange={(v) => set('bank', { ...edit.bank, autoUpdate: v })} label="Bank auto update (payouts go by themselves)" />
          </div>
        )}
      </Drawer>
    </>
  );
}
