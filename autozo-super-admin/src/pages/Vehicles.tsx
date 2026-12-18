import { useMemo, useState } from 'react';
import { Card, Drawer, Field, PageHeader, Search, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { useDb } from '../services/db';
import { addVehicleModel } from '../services/admin.service';
import type { FuelType, VehicleType } from '../types';

const FUELS: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'];

export function VehiclesPage() {
  const db = useDb();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | VehicleType>('all');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ brand: '', model: '', type: 'Car' as VehicleType, yearFrom: 2018, yearTo: 2025, fuels: ['Petrol'] as FuelType[], variants: '', engine: '' });

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.vehicleMaster.filter((m) => (type === 'all' || m.type === type) && (!s || [m.brand, m.model, m.engine, ...m.variants].join(' ').toLowerCase().includes(s)));
  }, [db.vehicleMaster, q, type]);
  const brands = new Set(db.vehicleMaster.map((m) => m.brand));

  const save = () => {
    if (!form.brand.trim() || !form.model.trim()) return;
    addVehicleModel({ ...form, brand: form.brand.trim(), model: form.model.trim(), variants: form.variants.split(',').map((v) => v.trim()).filter(Boolean) });
    setAdding(false);
    setForm({ ...form, brand: '', model: '', variants: '', engine: '' });
  };

  return (
    <>
      <PageHeader title="Vehicle Master" sub="Brand → model → year → variant list used by number plate, VIN and brand-model-year search" actions={<button className="btn primary" onClick={() => setAdding(true)}>+ Add model</button>} />
      <div className="notice">
        Plate and VIN lookup will use the licensed vehicle data provider the client picks (TecDoc, OEM catalogue or a VAHAN-based API). Until then this list is demo data and models can be added by hand.
      </div>
      <div className="stats">
        <Stat label="Brands" value={brands.size} />
        <Stat label="Models" value={db.vehicleMaster.length} tone="green" />
        <Stat label="Parts mapped (fitment)" value={db.vehicleMaster.reduce((s, m) => s + m.partsMapped, 0).toLocaleString('en-IN')} tone="blue" />
        <Stat label="Data provider" value="Not connected" tone="amber" hint="Waiting on client" />
      </div>
      <Card>
        <div className="toolbar">
          <Tabs value={type} onChange={setType} options={[
            { value: 'all', label: 'All', count: db.vehicleMaster.length },
            { value: 'Car', label: 'Cars', count: db.vehicleMaster.filter((m) => m.type === 'Car').length },
            { value: 'Bike', label: 'Bikes', count: db.vehicleMaster.filter((m) => m.type === 'Bike').length },
            { value: 'Commercial', label: 'Commercial', count: db.vehicleMaster.filter((m) => m.type === 'Commercial').length },
          ]} />
          <Search value={q} onChange={setQ} placeholder="Search brand, model, variant, engine" />
        </div>
        <DataTable
          rows={list}
          rowKey={(m) => m.id}
          csvName="vehicle-master"
          initialSort={{ key: 'brand', dir: 'asc' }}
          columns={[
            { key: 'brand', label: 'Brand', value: (m) => `${m.brand} ${m.model}`, render: (m) => <strong>{m.brand}</strong> },
            { key: 'model', label: 'Model', value: (m) => m.model, render: (m) => <>{m.model}<div className="small muted">{m.type}</div></> },
            { key: 'years', label: 'Years', value: (m) => m.yearFrom, render: (m) => `${m.yearFrom}–${m.yearTo}` },
            { key: 'fuel', label: 'Fuel', value: (m) => m.fuels.join('/'), render: (m) => m.fuels.map((f) => <span key={f} className="chip">{f}</span>) },
            { key: 'var', label: 'Variants', value: (m) => m.variants.join('/'), render: (m) => <span className="small">{m.variants.join(', ')}</span> },
            { key: 'engine', label: 'Engine', value: (m) => m.engine, render: (m) => <span className="small">{m.engine}</span> },
            { key: 'parts', label: 'Parts mapped', num: true, value: (m) => m.partsMapped, render: (m) => m.partsMapped.toLocaleString('en-IN') },
          ]}
        />
      </Card>
      <Drawer open={adding} title="Add vehicle model" onClose={() => setAdding(false)} footer={<button className="btn primary" onClick={save} disabled={!form.brand.trim() || !form.model.trim()}>Save model</button>}>
        <div className="stack">
          <Field label="Brand"><input className="input" list="brands" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="e.g. Maruti Suzuki" /></Field>
          <datalist id="brands">{[...brands].map((b) => <option key={b} value={b} />)}</datalist>
          <Field label="Model"><input className="input" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="e.g. Dzire" /></Field>
          <Field label="Type">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as VehicleType })}>
              <option>Car</option><option>Bike</option><option>Commercial</option>
            </select>
          </Field>
          <div className="row gap">
            <Field label="Year from"><input className="input" type="number" value={form.yearFrom} onChange={(e) => setForm({ ...form, yearFrom: Number(e.target.value) })} /></Field>
            <Field label="Year to"><input className="input" type="number" value={form.yearTo} onChange={(e) => setForm({ ...form, yearTo: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Fuel">
            <div className="row gap-sm wrap">
              {FUELS.map((f) => (
                <label key={f} className="check-chip">
                  <input type="checkbox" checked={form.fuels.includes(f)} onChange={(e) => setForm({ ...form, fuels: e.target.checked ? [...form.fuels, f] : form.fuels.filter((x) => x !== f) })} /> {f}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Variants (comma separated)"><input className="input" value={form.variants} onChange={(e) => setForm({ ...form, variants: e.target.value })} placeholder="LXi, VXi, ZXi" /></Field>
          <Field label="Engine"><input className="input" value={form.engine} onChange={(e) => setForm({ ...form, engine: e.target.value })} placeholder="1.2L K-Series" /></Field>
        </div>
      </Drawer>
    </>
  );
}
