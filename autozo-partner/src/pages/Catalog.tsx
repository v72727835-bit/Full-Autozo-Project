import { useMemo, useState } from 'react';
import { useDb } from '../services/db';
import { saveCatalogItem, setStock, toggleCatalogItem } from '../services/partner.service';
import { categoryName } from '../data/lists';
import { duration, inr } from '../lib';
import type { CatalogItem, CategoryId, PartSource } from '../types';
import { CatalogUpload } from '../components/CatalogUpload';
import { Badge, Drawer, Empty, Field, PageHeader, Search, Tabs, Toggle } from '../components/ui';

type Tab = 'all' | 'product' | 'service' | 'low';

/** Cards drawn at once; a list from a file can have thousands. */
const PAGE = 60;

export function CatalogPage() {
  const db = useDb();
  const p = db.partner!;
  const [tab, setTab] = useState<Tab>('all');
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<CatalogItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const low = (i: CatalogItem) => i.kind === 'product' && (i.stockQty ?? 0) < 3;
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.catalog
      .filter((i) => (tab === 'all' ? true : tab === 'low' ? low(i) : i.kind === tab))
      .filter((i) => cat === 'all' || i.categoryId === cat)
      .filter((i) => !s || [i.name, i.partNumber ?? '', i.brand ?? '', i.fits].some((x) => x.toLowerCase().includes(s)));
  }, [db.catalog, tab, cat, q]);

  const blank = (): CatalogItem => ({
    id: '', kind: ['spare_parts', 'tyres', 'accessories'].includes(p.categories[0]) ? 'product' : 'service', categoryId: p.categories[0],
    name: '', partNumber: '', brand: '', source: 'OEM', fits: '', price: 0, stockQty: 0, durationMins: 60, warrantyMonths: 0, active: true,
  });

  return (
    <>
      <PageHeader
        title="Products & services"
        sub="Your parts with part number and stock, and your services with price. Quotes fill from here, so keep stock correct."
        actions={<><button className="btn ghost" onClick={() => setUploading(true)}>Upload a file</button><button className="btn primary" onClick={() => setEdit(blank())}>Add item</button></>}
      />
      <div className="toolbar">
        <Tabs<Tab> value={tab} onChange={setTab} options={[
          { value: 'all', label: 'All', count: db.catalog.length },
          { value: 'product', label: 'Products', count: db.catalog.filter((i) => i.kind === 'product').length },
          { value: 'service', label: 'Services', count: db.catalog.filter((i) => i.kind === 'service').length },
          { value: 'low', label: 'Low stock', count: db.catalog.filter(low).length },
        ]} />
        <div className="row gap wrap">
          {p.categories.length > 1 && (
            <select className="input" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {p.categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
            </select>
          )}
          <Search value={q} onChange={setQ} placeholder="Search name, part number, brand…" />
        </div>
      </div>
      {!rows.length && <Empty text="No items. Add your parts and services one by one, or upload them all from a file." />}
      <div className="cards">
        {rows.slice(0, shown).map((i) => (
          <div key={i.id} className="item-card" style={{ opacity: i.active ? 1 : 0.55 }}>
            <div className="row between">
              <span className="row gap-sm">
                {i.source && <Badge value={i.source} tone={i.source === 'OEM' ? 'violet' : i.source === 'OES' ? 'blue' : 'grey'} />}
                <span className="small muted">{categoryName(i.categoryId)}</span>
              </span>
              <Toggle checked={i.active} onChange={() => toggleCatalogItem(i.id)} label={i.active ? 'Shown' : 'Hidden'} />
            </div>
            <div>
              <strong>{i.name}</strong>
              {i.partNumber && <div className="small muted">{i.brand && `${i.brand}, `}<code>{i.partNumber}</code></div>}
              {i.fits && <div className="small muted">Fits: {i.fits}</div>}
            </div>
            <div className="row between">
              <span className="price">{inr(i.price)}</span>
              {i.kind === 'product' ? (
                <span className="row gap-sm">
                  <Badge value={(i.stockQty ?? 0) === 0 ? 'out_of_stock' : low(i) ? 'limited' : 'in_stock'} />
                  <button className="btn ghost small" aria-label="Less stock" onClick={() => setStock(i.id, (i.stockQty ?? 0) - 1)}>−</button>
                  <strong>{i.stockQty}</strong>
                  <button className="btn ghost small" aria-label="More stock" onClick={() => setStock(i.id, (i.stockQty ?? 0) + 1)}>+</button>
                </span>
              ) : (
                <span className="small muted">{duration(i.durationMins)}{i.warrantyMonths ? `, ${i.warrantyMonths} mo warranty` : ''}</span>
              )}
            </div>
            <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setEdit(i)}>Edit</button>
          </div>
        ))}
      </div>
      {rows.length > shown && <div className="row gap wrap"><button className="btn ghost" onClick={() => setShown(shown + PAGE)}>Show more</button><span className="small muted">{shown} of {rows.length}</span></div>}
      {uploading && <CatalogUpload categories={p.categories.map((c) => db.categories?.find((x) => x.id === c)?.name ?? categoryName(c))} onClose={() => setUploading(false)} />}
      {edit && <ItemDrawer key={edit.id || 'new'} item={edit} categories={p.categories} onClose={() => setEdit(null)} />}
    </>
  );
}

function ItemDrawer({ item, categories, onClose }: { item: CatalogItem; categories: CategoryId[]; onClose: () => void }) {
  const [f, setF] = useState(item);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof CatalogItem>(k: K, v: CatalogItem[K]) => setF((x) => ({ ...x, [k]: v }));
  const errors: string[] = [];
  if (f.name.trim().length < 2) errors.push('Enter a name');
  if (!(f.price > 0)) errors.push('Enter the price');
  if (f.kind === 'product' && !f.partNumber?.trim()) errors.push('Enter the part number');
  const save = async () => {
    setTried(true);
    if (errors.length) return;
    const r = await saveCatalogItem(f.kind === 'service' ? { ...f, partNumber: undefined, brand: undefined, source: undefined, stockQty: undefined } : { ...f, durationMins: undefined });
    if (r.ok) onClose();
  };
  return (
    <Drawer open title={item.id ? 'Edit item' : 'Add item'} onClose={onClose} footer={<div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><div className="grow" /><button className="btn primary" onClick={save}>Save</button></div>}>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <Field group label="Type" className="full">
          <div className="seg">
            {(['product', 'service'] as const).map((k) => <button type="button" key={k} aria-pressed={f.kind === k} className={`seg-btn ${f.kind === k ? 'active' : ''}`} onClick={() => set('kind', k)}>{k === 'product' ? 'Product / part' : 'Service'}</button>)}
          </div>
        </Field>
        <Field label="Category">
          <select className="input" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value as CategoryId)}>
            {categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
          </select>
        </Field>
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder={f.kind === 'product' ? 'Front brake pads' : 'General service'} /></Field>
        {f.kind === 'product' && (
          <>
            <Field group label="Part type" className="full">
              <div className="seg">
                {(['OEM', 'OES', 'Aftermarket'] as PartSource[]).map((s) => <button type="button" key={s} aria-pressed={f.source === s} className={`seg-btn ${f.source === s ? 'active' : ''}`} onClick={() => set('source', s)}>{s}</button>)}
              </div>
            </Field>
            <Field label="Part number"><input className="input" value={f.partNumber} onChange={(e) => set('partNumber', e.target.value.toUpperCase())} /></Field>
            <Field label="Brand"><input className="input" value={f.brand} onChange={(e) => set('brand', e.target.value)} /></Field>
            <Field label="Stock (pieces)"><input className="input" type="number" min={0} value={f.stockQty} onChange={(e) => set('stockQty', Number(e.target.value))} /></Field>
          </>
        )}
        {f.kind === 'service' && (
          <Field label="Time needed (minutes)"><input className="input" type="number" min={5} value={f.durationMins} onChange={(e) => set('durationMins', Number(e.target.value))} /></Field>
        )}
        <Field label="Price (₹, before GST)"><input className="input" type="number" min={0} value={f.price || ''} onChange={(e) => set('price', Number(e.target.value))} /></Field>
        <Field label="Warranty (months)"><input className="input" type="number" min={0} value={f.warrantyMonths} onChange={(e) => set('warrantyMonths', Number(e.target.value))} /></Field>
        <Field label="Fits (vehicles)" className="full"><input className="input" value={f.fits} onChange={(e) => set('fits', e.target.value)} placeholder="Maruti Swift / Dzire 2017-2024" /></Field>
      </div>
      {tried && errors.length > 0 && <ul className="req-list" style={{ marginTop: 10 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <p className="small muted">Vehicle fitment will come from the licensed vehicle data provider once it is connected; for now type the models.</p>
    </Drawer>
  );
}
