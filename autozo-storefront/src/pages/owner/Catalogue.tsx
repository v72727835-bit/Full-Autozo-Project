import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { duration, inr } from '../../lib';
import { CATEGORY_NAME, VEHICLES } from '../../mocks/data';
import { useDb } from '../../services/db';
import { itemsFor, newItemId, saveItem, storeBySlug } from '../../services/store.service';
import { Card, Drawer, Field, PageHeader, Search } from '../../components/ui';
import type { CatalogItem, CategoryId, PartSource, Store } from '../../types';

export function CataloguePage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<CatalogItem | null>(null);
  const items = itemsFor(db, store.id).filter((i) => !q || [i.name, i.partNumber, i.brand].some((x) => x?.toLowerCase().includes(q.toLowerCase())));
  const blank = (): CatalogItem => {
    const category = store.categories[0];
    const kind = category === 'rto' ? 'document' : ['garage', 'washing'].includes(category) ? 'service' : 'product';
    return { id: newItemId(), storeId: store.id, category, kind, name: '', description: '', price: 0, ...(kind === 'product' ? { stock: 1, source: 'Aftermarket' as PartSource } : { durationMins: 60 }) };
  };

  return (
    <>
      <PageHeader title="Items & services" sub="What customers can buy or book on your store." actions={<button className="btn primary" onClick={() => setEdit(blank())}>+ Add</button>} />
      <Card>
        <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Name, part number or brand" /><span className="small muted">{items.length} items</span></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Item</th><th>Type</th><th>Part no / time</th><th className="num">Price</th><th className="num">Stock</th><th /></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.name}</strong><div className="small muted">{i.brand ? `${i.brand} · ` : ''}{CATEGORY_NAME[i.category]}{i.source ? ` · ${i.source}` : ''}</div></td>
                  <td className="small">{i.kind === 'product' ? 'Product' : i.kind === 'document' ? 'RTO work' : 'Service'}{i.doorstep ? ' · doorstep' : ''}</td>
                  <td className="small">{i.partNumber ? <code>{i.partNumber}</code> : i.durationMins ? duration(i.durationMins) : '—'}</td>
                  <td className="num">{inr(i.price)}</td>
                  <td className="num">
                    {i.kind === 'product'
                      ? <input className="input" style={{ width: 70, textAlign: 'right' }} type="number" min={0} value={i.stock ?? 0} onChange={(e) => saveItem({ ...i, stock: Math.max(0, Number(e.target.value)) })} />
                      : '—'}
                  </td>
                  <td><button className="btn ghost small" onClick={() => setEdit(i)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {edit && <ItemDrawer store={store} item={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function ItemDrawer({ store, item, onClose }: { store: Store; item: CatalogItem; onClose: () => void }) {
  const [d, setD] = useState<CatalogItem>(item);
  const [docs, setDocs] = useState((item.needsDocs ?? []).join(', '));
  const set = (p: Partial<CatalogItem>) => setD((x) => ({ ...x, ...p }));
  const product = d.kind === 'product';
  const ok = d.name.trim() && d.price > 0;
  return (
    <Drawer open title={item.name ? 'Edit item' : 'Add item'} onClose={onClose} footer={
      <div className="row gap">
        <button className="btn primary grow" disabled={!ok} onClick={() => { saveItem({ ...d, name: d.name.trim(), needsDocs: d.kind === 'document' ? docs.split(',').map((x) => x.trim()).filter(Boolean) : undefined }); onClose(); }}>Save</button>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    }>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="form-grid">
          <Field label="Category">
            <select className="input" style={{ width: '100%' }} value={d.category} onChange={(e) => set({ category: e.target.value as CategoryId })}>
              {store.categories.map((c) => <option key={c} value={c}>{CATEGORY_NAME[c]}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select className="input" style={{ width: '100%' }} value={d.kind} onChange={(e) => set({ kind: e.target.value as CatalogItem['kind'] })}>
              <option value="product">Product</option>
              <option value="service">Service</option>
              {store.categories.includes('rto') && <option value="document">RTO work</option>}
            </select>
          </Field>
          <Field label="Name" className="full"><input className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Short description" className="full"><input className="input" value={d.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          <Field label="Price"><input className="input" type="number" min={0} value={d.price || ''} onChange={(e) => set({ price: Number(e.target.value) })} /></Field>
          <Field label="MRP (optional)"><input className="input" type="number" min={0} value={d.mrp ?? ''} onChange={(e) => set({ mrp: e.target.value ? Number(e.target.value) : undefined })} /></Field>
          {product && (
            <>
              <Field label="Part number"><input className="input" value={d.partNumber ?? ''} onChange={(e) => set({ partNumber: e.target.value || undefined })} /></Field>
              <Field label="Brand"><input className="input" value={d.brand ?? ''} onChange={(e) => set({ brand: e.target.value || undefined })} /></Field>
              <Field label="Source">
                <div className="seg">{(['OEM', 'OES', 'Aftermarket'] as PartSource[]).map((s) => <button key={s} className={`seg-btn ${d.source === s ? 'active' : ''}`} onClick={() => set({ source: s })}>{s}</button>)}</div>
              </Field>
              <Field label="Stock"><input className="input" type="number" min={0} value={d.stock ?? 0} onChange={(e) => set({ stock: Number(e.target.value) })} /></Field>
              {d.category === 'battery' && <Field label="Old battery exchange (₹ off)"><input className="input" type="number" min={0} value={d.oldBatteryExchange ?? ''} onChange={(e) => set({ oldBatteryExchange: e.target.value ? Number(e.target.value) : undefined })} /></Field>}
              <Field label="Fits vehicles" className="full">
                <div className="row gap-sm wrap">
                  {VEHICLES.map((v) => {
                    const on = d.fits?.includes(v.key) ?? false;
                    return <label key={v.key} className="check-chip"><input type="checkbox" checked={on} onChange={() => set({ fits: on ? d.fits!.filter((k) => k !== v.key) : [...(d.fits ?? []), v.key] })} />{v.brand} {v.model}</label>;
                  })}
                </div>
              </Field>
            </>
          )}
          {!product && <Field label="Time (minutes)"><input className="input" type="number" min={0} value={d.durationMins ?? ''} onChange={(e) => set({ durationMins: Number(e.target.value) })} /></Field>}
          {d.kind === 'document' && <Field label="Documents the customer uploads (comma separated)" className="full"><input className="input" value={docs} onChange={(e) => setDocs(e.target.value)} /></Field>}
          <label className="check-chip full"><input type="checkbox" checked={!!d.doorstep} onChange={(e) => set({ doorstep: e.target.checked || undefined })} /> Done at the customer's address</label>
        </div>
      </div>
    </Drawer>
  );
}
