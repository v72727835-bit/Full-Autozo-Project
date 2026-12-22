import { useState } from 'react';
import { Card, Field, PageHeader, Toggle } from '../components/ui';
import { save, useDb } from '../services/admin';
import type { Settings } from '../types';

type Num = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
export function SettingsPage() {
  const db = useDb();
  const [s, setS] = useState<Settings>(db.settings);
  const [busy, setBusy] = useState(false);
  const num = (k: Num, label: string) => <Field label={label}><input className="input" type="number" min={0} value={s[k]} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} /></Field>;
  const byCat = (id: string, v: string) => { const next = { ...s.commissionByCategory }; if (v === '') delete next[id]; else next[id] = Number(v); setS({ ...s, commissionByCategory: next }); };
  return (
    <>
      <PageHeader title="Settings" sub="Rules every app follows" actions={<button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); await save('saveSettings', s, 'Settings saved'); setBusy(false); }}>{busy ? 'Saving…' : 'Save settings'}</button>} />
      <div className="grid-2">
        <Card title="Orders and quotes"><div className="stack"><div className="row gap">{num('quoteExpiryHours', 'A quote is valid for (hours)')}{num('defaultGst', 'Usual GST (%)')}</div>{num('deliveryFee', 'Usual delivery fee (₹)')}</div></Card>
        <Card title="Service area and riders"><div className="stack"><div className="row gap">{num('minRadiusKm', 'Smallest area (km)')}{num('maxRadiusKm', 'Largest area (km)')}</div><div className="row gap">{num('riderPayPerDelivery', 'Rider gets per delivery (₹)')}{num('riderPayPerKm', 'and per km (₹)')}</div></div></Card>
        <Card title="Commission and payouts">
          <div className="stack">
            <div className="row gap">{num('commissionPercent', 'Usual commission (%)')}{num('settleAfterDays', 'Pay out after (days)')}</div>
            <p className="small muted">Different commission for a category. Empty means the usual one.</p>
            <div className="commission-grid">{db.categories.map((c) => <Field key={c.id} label={`${c.name} (%)`}><input className="input" type="number" min={0} max={100} placeholder={String(s.commissionPercent)} value={s.commissionByCategory[c.id] ?? ''} onChange={(e) => byCat(c.id, e.target.value)} /></Field>)}</div>
          </div>
        </Card>
        <Card title="Support">
          <div className="stack">
            <Field label="Phone"><input className="input" value={s.supportPhone} maxLength={20} onChange={(e) => setS({ ...s, supportPhone: e.target.value })} /></Field>
            <Field label="Email"><input className="input" value={s.supportEmail} maxLength={100} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} /></Field>
            <Toggle checked={s.maintenanceMode} onChange={(v) => setS({ ...s, maintenanceMode: v })} label="Maintenance: close all apps for now" />
            <p className="small muted">This panel stays open during maintenance.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
