import { FuelType, Vehicle, VehicleType } from '../types/models';

/**
 * Mock vehicle master database. In production this comes from the licensed
 * provider the client chooses (TecDoc / OEM catalogue / VIN decoder / VAHAN-based API).
 */
export interface MasterModel {
  model: string;
  type: VehicleType;
  years: number[];
  fuels: FuelType[];
  variants: string[];
  engine: string;
}

export interface MasterBrand {
  brand: string;
  country: string;
  models: MasterModel[];
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => to - i);

export const VEHICLE_MASTER: MasterBrand[] = [
  {
    brand: 'Maruti Suzuki',
    country: 'India',
    models: [
      {
        model: 'Swift',
        type: 'Car',
        years: range(2012, 2025),
        fuels: ['Petrol', 'CNG'],
        variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'],
        engine: '1.2L K-Series',
      },
      {
        model: 'Baleno',
        type: 'Car',
        years: range(2015, 2025),
        fuels: ['Petrol', 'CNG'],
        variants: ['Sigma', 'Delta', 'Zeta', 'Alpha'],
        engine: '1.2L DualJet',
      },
      {
        model: 'Brezza',
        type: 'Car',
        years: range(2016, 2025),
        fuels: ['Petrol', 'CNG'],
        variants: ['LXi', 'VXi', 'ZXi'],
        engine: '1.5L K15C',
      },
      {
        model: 'Ertiga',
        type: 'Car',
        years: range(2012, 2025),
        fuels: ['Petrol', 'CNG'],
        variants: ['LXi', 'VXi', 'ZXi'],
        engine: '1.5L K15C',
      },
      {
        model: 'WagonR',
        type: 'Car',
        years: range(2010, 2025),
        fuels: ['Petrol', 'CNG'],
        variants: ['LXi', 'VXi', 'ZXi'],
        engine: '1.0L K10',
      },
    ],
  },
  {
    brand: 'Tata',
    country: 'India',
    models: [
      {
        model: 'Nexon',
        type: 'Car',
        years: range(2017, 2025),
        fuels: ['Petrol', 'Diesel', 'Electric'],
        variants: ['Smart', 'Pure', 'Creative', 'Fearless'],
        engine: '1.2L Revotron',
      },
      {
        model: 'Punch',
        type: 'Car',
        years: range(2021, 2025),
        fuels: ['Petrol', 'CNG', 'Electric'],
        variants: ['Pure', 'Adventure', 'Accomplished'],
        engine: '1.2L Revotron',
      },
      {
        model: 'Harrier',
        type: 'Car',
        years: range(2019, 2025),
        fuels: ['Diesel'],
        variants: ['Smart', 'Pure', 'Adventure', 'Fearless'],
        engine: '2.0L Kryotec',
      },
      {
        model: 'Ace',
        type: 'Commercial',
        years: range(2012, 2025),
        fuels: ['Diesel', 'CNG', 'Electric'],
        variants: ['Gold', 'HT+'],
        engine: '0.7L',
      },
    ],
  },
  {
    brand: 'Hyundai',
    country: 'South Korea',
    models: [
      {
        model: 'Creta',
        type: 'Car',
        years: range(2015, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['E', 'EX', 'S', 'SX', 'SX(O)'],
        engine: '1.5L MPi',
      },
      {
        model: 'i20',
        type: 'Car',
        years: range(2014, 2025),
        fuels: ['Petrol'],
        variants: ['Era', 'Magna', 'Sportz', 'Asta'],
        engine: '1.2L Kappa',
      },
      {
        model: 'Venue',
        type: 'Car',
        years: range(2019, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['E', 'S', 'SX'],
        engine: '1.2L Kappa',
      },
    ],
  },
  {
    brand: 'Mahindra',
    country: 'India',
    models: [
      {
        model: 'Scorpio-N',
        type: 'Car',
        years: range(2022, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['Z2', 'Z4', 'Z6', 'Z8'],
        engine: '2.2L mHawk',
      },
      {
        model: 'XUV700',
        type: 'Car',
        years: range(2021, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['MX', 'AX3', 'AX5', 'AX7'],
        engine: '2.0L mStallion',
      },
      {
        model: 'Bolero',
        type: 'Car',
        years: range(2010, 2025),
        fuels: ['Diesel'],
        variants: ['B4', 'B6', 'B6(O)'],
        engine: '1.5L mHawk75',
      },
    ],
  },
  {
    brand: 'Toyota',
    country: 'Japan',
    models: [
      {
        model: 'Innova Crysta',
        type: 'Car',
        years: range(2016, 2025),
        fuels: ['Diesel'],
        variants: ['GX', 'VX', 'ZX'],
        engine: '2.4L GD',
      },
      {
        model: 'Fortuner',
        type: 'Car',
        years: range(2016, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['4x2', '4x4', 'Legender'],
        engine: '2.8L GD',
      },
    ],
  },
  {
    brand: 'Honda',
    country: 'Japan',
    models: [
      {
        model: 'City',
        type: 'Car',
        years: range(2014, 2025),
        fuels: ['Petrol', 'Hybrid'],
        variants: ['V', 'VX', 'ZX'],
        engine: '1.5L i-VTEC',
      },
      {
        model: 'Activa 6G',
        type: 'Bike',
        years: range(2020, 2025),
        fuels: ['Petrol'],
        variants: ['STD', 'DLX', 'H-Smart'],
        engine: '110cc',
      },
    ],
  },
  {
    brand: 'Mercedes-Benz',
    country: 'Germany',
    models: [
      {
        model: 'C-Class',
        type: 'Car',
        years: range(2015, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['C200', 'C220d', 'C300d'],
        engine: '2.0L',
      },
      {
        model: 'E-Class',
        type: 'Car',
        years: range(2015, 2025),
        fuels: ['Petrol', 'Diesel'],
        variants: ['E200', 'E220d', 'E350d'],
        engine: '2.0L',
      },
    ],
  },
  {
    brand: 'Hero',
    country: 'India',
    models: [
      {
        model: 'Splendor Plus',
        type: 'Bike',
        years: range(2012, 2025),
        fuels: ['Petrol'],
        variants: ['Drum', 'i3S', 'XTEC'],
        engine: '97.2cc',
      },
    ],
  },
];

/** Sample registrations the mock plate/VIN lookup knows about. Any other valid input returns a generated match. */
export const KNOWN_REGISTRATIONS: Vehicle[] = [
  {
    id: 'veh_mh12',
    type: 'Car',
    brand: 'Maruti Suzuki',
    model: 'Swift',
    variant: 'ZXi',
    year: 2021,
    fuel: 'Petrol',
    engine: '1.2L K-Series',
    transmission: 'Manual',
    plateNumber: 'MH12AB1234',
    vin: 'MA3EWDE1S00123456',
    color: 'Pearl White',
  },
  {
    id: 'veh_up64',
    type: 'Car',
    brand: 'Tata',
    model: 'Nexon',
    variant: 'Creative',
    year: 2023,
    fuel: 'Diesel',
    engine: '1.5L Revotorq',
    transmission: 'Automatic',
    plateNumber: 'UP64CD5678',
    vin: 'MAT627301PLK12345',
    color: 'Flame Red',
  },
];
