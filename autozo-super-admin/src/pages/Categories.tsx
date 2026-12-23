import { useState } from 'react';
import { Badge, Card, Drawer, Field, PageHeader, TableWrap, Toggle } from '../components/ui';
import { canEdit, save, useDb } from '../services/admin';
import { STATUS_LABEL } from '../lib';
import { Category, Kind, ORDER_FLOW } from '../types';

const WHO: Record<string, string> = {
  Received: 'Customer books from a quote', Accepted: 'Partner accepts the job', PaymentPending: 'Customer is asked to pay', Paid: 'Payment confirmed by gateway, or pay on delivery chosen',
  Processing: 'Partner packs the part or starts work', OutForDelivery: 'Rider picks up, or the mechanic is on the way', Completed: 'Delivery OTP checked or work done', Closed: 'Payout made, rating taken',
};
/** What the server asks for on top of the usual steps. */
const EXTRA: Record<string, string> = {
  washing: 'Before and after photo or video', towing: 'Paid to the driver, so help is not held up', rto: 'Customer papers first, receipt at the end', insurance: 'Policy PDF at the end', warranty: 'Warranty certificate at the end',
  battery: 'Old battery pickup, delivery OTP', spare_parts: 'Part number and stock in the quote, delivery OTP', tyres: 'Delivery OTP', accessories: 'Delivery OTP',
};
const KIND: Record<Kind, string> = { product: 'Product', service: 'Service', document: 'Paper work', emergency: 'Emergency' };

export function CategoriesPage() {
  const db = useDb();
  const may = canEdit(db, 'master');
  const [edit, setEdit] = useState<Category | null>(null);
  return (
    <>
      <PageHeader title="Categories & status" sub="Which categories customers see, and the steps every order follows" actions={may && <button className="btn primary" onClick={() => setEdit({ id: '', name: '', kind: 'service', description: '', enabled: true })}>Add category</button>} />
      <Card title="The steps every order goes through">
        <ol className="flow">{ORDER_FLOW.map((s) => <li key={s}><i aria-hidden="true" /><strong>{STATUS_LABEL[s]}</strong><span className="small muted">{WHO[s]}</span></li>)}</ol>
        <p className="small muted">Customer and partner get a message at every step and can write back. An order can be cancelled before the work starts.</p>
      </Card>
      <Card title="Categories">
        <TableWrap><table className="table">
          <thead><tr><th>Category</th><th>Type</th><th>Extra step</th><th className="num">Partners</th><th className="num">Orders</th><th>Shown in app</th><th /></tr></thead>
          <tbody>
            {db.categories.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong><div className="small muted">{c.description}</div></td>
                <td><Badge value={KIND[c.kind]} tone={c.kind === 'emergency' ? 'red' : c.kind === 'document' ? 'blue' : c.kind === 'service' ? 'green' : 'violet'} /></td>
                <td className="small">{EXTRA[c.id] ?? 'Nothing extra'}</td>
                <td className="num">{db.partners.filter((p) => p.categories.includes(c.id)).length}</td>
                <td className="num">{db.orders.filter((o) => o.categoryId === c.id).length}</td>
                <td><Toggle checked={c.enabled} disabled={!may} onChange={() => void save('toggleCategory', { id: c.id }, c.enabled ? `${c.name} is hidden` : `${c.name} is shown`)} label={c.enabled ? 'On' : 'Off'} /></td>
                <td>{may && <button className="btn ghost small" onClick={() => setEdit(c)}>Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table></TableWrap>
      </Card>
      <Drawer open={!!edit} title={edit?.id ? 'Edit category' : 'Add category'} onClose={() => setEdit(null)} footer={edit && <button className="btn primary" disabled={edit.name.trim().length < 2} onClick={async () => { if ((await save('saveCategory', edit, 'Saved')).ok) setEdit(null); }}>Save category</button>}>
        {edit && (
          <div className="stack">
            <Field label="Name"><input className="input" value={edit.name} maxLength={60} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="One line about it"><input className="input" value={edit.description} maxLength={200} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            {!edit.id && <Field label="Type"><select className="input" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as Kind })}>{(Object.keys(KIND) as Kind[]).map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</select></Field>}
            {!edit.id && <p className="small muted">The type decides the steps: products go with a rider, services get a time slot. It cannot be changed later.</p>}
          </div>
        )}
      </Drawer>
    </>
  );
}
