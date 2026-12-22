import { FuelType, Vehicle } from '../types/models';
import {
  KNOWN_REGISTRATIONS,
  MasterBrand,
  MasterModel,
  VEHICLE_MASTER,
} from '../mocks/vehicles';
import { ApiError, delay } from './api/client';
import { cleanPlate, isValidPlate, isValidVin } from '../utils/validators';

/**
 * Vehicle master database + decoding.
 * Real implementation: client's licensed provider (registration lookup, VIN decode, TecDoc/OEM catalogue).
 * Keep the function signatures; swap the bodies.
 */

const hash = (s: string) =>
  s.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);

/** Deterministic pick so the same plate always decodes to the same mock vehicle. */
function pseudoVehicle(seed: string, extra: Partial<Vehicle>): Vehicle {
  const h = hash(seed);
  const brand = VEHICLE_MASTER[h % VEHICLE_MASTER.length];
  const m = brand.models[h % brand.models.length];
  const year = m.years[h % m.years.length];
  return {
    id: `veh_${seed}`,
    type: m.type,
    brand: brand.brand,
    model: m.model,
    variant: m.variants[h % m.variants.length],
    year,
    fuel: m.fuels[h % m.fuels.length],
    engine: m.engine,
    transmission: h % 3 === 0 ? 'Automatic' : 'Manual',
    ...extra,
  };
}

export async function lookupByPlate(input: string): Promise<Vehicle> {
  const plate = cleanPlate(input);
  if (!isValidPlate(plate))
    throw new ApiError('Enter a valid number plate, like MH12AB1234');
  await delay(900);
  return (
    KNOWN_REGISTRATIONS.find(v => v.plateNumber === plate) ??
    pseudoVehicle(plate, { plateNumber: plate })
  );
}

export async function lookupByVin(input: string): Promise<Vehicle> {
  const vin = input.trim().toUpperCase();
  if (!isValidVin(vin))
    throw new ApiError(
      'VIN / chassis number looks wrong. It has 17 letters and digits (no I, O or Q).',
    );
  await delay(900);
  return (
    KNOWN_REGISTRATIONS.find(v => v.vin === vin) ?? pseudoVehicle(vin, { vin })
  );
}

export async function getBrands(): Promise<MasterBrand[]> {
  await delay(300);
  return VEHICLE_MASTER;
}

export async function getModels(brand: string): Promise<MasterModel[]> {
  await delay(250);
  return VEHICLE_MASTER.find(b => b.brand === brand)?.models ?? [];
}

export function buildVehicle(
  brand: string,
  m: MasterModel,
  year: number,
  fuel: FuelType,
  variant: string,
): Vehicle {
  return {
    id: `veh_${hash(brand + m.model + year + fuel + variant)}`,
    type: m.type,
    brand,
    model: m.model,
    variant,
    year,
    fuel,
    engine: m.engine,
    transmission: 'Manual',
  };
}
