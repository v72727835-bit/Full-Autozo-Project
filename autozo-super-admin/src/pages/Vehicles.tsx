import { useMemo, useState } from 'react';
import { Card, Drawer, Field, PageHeader, Search, Stat, Tabs } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { Link } from 'react-router-dom';
import { canEdit, save as send, useDb } from '../services/admin';
import type { FuelType, VehicleType } from '../types';

const FUELS: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'];

export function VehiclesPage() {
  const db = useDb();
  const may = canEdit(db, 'master');
  const ready = db.integrations.vehicleReady;
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | VehicleType>('all');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ brand: '', model: '', type: 'Car' as VehicleType, yearFrom: 2018, yearTo: 0, fuels: ['Petrol'] as FuelType[], variants: '', engine: '' });

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.vehicleMaster.filter((m) => (type === 'all' || m.type === type) && (!s || [m.brand, m.model, m.engine, ...m.variants].join(' ').toLowerCase().includes(s)));
  }, [db.vehicleMaster, q, type]);
  const brands = new Set(db.vehicleMaster.map((m) => m.brand));

  const save = async () => {
    if (!form.brand.trim() || !form.model.trim()) return;
    const r = await send('addVehicleModel', { ...form, variants: form.variants.split(',').map((v) => v.trim()).filter(Boolean) }, 'Model added');
    if (!r.ok) return;
    setAdding(false);
    setForm({ ...form, brand: '', model: '', variants: '', engine: '' });
  };

  return (
    <>
      <PageHeader title="Vehicle list" sub="Brands, models, years and variants customers can pick or find by number plate and VIN" actions={may && <button className="btn primary" onClick={() => setAdding(true)}>Add model</button>} />
      {!ready && (
        <div className="notice">
          Customers pick their vehicle from this list. Search by number plate or VIN starts after you connect a licensed vehicle data provider in <Link className="link" to="/integrations">Connections</Link>.
        </div>
      )}
      <div className="stats">
        <Stat label="Brands" value={brands.size} />
        <Stat label="Models" value={db.vehicleMaster.length} tone="green" />
        <Stat label="Plate and VIN search" value={ready ? 'Connected' : 'Not connected'} tone={ready ? 'green' : 'amber'} />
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
            { key: 'years', label: 'Years', value: (m) => m.yearFrom, render: (m) => `${m.yearFrom} to ${m.yearTo || 'now'}` },
            { key: 'fuel', label: 'Fuel', value: (m) => m.fuels.join('/'), render: (m) => m.fuels.map((f) => <span key={f} className="chip">{f}</span>) },
            { key: 'var', label: 'Variants', value: (m) => m.variants.join('/'), render: (m) => <span className="small">{m.variants.join(', ') || 'Not added'}</span> },
            { key: 'engine', label: 'Engine', value: (m) => m.engine, render: (m) => <span className="small">{m.engine}</span> },
            { key: 'act', label: '', render: (m) => may && <button className="btn ghost small" onClick={() => { if (window.confirm(`Remove ${m.brand} ${m.model} from the list?`)) void send('removeVehicleModel', { id: m.id }, 'Removed'); }}>Remove</button> },
          ]}
        />
      </Card>
      <Drawer open={adding} title="Add vehicle model" onClose={() => setAdding(false)} footer={<button className="btn primary" onClick={() => void save()} disabled={!form.brand.trim() || !form.model.trim() || !form.fuels.length}>Save model</button>}>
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
            <Field label="Last year (empty if still sold)"><input className="input" type="number" value={form.yearTo || ''} onChange={(e) => setForm({ ...form, yearTo: Number(e.target.value) })} /></Field>
          </div>
          <Field group label="Fuel">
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
