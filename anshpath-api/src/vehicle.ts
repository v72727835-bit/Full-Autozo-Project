import type { App } from './app';
import { AppError, inMins, nowIso } from './db';

/**
 * Number plate / chassis lookup through a licensed provider that the super admin connects.
 * The provider URL has {plate} or {vin} in it and the key goes as a bearer token.
 * Answers are kept 90 days because each question costs money.
 */
export interface FoundVehicle { brand: string; model: string; variant: string; year: number; fuel: string; engine?: string; color?: string; type: string; plateNumber?: string; vin?: string }

export async function lookupVehicle(app: App, q: { plate?: string; vin?: string }): Promise<FoundVehicle> {
  const plate = (q.plate ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const vin = (q.vin ?? '').toUpperCase().trim();
  if (plate ? !/^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/.test(plate) : !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) throw new AppError(plate || !vin ? 'Enter a valid number plate, like MH12AB1234' : 'Chassis number has 17 letters and digits');
  const i = app.integrations;
  if (!i.vehicleUrl || !i.vehicleSealed) throw new AppError('Number plate search is not open yet. Pick the brand, model and year.', 503);
  const key = `vehicle:${plate || vin}`;
  const kept = app.sql.getKv<{ at: string; v?: FoundVehicle }>(key, { at: '' });
  if (kept.v && kept.at > inMins(-90 * 1440)) return kept.v;
  if (!i.vehicleUrl.includes(plate ? '{plate}' : '{vin}')) throw new AppError(plate ? 'Search by chassis number, or pick the model' : 'Search by number plate, or pick the model');
  let j: any;
  try {
    const r = await app.fetch(i.vehicleUrl.replace('{plate}', encodeURIComponent(plate)).replace('{vin}', encodeURIComponent(vin)), { headers: { Authorization: `Bearer ${app.box.open(i.vehicleSealed)}`, Accept: 'application/json' }, signal: AbortSignal.timeout(12_000) });
    j = await r.json(); if (!r.ok) throw new Error(String(r.status));
  } catch (e) { console.error('vehicle lookup', (e as Error).message); throw new AppError('Could not find this vehicle now. Pick the brand, model and year.', 502); }
  const v = readVehicle(j); if (!v) throw new AppError('Vehicle not found. Pick the brand, model and year.', 404);
  const found = { ...v, plateNumber: plate || undefined, vin: vin || v.vin };
  app.sql.setKv(key, { at: nowIso(), v: found });
  return found;
}

/** Providers name the same fields differently, so look for the usual names at any depth. */
export function readVehicle(j: unknown): FoundVehicle | undefined {
  const flat = new Map<string, string>();
  const walk = (o: unknown) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (v && typeof v === 'object') walk(v); else if (v !== null && v !== '' && v !== undefined) { const n = k.toLowerCase().replace(/[^a-z]/g, ''); if (!flat.has(n)) flat.set(n, String(v)); } } };
  walk(j);
  const get = (...names: string[]) => names.map((n) => flat.get(n)).find(Boolean) ?? '';
  const brand = get('brand', 'make', 'maker', 'manufacturer', 'makerdescription', 'vehiclemanufacturername'); const model = get('model', 'makermodel', 'modelname', 'vehiclemodel');
  if (!brand || !model) return undefined;
  const fuelText = get('fuel', 'fueltype', 'fueldescr', 'type').toLowerCase();
  const fuel = fuelText.includes('electric') ? 'Electric' : fuelText.includes('hybrid') ? 'Hybrid' : fuelText.includes('cng') ? 'CNG' : fuelText.includes('diesel') ? 'Diesel' : 'Petrol';
  const cls = get('vehicleclass', 'class', 'category', 'vehiclecategory').toLowerCase();
  const year = Number((get('year', 'manufacturingyear', 'manufacturingdate', 'mfgyear', 'manufacturedate', 'registrationdate', 'regdate').match(/(19|20)\d{2}/) ?? [])[0] ?? 0);
  return { brand, model, variant: get('variant'), year: year || new Date().getFullYear(), fuel, engine: get('cubiccapacity', 'enginecc', 'cc') || undefined, color: get('color', 'colour', 'vehiclecolour') || undefined, vin: undefined, type: /cycle|scooter|2w|two/.test(cls) ? 'Bike' : /goods|bus|commercial|transport/.test(cls) ? 'Commercial' : 'Car' };
}
