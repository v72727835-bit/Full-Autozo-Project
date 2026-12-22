import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { duration, inr } from '../../lib';
import { CATEGORY_NAME, VEHICLES } from '../../mocks/data';
import { useDb } from '../../services/db';
import {
  addToCart, findPlate, fitsVehicle, itemsFor, locateByGps, serviceCheck, setPincode, setQty, setVehicle, storeBySlug, vehicleLabel, visitOf,
} from '../../services/store.service';
import { CategoryIcon, Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Card } from '../../components/ui';
import type { CatalogItem, Store } from '../../types';

export function ShopHomePage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const v = visitOf(db, store.id);
  const items = itemsFor(db, store.id);
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [onlyFit, setOnlyFit] = useState(true);
  const needsVehicle = store.categories.some((c) => ['spare_parts', 'tyres', 'battery', 'garage', 'washing', 'rto'].includes(c));
  const partsStore = store.categories.some((c) => ['spare_parts', 'tyres', 'battery'].includes(c));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) =>
      (cat === 'all' || i.category === cat) &&
      (!t || [i.name, i.partNumber, i.brand, i.description, CATEGORY_NAME[i.category]].some((x) => x?.toLowerCase().includes(t))) &&
      (!partsStore || !onlyFit || fitsVehicle(i, v.vehicleKey)));
  }, [items, cat, q, onlyFit, v.vehicleKey, partsStore]);

  return (
    <>
      <section className="sf-hero">
        <div className="row gap">
          <Logo store={store} size="big" />
          <div className="grow">
            <h1>{store.name}</h1>
            <p>{store.tagline}</p>
          </div>
        </div>
        <div className="row gap-sm wrap">
          {store.specialist && <span className="owner-chip"><Icon name="wrench" size={16} />{store.specialist}</span>}
          <span className="owner-chip"><Icon name="pin" size={16} />Delivers within {store.serviceRadiusKm} km</span>
          {store.categories.includes('washing') && <span className="owner-chip"><Icon name="camera" size={16} />Before and after {store.washProof === 'photo_video' ? 'photo and video' : 'photos'}</span>}
        </div>
      </section>

      <div className="grid-2">
        <LocationCard store={store} pincode={v.pincode} />
        {needsVehicle && <VehicleCard store={store} vehicleKey={v.vehicleKey} plate={v.plate} />}
      </div>

      <div className="toolbar" style={{ margin: 0 }}>
        <div className="cat-row">
          <button className={`cat-chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>All</button>
          {store.categories.map((c) => (
            <button key={c} className={`cat-chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}><CategoryIcon id={c} size={18} />{CATEGORY_NAME[c]}</button>
          ))}
        </div>
        <div className="row gap wrap">
          {partsStore && v.vehicleKey && (
            <label className="check-chip"><input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> Only parts that fit my vehicle</label>
          )}
          <input className="input search" placeholder={partsStore ? 'Search part name, part number or brand' : 'Search services'} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {shown.length === 0 ? (
        <Card><div className="empty">Nothing found{v.vehicleKey && onlyFit ? ' for your vehicle. Untick "Only parts that fit" to see everything.' : '.'}</div></Card>
      ) : (
        <div className="product-grid">
          {shown.map((i) => <ProductCard key={i.id} store={store} item={i} qty={v.cart.find((c) => c.itemId === i.id)?.qty ?? 0} vehicleKey={v.vehicleKey} />)}
        </div>
      )}
    </>
  );
}

function LocationCard({ store, pincode }: { store: Store; pincode?: string }) {
  const [pin, setPin] = useState(pincode ?? '');
  const check = serviceCheck(store, pincode);
  return (
    <Card title="Your location">
      <div className="row gap wrap">
        <input className="input" style={{ maxWidth: 160 }} inputMode="numeric" maxLength={6} placeholder="Pincode" aria-label="Pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        <button className="btn ghost" disabled={pin.length !== 6} onClick={() => setPincode(store.id, pin)}>Check</button>
        <button className="btn ghost" onClick={() => setPin(locateByGps(store))}><Icon name="pin" size={18} />Use GPS</button>
      </div>
      <div style={{ marginTop: 10 }}>
        {!pincode && <span className="small muted">Enter your pincode to see if {store.name} delivers to you.</span>}
        {pincode && !check.known && <span className="loc-pill bad"><Icon name="warning" size={16} bold />Pincode {pincode} is not in the demo list. Try 221005, 231216 or 226016.</span>}
        {check.known && check.ok && <span className="loc-pill ok"><Icon name="check" size={16} bold />{check.place!.area}, {check.place!.city}, {check.distanceKm} km away. We deliver here.</span>}
        {check.known && !check.ok && <span className="loc-pill bad"><Icon name="warning" size={16} bold />{check.place!.area}, {check.place!.city} is {check.distanceKm} km away. {store.name} serves up to {store.serviceRadiusKm} km.</span>}
      </div>
    </Card>
  );
}

function VehicleCard({ store, vehicleKey, plate }: { store: Store; vehicleKey?: string; plate?: string }) {
  const [mode, setMode] = useState<'plate' | 'model'>('plate');
  const [p, setP] = useState(plate ?? '');
  const [err, setErr] = useState('');
  const [brand, setBrand] = useState('');
  const brands = [...new Set(VEHICLES.map((x) => x.brand))];
  const lookup = () => {
    const key = findPlate(p);
    if (!key) return setErr('Plate not found in demo data. Try UP65AB1234 or UP64BT4521, or pick the model.');
    setErr('');
    setVehicle(store.id, key, p.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  };
  return (
    <Card title="Your vehicle" actions={vehicleKey ? <button className="btn ghost small" onClick={() => setVehicle(store.id, undefined)}>Change</button> : undefined}>
      {vehicleKey ? (
        <div className="vehicle-line">
          {plate && <span className="plate">{plate}</span>}
          <strong>{vehicleLabel(vehicleKey)}</strong>
        </div>
      ) : (
        <div className="stack">
          <div className="seg">
            <button className={`seg-btn ${mode === 'plate' ? 'active' : ''}`} onClick={() => setMode('plate')}>Number plate</button>
            <button className={`seg-btn ${mode === 'model' ? 'active' : ''}`} onClick={() => setMode('model')}>Brand, model, year</button>
          </div>
          {mode === 'plate' ? (
            <div className="row gap">
              <input className="input upper" placeholder="UP65AB1234" aria-label="Number plate" value={p} onChange={(e) => setP(e.target.value)} />
              <button className="btn primary" disabled={p.length < 6} onClick={lookup}>Find</button>
            </div>
          ) : (
            <div className="row gap wrap">
              <select className="input" value={brand} onChange={(e) => setBrand(e.target.value)}>
                <option value="">Brand</option>
                {brands.map((b) => <option key={b}>{b}</option>)}
              </select>
              <select className="input" disabled={!brand} value="" onChange={(e) => setVehicle(store.id, e.target.value)}>
                <option value="">Model and year</option>
                {VEHICLES.filter((x) => x.brand === brand).map((x) => <option key={x.key} value={x.key}>{x.model} {x.years} {x.fuel}</option>)}
              </select>
            </div>
          )}
          {err && <span className="error">{err}</span>}
        </div>
      )}
    </Card>
  );
}

function ProductCard({ store, item, qty, vehicleKey }: { store: Store; item: CatalogItem; qty: number; vehicleKey?: string }) {
  const nav = useNavigate();
  const out = item.kind === 'product' && (item.stock ?? 0) <= 0;
  const off = item.mrp ? Math.round(((item.mrp - item.price) / item.mrp) * 100) : 0;
  const fits = item.fits && item.fits.length > 0 && vehicleKey;
  return (
    <article className="product">
      <div className="thumb"><CategoryIcon id={item.category} item={item.name} size={46} light /></div>
      <div className="row between gap-sm">
        <strong>{item.name}</strong>
        {item.source && <span className="badge badge-violet">{item.source}</span>}
      </div>
      <div className="small muted">{item.brand ? `${item.brand}, ` : ''}{item.description}</div>
      {item.partNumber && <div className="small muted">Part no <code>{item.partNumber}</code></div>}
      {fits && (fitsVehicle(item, vehicleKey) ? <span className="fit-yes"><Icon name="check" size={15} bold />Fits your {vehicleLabel(vehicleKey).split(' ').slice(0, 2).join(' ')}</span> : <span className="fit-no">Does not fit your vehicle</span>)}
      {item.includes && <div className="small">{item.includes.join(', ')}</div>}
      {item.durationMins && <div className="small muted with-icon"><Icon name="clock" size={15} />{item.kind === 'document' ? `About ${duration(item.durationMins)}` : duration(item.durationMins)}{item.doorstep ? ', at your address' : ''}</div>}
      {item.needsDocs && <div className="small muted">Documents: {item.needsDocs.join(', ')}</div>}
      {item.oldBatteryExchange && <div className="small success">Give your old battery and save {inr(item.oldBatteryExchange)}</div>}
      {item.kind === 'product' && <div className={`small ${out ? 'error' : (item.stock ?? 0) <= 3 ? 'countdown' : 'muted'}`}>{out ? 'Out of stock' : (item.stock ?? 0) <= 3 ? `Only ${item.stock} left` : 'In stock'}</div>}
      <div className="row between" style={{ marginTop: 'auto' }}>
        <div className="price-line">
          <span className="price">{inr(item.price)}</span>
          {item.mrp && <span className="mrp">{inr(item.mrp)}</span>}
          {off > 0 && <span className="off">{off}% off</span>}
        </div>
        {qty > 0 ? (
          <div className="qty">
            <button onClick={() => setQty(store.id, item.id, qty - 1)} aria-label={`One less ${item.name}`}>−</button>
            <span>{qty}</span>
            <button disabled={item.kind !== 'product'} onClick={() => setQty(store.id, item.id, qty + 1)} aria-label={`One more ${item.name}`}>+</button>
          </div>
        ) : (
          <button className="btn primary" disabled={out} onClick={() => addToCart(store.id, item.id)}>{item.kind === 'product' ? 'Add' : 'Book'}</button>
        )}
      </div>
      {qty > 0 && <button className="btn ghost small" onClick={() => nav(`/s/${store.slug}/cart`)}>Go to cart</button>}
    </article>
  );
}
