import { FuelType, Vehicle, VehicleType } from '../types/models';
import { cleanPlate, isValidPlate, isValidVin } from '../utils/validators';
import { ApiError } from './api/client';
import { getMaster, run } from './live';

export interface MasterModel {
  model: string;
  type: VehicleType;
  /** Newest first. */
  years: number[];
  fuels: FuelType[];
  variants: string[];
  engine: string;
}
export interface MasterBrand {
  brand: string;
  models: MasterModel[];
}

const vehicleId = (seed: string) =>
  `veh_${seed.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 70)}`;

async function lookup(q: { plate?: string; vin?: string }): Promise<Vehicle> {
  const { result } = await run<Omit<Vehicle, 'id'>>('lookupVehicle', q);
  return { ...result, id: vehicleId(q.plate ?? q.vin ?? '') };
}

export async function lookupByPlate(input: string): Promise<Vehicle> {
  const plate = cleanPlate(input);
  if (!isValidPlate(plate))
    throw new ApiError('Enter a valid number plate, like MH12AB1234');
  return lookup({ plate });
}

export async function lookupByVin(input: string): Promise<Vehicle> {
  const vin = input.trim().toUpperCase();
  if (!isValidVin(vin))
    throw new ApiError(
      'VIN / chassis number looks wrong. It has 17 letters and digits (no I, O or Q).',
    );
  return lookup({ vin });
}

export async function getBrands(): Promise<MasterBrand[]> {
  const { models } = await getMaster();
  const map = new Map<string, MasterModel[]>();
  for (const m of models) {
    const years: number[] = [];
    for (let y = m.yearTo; y >= m.yearFrom; y--) years.push(y);
    map.set(m.brand, [
      ...(map.get(m.brand) ?? []),
      {
        model: m.model,
        type: m.type,
        years,
        fuels: m.fuels,
        variants: m.variants,
        engine: m.engine,
      },
    ]);
  }
  return [...map.entries()]
    .map(([brand, list]) => ({ brand, models: list }))
    .sort((a, b) => a.brand.localeCompare(b.brand));
}

export const buildVehicle = (
  brand: string,
  m: MasterModel,
  year: number,
  fuel: FuelType,
  variant: string,
  plateNumber?: string,
): Vehicle => ({
  id: vehicleId(plateNumber || [brand, m.model, year, fuel, variant].join('-')),
  type: m.type,
  brand,
  model: m.model,
  variant,
  year,
  fuel,
  engine: m.engine,
  plateNumber: plateNumber || undefined,
});
