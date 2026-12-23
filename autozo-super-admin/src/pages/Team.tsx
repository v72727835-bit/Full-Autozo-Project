import { useState } from 'react';
import { Badge, Card, Drawer, Field, PageHeader, Stat, TableWrap, Toggle } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { save, useDb } from '../services/admin';
import { dateTime } from '../lib';
import type { Section } from '../types';

const WHAT: Record<Section, string> = { people: 'customers, partners, riders', orders: 'orders', support: 'complaints and chats', money: 'money', stores: 'stores', master: 'vehicle list and categories', settings: 'settings and connections', staff: 'team' };
const words = (a: string) => { const t = a.replace(/[._]/g, ' '); return t[0].toUpperCase() + t.slice(1); };
interface Form { id: string; name: string; email: string; role: string; active: boolean; password: string }

export function TeamPage() {
  const db = useDb();
  const [f, setF] = useState<Form | null>(null);
  const role = db.roles.find((r) => r.id === f?.role);
  const say = (level: 'edit' | 'view') => (role ? (Object.keys(WHAT) as Section[]).filter((s) => role.perms[s] === level).map((s) => WHAT[s]).join(', ') : '');
  const ok = f && f.name.trim().length > 1 && f.email.includes('@') && (f.id ? !f.password || f.password.length >= 10 : f.password.length >= 10);
  return (
    <>
      <PageHeader title="Team & activity" sub="Who can log in here, what they may do, and what they did" actions={<button className="btn primary" onClick={() => setF({ id: '', name: '', email: '', role: 'support', active: true, password: '' })}>Add person</button>} />
      <Card title="People">
        <TableWrap><table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Login</th><th /></tr></thead>
          <tbody>{db.admins.map((a) => <tr key={a.id}><td><strong>{a.name}</strong>{a.id === db.me.id && <span className="tag">You</span>}</td><td>{a.email}</td><td>{db.roles.find((r) => r.id === a.role)?.name}</td><td><Badge value={a.active ? 'On' : 'Off'} /></td><td><button className="btn ghost small" onClick={() => setF({ ...a, password: '' })}>Edit</button></td></tr>)}</tbody>
        </table></TableWrap>
      </Card>
      <Card title="Activity">
        <DataTable rows={db.audit} rowKey={(x) => x.id} csvName="activity" empty="Nothing yet." columns={[
          { key: 'at', label: 'When', value: (x) => x.at, render: (x) => dateTime(x.at) }, { key: 'who', label: 'Who', value: (x) => x.actorName, render: (x) => <strong>{x.actorName || 'System'}</strong> },
          { key: 'what', label: 'What', value: (x) => words(x.action), render: (x) => words(x.action) }, { key: 'on', label: 'On', value: (x) => x.target, render: (x) => <span className="small">{x.target}</span> }, { key: 'note', label: 'Details', value: (x) => x.note ?? '', render: (x) => <span className="small">{x.note}</span> },
        ]} />
      </Card>
      <div className="stats"><Stat label="Server running since" value={dateTime(db.system.startedAt)} /><Stat label="Requests since then" value={db.system.requests.toLocaleString('en-IN')} tone="blue" /><Stat label="Server errors" value={db.system.errors} tone={db.system.errors ? 'red' : 'green'} /><Stat label="Average answer time" value={`${db.system.averageMs} ms`} hint={`Slowest ${db.system.slowestMs} ms`} /></div>
      <Drawer open={!!f} title={f?.id ? 'Edit login' : 'Add person'} onClose={() => setF(null)} footer={f && <button className="btn primary" disabled={!ok} onClick={async () => { if ((await save('saveAdmin', f, 'Saved')).ok) setF(null); }}>Save login</button>}>
        {f && (
          <div className="stack">
            <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Role"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{db.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <p className="small muted">{say('edit') && `Can change: ${say('edit')}. `}{say('view') && `Can only look at: ${say('view')}.`}</p>
            <Field label={f.id ? 'New password (leave empty to keep it)' : 'First password, 10 characters or more'}><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            {f.id && <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Can log in" />}
          </div>
        )}
      </Drawer>
    </>
  );
}
