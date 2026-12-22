import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { duration, inr } from '../../lib';
import { link } from '../../services/live';
import { categoryName, modelName, useMaster } from '../../services/master';
import { findPlate, fitsVehicle, locate, serviceCheck, setPincode, setQty, setVehicle, useShop } from '../../services/shop';
import { CategoryIcon, Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Card } from '../../components/ui';
import type { CatalogItem } from '../../types';

const PARTS = ['spare_parts', 'tyres', 'battery', 'accessories'];

export function ShopHomePage() {
  const { store, catalog, visit: v } = useShop();
  useMaster();
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [onlyFit, setOnlyFit] = useState(true);
  const partsStore = store.categories.some((c) => PARTS.includes(c));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return catalog.filter((i) =>
      (cat === 'all' || i.category === cat) &&
      (!t || [i.name, i.partNumber, i.brand, i.description, categoryName(i.category)].some((x) => x?.toLowerCase().includes(t))) &&
      (!onlyFit || fitsVehicle(i, v.vehicle)));
  }, [catalog, cat, q, onlyFit, v.vehicle]);

  return (
    <>
      <section className={`sf-hero ${store.photoUrl ? 'with-photo' : ''}`}>
        <div className="stack">
          <div className="row gap">
            <Logo store={store} size="big" />
            <div className="grow">
              <h1>{store.name}</h1>
              {store.tagline && <p>{store.tagline}</p>}
            </div>
          </div>
          <div className="row gap wrap">
            {store.specialist && <span className="owner-chip"><Icon name="wrench" size={16} />{store.specialist}</span>}
            <span className="owner-chip"><Icon name="pin" size={16} />Serves {store.serviceRadiusKm} km around {store.city}</span>
            {store.categories.includes('washing') && <span className="owner-chip"><Icon name="camera" size={16} />Before and after {store.washProof === 'photo_video' ? 'photo and video' : 'photos'}</span>}
          </div>
        </div>
        {store.photoUrl && <img src={link(store.photoUrl)} alt={`${store.name} shop`} />}
      </section>

      <div className="grid-2">
        <LocationCard />
        <VehicleCard />
      </div>

      {catalog.length > 0 && (
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="cat-row">
            <button className={`cat-chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>All</button>
            {store.categories.map((c) => (
              <button key={c} className={`cat-chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}><CategoryIcon id={c} size={18} />{categoryName(c)}</button>
            ))}
          </div>
          <div className="row gap wrap">
            {partsStore && v.vehicle?.modelId && <label className="check-chip"><input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> Only parts that fit my vehicle</label>}
            <input className="input search" type="search" aria-label="Search this store" placeholder={partsStore ? 'Part name, part number or brand' : 'Search services'} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <Card><div className="empty">{!catalog.length ? `${store.name} has not added items yet.` : v.vehicle?.modelId && onlyFit ? 'Nothing found for your vehicle. Untick "Only parts that fit" to see everything.' : 'Nothing found. Try another word.'}</div></Card>
      ) : (
        <div className="product-grid">{shown.map((i) => <ProductCard key={i.id} item={i} />)}</div>
      )}
    </>
  );
}

function LocationCard() {
  const { shop, store, visit: { place } } = useShop();
  const [pin, setPin] = useState(place?.pincode ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const check = serviceCheck(store, place);
  const run = async (fn: () => Promise<unknown>) => { setErr(''); setBusy(true); try { await fn(); setPin(shop.visit().place?.pincode ?? ''); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <Card title="Your location">
      <form className="row gap wrap" onSubmit={(e: FormEvent) => { e.preventDefault(); void run(() => setPincode(shop, pin)); }}>
        <input className="input" style={{ maxWidth: 160 }} inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="Pincode" aria-label="Pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        <button className="btn ghost" disabled={busy || pin.length !== 6}>Check</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => void run(() => locate(shop))}><Icon name="pin" size={18} />{busy ? 'Checking…' : 'Use GPS'}</button>
      </form>
      <div style={{ marginTop: 10 }}>
        {err ? <span className="loc-pill bad"><Icon name="warning" size={16} bold />{err}</span>
          : !place ? <span className="small muted">Enter your pincode to see if {store.name} reaches you.</span>
          : check.ok ? <span className="loc-pill ok"><Icon name="check" size={16} bold />{place.area || place.city}, about {check.distanceKm} km away. {store.name} serves you.</span>
          : <span className="loc-pill bad"><Icon name="warning" size={16} bold />{place.area || place.city} is about {check.distanceKm} km away. {store.name} serves up to {store.serviceRadiusKm} km.</span>}
      </div>
    </Card>
  );
}

function VehicleCard() {
  const { shop, visit: { vehicle } } = useShop();
  const { models } = useMaster();
  const [mode, setMode] = useState<'plate' | 'model'>('model');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [brand, setBrand] = useState('');
  const [modelId, setModelId] = useState('');
  const [year, setYear] = useState('');
  const [fuel, setFuel] = useState('');
  const brands = [...new Set(models.map((x) => x.brand))].sort();
  const m = models.find((x) => x.id === modelId);
  const years = m ? Array.from({ length: Math.min(m.yearTo, new Date().getFullYear() + 1) - m.yearFrom + 1 }, (_, i) => String(m.yearTo - i)).filter((y) => Number(y) >= m.yearFrom) : [];
  const lookup = async (e: FormEvent) => { e.preventDefault(); setErr(''); setBusy(true); try { await findPlate(shop, p, models); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  return (
    <Card title="Your vehicle" actions={vehicle ? <button className="btn ghost small" onClick={() => setVehicle(shop, undefined)}>Change</button> : undefined}>
      {vehicle ? (
        <div className="vehicle-line">{vehicle.plate && <span className="plate">{vehicle.plate}</span>}<strong>{vehicle.label}</strong></div>
      ) : (
        <div className="stack">
          <div className="seg">
            <button className={`seg-btn ${mode === 'model' ? 'active' : ''}`} onClick={() => setMode('model')}>Brand, model, year</button>
            <button className={`seg-btn ${mode === 'plate' ? 'active' : ''}`} onClick={() => setMode('plate')}>Number plate</button>
          </div>
          {mode === 'plate' ? (
            <form className="row gap" onSubmit={lookup}>
              <input className="input upper" placeholder="UP65AB1234" aria-label="Number plate" value={p} onChange={(e) => setP(e.target.value)} />
              <button className="btn ghost" disabled={busy || p.length < 6}>{busy ? 'Finding…' : 'Find'}</button>
            </form>
          ) : (
            <form className="row gap wrap" onSubmit={(e) => { e.preventDefault(); if (m) setVehicle(shop, { modelId: m.id, label: [modelName(m), year, fuel || (m.fuels.length === 1 ? m.fuels[0] : '')].filter(Boolean).join(' ') }); }}>
              <select className="input" aria-label="Brand" value={brand} onChange={(e) => { setBrand(e.target.value); setModelId(''); setYear(''); setFuel(''); }}>
                <option value="">Brand</option>{brands.map((b) => <option key={b}>{b}</option>)}
              </select>
              <select className="input" aria-label="Model" disabled={!brand} value={modelId} onChange={(e) => { setModelId(e.target.value); setYear(''); setFuel(''); }}>
                <option value="">Model</option>{(['Car', 'Bike', 'Commercial'] as const).map((k) => ({ k, list: models.filter((x) => x.brand === brand && x.type === k).sort((a, b) => a.model.localeCompare(b.model)) })).filter((g) => g.list.length).map((g) => (
                  <optgroup key={g.k} label={{ Car: 'Cars', Bike: 'Bikes and scooters', Commercial: 'Trucks, autos and buses' }[g.k]}>{g.list.map((x) => <option key={x.id} value={x.id}>{x.model}</option>)}</optgroup>
                ))}
              </select>
              <select className="input" aria-label="Year" disabled={!m} value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Year</option>{years.map((y) => <option key={y}>{y}</option>)}
              </select>
              {m && m.fuels.length > 1 && <select className="input" aria-label="Fuel" value={fuel} onChange={(e) => setFuel(e.target.value)}><option value="">Fuel</option>{m.fuels.map((f) => <option key={f}>{f}</option>)}</select>}
              <button className="btn ghost" disabled={!m || !year}>Save</button>
            </form>
          )}
          {err && <span className="error">{err}</span>}
        </div>
      )}
    </Card>
  );
}

function ProductCard({ item }: { item: CatalogItem }) {
  const { shop, store, visit } = useShop();
  const nav = useNavigate();
  const qty = visit.cart.find((c) => c.itemId === item.id)?.qty ?? 0;
  const stock = item.stock ?? 0;
  const out = item.kind === 'product' && stock <= 0;
  const off = item.mrp ? Math.round(((item.mrp - item.price) / item.mrp) * 100) : 0;
  const knowsFit = !!item.fits?.length && !!visit.vehicle?.modelId;
  return (
    <article className="product">
      <div className="thumb">{item.photoUrl ? <img src={link(item.photoUrl)} alt="" loading="lazy" /> : <CategoryIcon id={item.category} item={item.name} size={46} light />}</div>
      <div className="row between gap-sm">
        <strong>{item.name}</strong>
        {item.source && <span className="tag">{item.source}</span>}
      </div>
      <div className="small muted">{[item.brand, item.description].filter(Boolean).join(', ')}</div>
      {item.partNumber && <div className="small muted">Part no <code>{item.partNumber}</code></div>}
      {knowsFit && (fitsVehicle(item, visit.vehicle) ? <span className="fit-yes"><Icon name="check" size={15} bold />Fits your vehicle</span> : <span className="fit-no">Does not fit your vehicle</span>)}
      {!!item.includes?.length && <div className="small">{item.includes.join(', ')}</div>}
      {!!item.durationMins && <div className="small muted with-icon"><Icon name="clock" size={15} />{item.kind === 'document' ? `About ${duration(item.durationMins)}` : duration(item.durationMins)}{item.doorstep ? ', at your address' : ''}</div>}
      {!!item.needsDocs?.length && <div className="small muted">Documents: {item.needsDocs.join(', ')}</div>}
      {!!item.oldBatteryExchange && <div className="small success">Give your old battery and save {inr(item.oldBatteryExchange)}</div>}
      {item.kind === 'product' && <div className={`small ${out ? 'error' : stock <= 3 ? 'countdown' : 'muted'}`}>{out ? 'Out of stock' : stock <= 3 ? `Only ${stock} left` : 'In stock'}</div>}
      <div className="row between" style={{ marginTop: 'auto' }}>
        <div className="price-line">
          <span className="price">{inr(item.price)}</span>
          {off > 0 && <><span className="mrp">{inr(item.mrp!)}</span><span className="off">{off}% off</span></>}
        </div>
        {qty > 0 ? (
          <div className="qty">
            <button onClick={() => setQty(shop, item.id, qty - 1)} aria-label={`One less ${item.name}`}>−</button>
            <span>{qty}</span>
            <button disabled={item.kind !== 'product' || qty >= stock} onClick={() => setQty(shop, item.id, qty + 1)} aria-label={`One more ${item.name}`}>+</button>
          </div>
        ) : (
          <button className="btn primary" disabled={out} onClick={() => setQty(shop, item.id, 1)}>{item.kind === 'product' ? 'Add' : 'Book'}</button>
        )}
      </div>
      {qty > 0 && <button className="btn ghost small" onClick={() => nav(`/s/${store.slug}/cart`)}>Go to cart</button>}
    </article>
  );
}
