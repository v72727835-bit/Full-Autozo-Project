import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { logout, setRadius, updateVehicle, uploadDocument } from '../services/rider.service';
import { date } from '../lib';
import type { VehicleType } from '../types';
import { Badge, Card, Drawer, Field, FilePick, KV, PageHeader } from '../components/ui';

const TYPES: VehicleType[] = ['Bike', 'Scooter', 'Electric scooter', 'Three-wheeler'];

export function ProfilePage() {
  const r = useDb().rider!;
  const nav = useNavigate();
  const [km, setKm] = useState(r.serviceRadiusKm);
  const [editVehicle, setEditVehicle] = useState(false);

  return (
    <>
      <PageHeader title="My profile" sub={`${r.id}, joined ${date(r.joinedAt)}`} actions={<button className="btn ghost" onClick={() => { logout(); nav('/login'); }}>Log out</button>} />

      <div className="grid-2">
        <Card title="Me">
          <KV items={[
            ['Name', r.name],
            ['Mobile', `+91 ${r.phone}`],
            ['Status', <Badge key="v" value={r.verification} />],
            ['Rating', r.ratingCount ? `★ ${r.rating} (${r.ratingCount})` : 'New'],
            ['City', `${r.city} ${r.pincode}`],
            ['Start area', r.baseArea],
          ]} />
        </Card>
        <Card title="Vehicle" actions={<button className="btn ghost small" onClick={() => setEditVehicle(true)}>Change</button>}>
          <KV items={[
            ['Type', r.vehicle.type],
            ['Model', r.vehicle.model],
            ['Number plate', <span key="p" className="plate">{r.vehicle.plate}</span>],
          ]} />
          <span className="small muted">A new vehicle needs its RC and insurance checked again.</span>
        </Card>
      </div>

      <Card title="Work area">
        <div className="row gap wrap">
          <span className="radius-val">{km} km</span>
          <input type="range" min={5} max={50} step={1} value={km} onChange={(e) => { const v = Number(e.target.value); setKm(v); setRadius(v); }} style={{ flex: 1, minWidth: 180 }} aria-label="Work area" />
        </div>
        <span className="small muted">You get jobs from shops up to this far from {r.baseArea} (5 to 50 km).</span>
      </Card>

      <Card title="Documents">
        <div className="stack">
          {r.documents.map((d) => (
            <div key={d.id} className="row gap wrap">
              <div className="grow">
                <FilePick label={d.name} accept="image/*,application/pdf" file={d.file} onPick={(f) => uploadDocument(d.id, f)} hint="Photo or PDF" />
              </div>
              <Badge value={d.status} />
            </div>
          ))}
        </div>
        <span className="small muted">We check new uploads before your next job.</span>
      </Card>

      {editVehicle && <VehicleDrawer onClose={() => setEditVehicle(false)} />}
    </>
  );
}

function VehicleDrawer({ onClose }: { onClose: () => void }) {
  const r = useDb().rider!;
  const [f, setF] = useState({ ...r.vehicle });
  const ok = f.model.trim().length >= 2 && /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{0,3}\s?\d{4}$/.test(f.plate.trim().toUpperCase());
  return (
    <Drawer open title="Change vehicle" onClose={onClose} footer={<div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><div className="grow" /><button className="btn primary" disabled={!ok} onClick={async () => { if ((await updateVehicle(f)).ok) onClose(); }}>Save</button></div>}>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <Field label="Type" className="full">
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as VehicleType })}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Model"><input className="input" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /></Field>
        <Field label="Number plate"><input className="input" value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value.toUpperCase() })} /></Field>
      </div>
      <p className="small muted">Upload the new RC and insurance under Documents after saving.</p>
    </Drawer>
  );
}
