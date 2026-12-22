import { useState } from 'react';
import { branchName, ROLE_NAME, save, useOwner } from '../../services/owner';
import { gps, toast } from '../../services/live';
import { Badge, Card, Drawer, Field, PageHeader, Toggle } from '../../components/ui';
import type { Branch, Staff, StaffRole } from '../../types';

const ROLES: { id: Exclude<StaffRole, 'owner'>; can: string }[] = [
  { id: 'manager', can: 'Orders, items, look, riders. Can see money, not change it.' },
  { id: 'orders', can: 'Only orders and customer chats.' },
  { id: 'accounts', can: 'Money, refunds and tax. Can see orders.' },
];
const phone = (v: string) => v.replace(/\D/g, '').slice(0, 10);

/** Rule 10: several branches in one store. Rule 28: each person sees only what the job needs. */
export function TeamPage() {
  const { store, staff, orders } = useOwner();
  const [branch, setBranch] = useState<Partial<Branch> | null>(null);
  const [person, setPerson] = useState<Partial<Staff> | null>(null);
  return (
    <>
      <PageHeader title="Branches & staff" sub="Orders go to the branch nearest to the customer. Each person logs in with their own mobile number." />
      <Card title="Branches" actions={<button className="btn primary small" onClick={() => setBranch({ kind: 'Shop', active: true })}>Add branch</button>}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Place</th><th>Address</th><th>Phone</th><th className="num">Orders</th><th>Status</th><th /></tr></thead>
          <tbody>
            <tr><td><strong>Main shop</strong></td><td>{store.address}, {store.city} {store.pincode}</td><td>{store.carePhone}</td><td className="num">{orders.filter((o) => !o.branchId).length}</td><td><Badge value="Active" label="Open" /></td><td /></tr>
            {store.branches.map((b) => <tr key={b.id}><td><strong>{b.name}</strong><div className="small muted">{b.kind}</div></td><td>{b.address}, {b.city} {b.pincode}</td><td>{b.phone}</td><td className="num">{orders.filter((o) => o.branchId === b.id).length}</td><td><Badge value={b.active ? 'Active' : 'Paused'} label={b.active ? 'Open' : 'Closed'} /></td><td><button className="btn ghost small" onClick={() => setBranch(b)}>Edit</button></td></tr>)}
          </tbody>
        </table></div>
      </Card>
      <Card title="Staff" actions={<button className="btn primary small" onClick={() => setPerson({ role: 'orders', active: true })}>Add person</button>}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Name</th><th>Mobile</th><th>Work</th><th>Branch</th><th>Login</th><th /></tr></thead>
          <tbody>{staff.map((s) => <tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.phone}</td><td>{ROLE_NAME[s.role]}</td><td>{s.branchId ? branchName(store, s.branchId) : 'All'}</td><td><Badge value={s.active ? 'Active' : 'Blocked'} label={s.active ? 'On' : 'Off'} /></td><td>{s.role !== 'owner' && <button className="btn ghost small" onClick={() => setPerson(s)}>Edit</button>}</td></tr>)}</tbody>
        </table></div>
      </Card>
      {branch && <BranchDrawer branch={branch} onClose={() => setBranch(null)} />}
      {person && <StaffDrawer person={person} branches={store.branches} onClose={() => setPerson(null)} />}
    </>
  );
}

function BranchDrawer({ branch, onClose }: { branch: Partial<Branch>; onClose: () => void }) {
  const [b, setB] = useState(branch);
  const [at, setAt] = useState<{ lat: number; lng: number }>();
  const set = (p: Partial<Branch>) => setB((x) => ({ ...x, ...p }));
  const ok = b.name?.trim() && (b.address?.trim().length ?? 0) > 4 && b.pincode?.length === 6 && b.phone?.length === 10;
  return (
    <Drawer open title={branch.id ? 'Edit branch' : 'Add branch'} onClose={onClose} footer={<button className="btn primary block" disabled={!ok} onClick={async () => { if ((await save('saveBranch', { id: b.id, name: b.name, kind: b.kind, address: b.address, pincode: b.pincode, phone: b.phone, active: b.active, at })).ok) onClose(); }}>Save branch</button>}>
      <div className="form-grid">
        <Field label="Name"><input className="input" value={b.name ?? ''} placeholder="Lanka branch" onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Type"><select className="input" value={b.kind} onChange={(e) => set({ kind: e.target.value as Branch['kind'] })}>{['Shop', 'Warehouse', 'Service centre'].map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Address" className="full"><input className="input" value={b.address ?? ''} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Pincode"><input className="input" inputMode="numeric" maxLength={6} value={b.pincode ?? ''} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Mobile"><input className="input" inputMode="numeric" value={b.phone ?? ''} onChange={(e) => set({ phone: phone(e.target.value) })} /></Field>
        <div className="full stack">
          <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={async () => { const p = await gps(); if (p) setAt(p); else toast('GPS is off or not allowed.'); }}>{at ? 'Exact place found' : 'I am at this branch now, use GPS'}</button>
          <span className="small muted">Without GPS we measure from the middle of the pincode, which can be a few km off.</span>
          <Toggle checked={b.active !== false} onChange={(v) => set({ active: v })} label="Takes orders" />
        </div>
      </div>
    </Drawer>
  );
}

function StaffDrawer({ person, branches, onClose }: { person: Partial<Staff>; branches: Branch[]; onClose: () => void }) {
  const [s, setS] = useState(person);
  const set = (p: Partial<Staff>) => setS((x) => ({ ...x, ...p }));
  return (
    <Drawer open title={person.id ? 'Edit person' : 'Add person'} onClose={onClose} footer={<button className="btn primary block" disabled={!s.name?.trim() || s.phone?.length !== 10} onClick={async () => { if ((await save('saveStaff', { id: s.id, name: s.name, phone: s.phone, role: s.role, branchId: s.branchId || undefined, active: s.active }, person.id ? 'Saved.' : `${s.name} can log in with this number now.`)).ok) onClose(); }}>Save</button>}>
      <div className="stack">
        <Field label="Name"><input className="input" value={s.name ?? ''} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Mobile number for login"><input className="input" inputMode="numeric" value={s.phone ?? ''} onChange={(e) => set({ phone: phone(e.target.value) })} /></Field>
        <div className="field"><span>Work</span>{ROLES.map((r) => <button key={r.id} type="button" aria-pressed={s.role === r.id} className={`choice ${s.role === r.id ? 'on' : ''}`} onClick={() => set({ role: r.id })}>{ROLE_NAME[r.id]}<small>{r.can}</small></button>)}</div>
        {branches.length > 0 && <Field label="Sees orders of"><select className="input" value={s.branchId ?? ''} onChange={(e) => set({ branchId: e.target.value || undefined })}><option value="">All branches</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
        <Toggle checked={s.active !== false} onChange={(v) => set({ active: v })} label="Can log in" />
      </div>
    </Drawer>
  );
}
