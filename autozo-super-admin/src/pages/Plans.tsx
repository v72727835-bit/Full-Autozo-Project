import { useState } from 'react';
import { Badge, Card, Drawer, Empty, Field, PageHeader, Toggle } from '../components/ui';
import { canEdit, save, useDb } from '../services/admin';
import { inr } from '../lib';
import type { Plan } from '../types';

export function PlansPage() {
  const db = useDb();
  const may = canEdit(db, 'settings');
  const [edit, setEdit] = useState<Plan | null>(null);
  const num = (k: 'price' | 'months' | 'registrationFee' | 'commissionPercent', label: string) => edit && <Field label={label}><input className="input" type="number" min={0} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} /></Field>;
  return (
    <>
      <PageHeader title="White label plans" sub="What a business pays to run its own store. Owners choose a plan in their panel." actions={may && <button className="btn primary" onClick={() => setEdit({ id: '', name: '', price: 0, months: 1, registrationFee: 0, commissionPercent: db.settings.commissionPercent, active: true })}>Add plan</button>} />
      <Card>
        {!db.plans.length ? <Empty text="No plan yet. Until you add one, stores pay only the usual commission." /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Plan</th><th className="num">Price</th><th className="num">For</th><th className="num">To start</th><th className="num">Commission</th><th className="num">Stores</th><th>Shown</th><th /></tr></thead>
            <tbody>{db.plans.map((p) => <tr key={p.id}><td><strong>{p.name}</strong></td><td className="num">{inr(p.price)}</td><td className="num">{p.months} month{p.months > 1 ? 's' : ''}</td><td className="num">{inr(p.registrationFee)}</td><td className="num">{p.commissionPercent}%</td><td className="num">{db.whiteLabels.filter((w) => w.subscription.planId === p.id).length}</td><td><Badge value={p.active ? 'On' : 'Off'} /></td><td>{may && <button className="btn ghost small" onClick={() => setEdit(p)}>Edit</button>}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <Drawer open={!!edit} title={edit?.id ? 'Edit plan' : 'Add plan'} onClose={() => setEdit(null)} footer={edit && <button className="btn primary" disabled={!edit.name.trim() || edit.months < 1} onClick={async () => { if ((await save('savePlan', edit, 'Plan saved')).ok) setEdit(null); }}>Save plan</button>}>
        {edit && (
          <div className="stack">
            <Field label="Name"><input className="input" value={edit.name} maxLength={60} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="row gap">{num('price', 'Price (₹)')}{num('months', 'For how many months')}</div>
            <div className="row gap">{num('registrationFee', 'One time fee to start (₹)')}{num('commissionPercent', 'Commission on each order (%)')}</div>
            <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Owners can choose it" />
            {edit.id && <p className="small muted">A new price counts from the next renewal of stores that already have this plan.</p>}
          </div>
        )}
      </Drawer>
    </>
  );
}
