import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDb } from '../services/db';
import { logout, removeCategory, requestCategory, updateProfile, uploadDocument } from '../services/partner.service';
import { CATEGORIES, categoryName } from '../mocks/data';
import { date } from '../lib';
import { Icon } from '../components/Icon';
import { Badge, Card, Field, FilePick, KV, PageHeader } from '../components/ui';

export function ProfilePage() {
  const db = useDb();
  const p = db.partner!;
  const nav = useNavigate();
  const [radius, setRadius] = useState(p.serviceRadiusKm);
  const [specialist, setSpecialist] = useState(p.specialist ?? '');
  const [address, setAddress] = useState(p.address);
  const [saved, setSaved] = useState(false);
  const dirty = radius !== p.serviceRadiusKm || specialist !== (p.specialist ?? '') || address !== p.address;
  const pending = p.pendingCategories ?? [];

  return (
    <>
      <div className="show-sm more-grid">
        <Link to="/catalog"><Icon name="items" />Products & services</Link>
        <Link to="/earnings"><Icon name="earnings" />Earnings & payouts</Link>
        <Link to="/complaints"><Icon name="complaint" />Complaints</Link>
        <button onClick={() => { logout(); nav('/login'); }}><Icon name="logout" />Log out</button>
      </div>
      <PageHeader title="Business profile" sub={`${p.id}, partner since ${date(p.joinedAt)}`} actions={<Badge value={p.verification} />} />

      <div className="grid-2">
        <Card title="Business">
          <KV items={[
            ['Business', p.name],
            ['Owner', p.owner],
            ['Mobile', `+91 ${p.phone}`],
            ['Type', p.type],
            ['GSTIN', p.gstin ?? 'Not given'],
            ['PAN', p.pan ?? 'Not given'],
            ['City', `${p.city} ${p.pincode}`],
            ['Rating', p.ratingCount ? `★ ${p.rating} (${p.ratingCount})` : 'Not given'],
          ]} />
          {p.whiteLabelId && <p className="small muted" style={{ marginTop: 12 }}>You also run your own white-label store ({p.whiteLabelId}); it is set up from the Autozo admin.</p>}
        </Card>

        <Card title="Service area & specialist">
          <div className="stack">
            <Field label="How far you go or deliver">
              <div className="row gap">
                <span className="radius-val">{radius} km</span>
                <input type="range" min={5} max={50} value={radius} onChange={(e) => { setRadius(Number(e.target.value)); setSaved(false); }} />
              </div>
              <span className="small muted">Customers within this distance of {p.pincode} can send you requests (5 to 50 km).</span>
            </Field>
            {p.categories.some((c) => c === 'garage' || c === 'battery') && (
              <Field label="Specialist in"><input className="input" value={specialist} onChange={(e) => { setSpecialist(e.target.value); setSaved(false); }} /></Field>
            )}
            <Field label="Shop / office address"><input className="input" value={address} onChange={(e) => { setAddress(e.target.value); setSaved(false); }} /></Field>
            <div className="row gap">
              <button className="btn primary" disabled={!dirty} onClick={() => { updateProfile({ serviceRadiusKm: radius, specialist: specialist.trim() || undefined, address }); setSaved(true); }}>Save</button>
              {saved && <span className="success">Saved</span>}
            </div>
          </div>
        </Card>
      </div>

      <Card title="Categories">
        <p className="small muted" style={{ marginTop: 0 }}>Adding a category needs Autozo approval. You get requests only in the categories marked active.</p>
        <div className="choice-grid">
          {CATEGORIES.filter((c) => c.id !== 'accessories').map((c) => {
            const on = p.categories.includes(c.id);
            const wait = pending.includes(c.id);
            return (
              <div key={c.id} className={`choice ${on ? 'on' : ''}`}>
                <span>{c.name}</span>
                <small>{on ? 'Active' : wait ? 'Waiting for approval' : c.description}</small>
                {on ? (
                  p.categories.length > 1 && <button className="btn ghost small" style={{ marginTop: 6 }} onClick={() => removeCategory(c.id)}>Stop</button>
                ) : !wait && <button className="btn ghost small" style={{ marginTop: 6 }} onClick={() => requestCategory(c.id)}>Ask to add</button>}
              </div>
            );
          })}
        </div>
        {pending.length > 0 && <p className="small muted">Asked to add: {pending.map(categoryName).join(', ')}</p>}
      </Card>

      <Card title="Documents (KYC)">
        <div className="stack">
          {p.documents.map((d) => (
            <div key={d.id} className="row gap">
              <div className="grow">
                <FilePick label={`${d.name}${d.required ? '' : ' (optional)'}`} accept="image/*,application/pdf" file={d.file} onPick={(n) => uploadDocument(d.id, n)} hint={d.status === 'Missing' ? 'Not uploaded' : undefined} />
              </div>
              <Badge value={d.status} />
            </div>
          ))}
          {p.photoProofRequired && <div className="banner warn">Washing jobs need a before and after photo or video on every order.</div>}
        </div>
      </Card>
    </>
  );
}
