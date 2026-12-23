import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { duration, inr } from '../../lib';
import { link, toast } from '../../services/live';
import { categoryName, useMaster } from '../../services/master';
import { canEdit, save, saveWithFile, send, useOwner } from '../../services/owner';
import { CategoryIcon } from '../../components/Icon';
import { OnlyLook } from '../../components/OwnerLayout';
import { Card, Drawer, Field, FilePick, PageHeader, Search, TableWrap, Toggle } from '../../components/ui';
import type { CatalogItem, PartSource } from '../../types';

export function CataloguePage() {
  const db = useOwner();
  const { store, catalog } = db;
  const { categories } = useMaster();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [edit, setEdit] = useState<CatalogItem | null>(null);
  const may = canEdit(db, 'items');
  const t = q.trim().toLowerCase();
  const items = catalog.filter((i) => !t || [i.name, i.partNumber, i.brand].some((x) => x?.toLowerCase().includes(t)));
  const kindOf = (id: string): CatalogItem['kind'] => { const k = categories.find((c) => c.id === id)?.kind; return k === 'document' ? 'document' : k === 'product' ? 'product' : 'service'; };
  const blank = (): CatalogItem => { const category = store.categories[0]; const kind = kindOf(category); return { id: 'new', storeId: store.id, category, kind, name: '', description: '', price: 0, active: true, ...(kind === 'product' ? { stock: 1, source: 'OEM' as PartSource } : { durationMins: 60 }) }; };

  return (
    <>
      <PageHeader title="Items & services" sub="What customers can buy or book on your store." actions={may && <button className="btn primary" onClick={() => setEdit(blank())}>Add item</button>} />
      {!may && <OnlyLook />}
      <Card>
        <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Name, part number or brand" /><span className="small muted">{items.length} item{items.length === 1 ? '' : 's'}</span></div>
        {!items.length ? <div className="empty">{catalog.length ? 'No item matches.' : 'Add your first item. Your store needs at least one before it can go live.'}</div> : (
          <TableWrap>
            <table className="table">
              <thead><tr><th>Item</th><th>Part no or time</th><th className="num">Price</th><th className="num">Stock</th><th>On store</th><th /></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td><div className="row gap"><span className="item-pic">{i.photoUrl ? <img src={link(i.photoUrl)} alt="" /> : <CategoryIcon id={i.category} item={i.name} size={22} />}</span><div><strong>{i.name}</strong><div className="small muted">{[i.brand, categoryName(i.category), i.source, i.doorstep && 'at customer address'].filter(Boolean).join(', ')}</div></div></div></td>
                    <td className="small">{i.partNumber ? <code>{i.partNumber}</code> : i.durationMins ? duration(i.durationMins) : ''}</td>
                    <td className="num">{inr(i.price)}</td>
                    <td className="num">{i.kind === 'product' ? <Stock key={i.stock} item={i} disabled={!may} /> : ''}</td>
                    <td><Toggle checked={i.active} onChange={(v) => { if (may) void send('saveItem', { ...clean(i), active: v }, (d) => { const x = d.catalog.find((y) => y.id === i.id); if (x) x.active = v; }); }} label={i.active ? 'Shown' : 'Hidden'} /></td>
                    <td>{may && <button className="btn ghost small" onClick={() => setEdit(i)}>Edit</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      {edit && <ItemDrawer item={edit} kindOf={kindOf} onClose={() => setEdit(null)} />}
    </>
  );
}

const clean = ({ photoUrl: _p, storeId: _s, ...i }: CatalogItem) => i;

/** Saves when the owner leaves the box, not on every key. */
function Stock({ item, disabled }: { item: CatalogItem; disabled: boolean }) {
  const [n, setN] = useState(String(item.stock ?? 0));
  const store = () => { const stock = Math.max(0, Math.floor(Number(n) || 0)); if (stock !== item.stock) void save('saveItem', { ...clean(item), stock }, `${item.name}: ${stock} in stock.`); };
  return <input className="input stock-box" type="number" min={0} aria-label={`Stock of ${item.name}`} disabled={disabled} value={n} onChange={(e) => setN(e.target.value)} onBlur={store} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

function ItemDrawer({ item, kindOf, onClose }: { item: CatalogItem; kindOf: (id: string) => CatalogItem['kind']; onClose: () => void }) {
  const { store } = useOwner();
  const { models } = useMaster();
  const [d, setD] = useState<CatalogItem>(item);
  const [docs, setDocs] = useState((item.needsDocs ?? []).join(', '));
  const [inc, setInc] = useState((item.includes ?? []).join(', '));
  const [photo, setPhoto] = useState<File>();
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<CatalogItem>) => setD((x) => ({ ...x, ...p }));
  const isNew = item.id === 'new';
  const product = d.kind === 'product';
  const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v)));
  const f = find.trim().toLowerCase();
  const shown = models.filter((m) => d.fits?.includes(m.id) || (f && `${m.brand} ${m.model}`.toLowerCase().includes(f))).slice(0, 40);
  const submit = async () => {
    if (d.mrp && d.mrp < d.price) return toast('The price cannot be more than the MRP');
    setBusy(true);
    const body = { ...clean(d), id: isNew ? `new-${Date.now()}` : d.id, name: d.name.trim(), needsDocs: d.kind === 'document' ? list(docs) : undefined, includes: d.kind === 'service' ? list(inc) : undefined, ...(product ? { durationMins: undefined } : { stock: undefined, partNumber: undefined, brand: undefined, source: undefined, fits: undefined, oldBatteryExchange: undefined }) };
    const r = await saveWithFile('saveItem', body, 'photoId', photo, isNew ? 'Item added.' : 'Saved.'); setBusy(false); if (r.ok) onClose();
  };
  return (
    <Drawer open title={isNew ? 'Add item' : 'Edit item'} onClose={onClose} footer={
      <div className="row gap">
        <button className="btn primary grow" disabled={busy || !d.name.trim() || !(d.price > 0)} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</button>
        {!isNew && <button className="btn danger" disabled={busy} onClick={async () => { if (window.confirm(`Delete ${item.name}? Old orders keep it.`) && (await save('removeItem', { id: item.id }, 'Deleted.')).ok) onClose(); }}>Delete</button>}
      </div>
    }>
      <div className="form-grid">
        <Field label="Category"><select className="input" value={d.category} onChange={(e) => set({ category: e.target.value, kind: kindOf(e.target.value) })}>{store.categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}</select></Field>
        <Field label="Type"><select className="input" value={d.kind} onChange={(e) => set({ kind: e.target.value as CatalogItem['kind'] })}><option value="product">Product</option><option value="service">Service</option><option value="document">Paper work (RTO, insurance)</option></select></Field>
        <Field label="Name" className="full"><input className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Short description" className="full"><input className="input" value={d.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <Field label="Price before GST (₹)"><input className="input" type="number" min={0} value={d.price || ''} onChange={(e) => set({ price: num(e.target.value) ?? 0 })} /></Field>
        <Field label="MRP (optional)"><input className="input" type="number" min={0} value={d.mrp ?? ''} onChange={(e) => set({ mrp: num(e.target.value) })} /></Field>
        <div className="full"><FilePick label="Photo" accept="image/jpeg,image/png,image/webp" file={photo?.name ?? (d.photoUrl ? 'Photo added' : undefined)} onPick={setPhoto} hint="JPG, PNG or WEBP" /></div>
        {product && (
          <>
            <Field label="Part number"><input className="input" value={d.partNumber ?? ''} onChange={(e) => set({ partNumber: e.target.value || undefined })} /></Field>
            <Field label="Brand"><input className="input" value={d.brand ?? ''} onChange={(e) => set({ brand: e.target.value || undefined })} /></Field>
            <div className="field"><span>Made by</span><div className="seg">{(['OEM', 'OES', 'Aftermarket'] as PartSource[]).map((s) => <button key={s} type="button" aria-pressed={d.source === s} className={`seg-btn ${d.source === s ? 'active' : ''}`} onClick={() => set({ source: s })}>{s}</button>)}</div></div>
            <Field label="Stock"><input className="input" type="number" min={0} value={d.stock ?? ''} onChange={(e) => set({ stock: Math.floor(num(e.target.value) ?? 0) })} /></Field>
            {d.category === 'battery' && <Field label="Old battery exchange (₹ off)"><input className="input" type="number" min={0} value={d.oldBatteryExchange ?? ''} onChange={(e) => set({ oldBatteryExchange: num(e.target.value) })} /></Field>}
            <div className="field full">
              <span>Fits these vehicles {d.fits?.length ? `(${d.fits.length})` : '(none picked means it fits all)'}</span>
              <input className="input" type="search" placeholder="Search brand or model" value={find} onChange={(e) => setFind(e.target.value)} />
              <div className="row gap-sm wrap">{shown.map((m) => { const on = d.fits?.includes(m.id) ?? false; return <label key={m.id} className="check-chip"><input type="checkbox" checked={on} onChange={() => set({ fits: on ? d.fits!.filter((k) => k !== m.id) : [...(d.fits ?? []), m.id] })} />{m.brand} {m.model}</label>; })}</div>
            </div>
          </>
        )}
        {!product && <Field label={d.kind === 'document' ? 'Usual time (days)' : 'Time (minutes)'}><input className="input" type="number" min={0} value={(d.durationMins ?? 0) / (d.kind === 'document' ? 1440 : 1) || ''} onChange={(e) => set({ durationMins: Math.round((num(e.target.value) ?? 0) * (d.kind === 'document' ? 1440 : 1)) })} /></Field>}
        {d.kind === 'service' && <Field label="What is included (comma between each)" className="full"><input className="input" value={inc} onChange={(e) => setInc(e.target.value)} /></Field>}
        {d.kind === 'document' && <Field label="Documents the customer uploads (comma between each)" className="full"><input className="input" value={docs} onChange={(e) => setDocs(e.target.value)} /></Field>}
        <label className="check-chip full"><input type="checkbox" checked={!!d.doorstep} onChange={(e) => set({ doorstep: e.target.checked || undefined })} /> Done at the customer's address</label>
      </div>
    </Drawer>
  );
}
