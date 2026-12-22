import type { Category, MasterModel } from './types';

/** Starting lists for a new database. After that the super admin edits them in the panel. */
export const CATEGORIES: Category[] = [
  { id: 'spare_parts', name: 'Spare Parts', kind: 'product', enabled: true, description: 'OEM, OES and aftermarket parts that fit the vehicle' },
  { id: 'garage', name: 'Garage & Mechanic', kind: 'service', enabled: true, description: 'Verified workshops and specialist mechanics' },
  { id: 'washing', name: 'Washing & Detailing', kind: 'service', enabled: true, description: 'Wash and detailing with photo / video proof' },
  { id: 'tyres', name: 'Tyres & Wheels', kind: 'product', enabled: true, description: 'Tyres, alignment and balancing' },
  { id: 'battery', name: 'Battery & Alternator', kind: 'product', enabled: true, description: 'Battery, jump start and alternator repair' },
  { id: 'towing', name: 'Towing & Roadside Help', kind: 'emergency', enabled: true, description: 'Towing and roadside assistance (RSA)' },
  { id: 'rto', name: 'RTO Services', kind: 'document', enabled: true, description: 'Transfer, renewal, duplicate RC, NOC' },
  { id: 'insurance', name: 'Insurance', kind: 'document', enabled: true, description: 'Renewal, compare and claim help' },
  { id: 'warranty', name: 'Extended Warranty', kind: 'document', enabled: true, description: 'Extended warranty plans' },
  { id: 'accessories', name: 'Accessories', kind: 'product', enabled: true, description: 'Car and bike accessories' },
  { id: 'finance', name: 'Vehicle Finance', kind: 'document', enabled: true, description: 'New and used vehicle loans, refinance' },
  { id: 'dealer', name: 'Car & Bike Dealers', kind: 'document', enabled: true, description: 'Buy, sell or exchange a new or used vehicle' },
];

export const MODELS: MasterModel[] = [
  { id: 'vm1', brand: 'Maruti Suzuki', model: 'Swift', type: 'Car', yearFrom: 2012, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.2L K-Series', partsMapped: 0 },
  { id: 'vm2', brand: 'Maruti Suzuki', model: 'Baleno', type: 'Car', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['Sigma', 'Delta', 'Zeta', 'Alpha'], engine: '1.2L DualJet', partsMapped: 0 },
  { id: 'vm3', brand: 'Maruti Suzuki', model: 'Brezza', type: 'Car', yearFrom: 2016, yearTo: 2025, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.5L K15C', partsMapped: 0 },
  { id: 'vm4', brand: 'Hyundai', model: 'Creta', type: 'Car', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['E', 'EX', 'S', 'SX', 'SX(O)'], engine: '1.5L MPi / CRDi', partsMapped: 0 },
  { id: 'vm5', brand: 'Hyundai', model: 'i20', type: 'Car', yearFrom: 2014, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['Magna', 'Sportz', 'Asta'], engine: '1.2L Kappa', partsMapped: 0 },
  { id: 'vm6', brand: 'Tata', model: 'Nexon', type: 'Car', yearFrom: 2017, yearTo: 2025, fuels: ['Petrol', 'Diesel', 'Electric'], variants: ['Smart', 'Pure', 'Creative', 'Fearless'], engine: '1.2L Revotron', partsMapped: 0 },
  { id: 'vm7', brand: 'Tata', model: 'Punch', type: 'Car', yearFrom: 2021, yearTo: 2025, fuels: ['Petrol', 'CNG', 'Electric'], variants: ['Pure', 'Adventure', 'Accomplished', 'Creative'], engine: '1.2L Revotron', partsMapped: 0 },
  { id: 'vm8', brand: 'Mahindra', model: 'Scorpio-N', type: 'Car', yearFrom: 2022, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['Z2', 'Z4', 'Z6', 'Z8', 'Z8L'], engine: '2.2L mHawk', partsMapped: 0 },
  { id: 'vm9', brand: 'Mahindra', model: 'Bolero', type: 'Car', yearFrom: 2010, yearTo: 2025, fuels: ['Diesel'], variants: ['B4', 'B6', 'B6(O)'], engine: '1.5L mHawk75', partsMapped: 0 },
  { id: 'vm10', brand: 'Toyota', model: 'Innova Crysta', type: 'Car', yearFrom: 2016, yearTo: 2025, fuels: ['Diesel', 'Petrol'], variants: ['GX', 'VX', 'ZX'], engine: '2.4L GD', partsMapped: 0 },
  { id: 'vm11', brand: 'Honda', model: 'City', type: 'Car', yearFrom: 2014, yearTo: 2025, fuels: ['Petrol', 'Hybrid'], variants: ['V', 'VX', 'ZX'], engine: '1.5L i-VTEC', partsMapped: 0 },
  { id: 'vm12', brand: 'Kia', model: 'Seltos', type: 'Car', yearFrom: 2019, yearTo: 2025, fuels: ['Petrol', 'Diesel'], variants: ['HTE', 'HTK', 'HTX', 'GTX+'], engine: '1.5L Smartstream', partsMapped: 0 },
  { id: 'vm13', brand: 'Hero', model: 'Splendor Plus', type: 'Bike', yearFrom: 2010, yearTo: 2025, fuels: ['Petrol'], variants: ['Kick', 'Self', 'i3S'], engine: '97.2cc', partsMapped: 0 },
  { id: 'vm14', brand: 'Honda', model: 'Activa 6G', type: 'Bike', yearFrom: 2020, yearTo: 2025, fuels: ['Petrol'], variants: ['STD', 'DLX', 'Smart'], engine: '109.5cc', partsMapped: 0 },
  { id: 'vm15', brand: 'Bajaj', model: 'Pulsar 150', type: 'Bike', yearFrom: 2012, yearTo: 2025, fuels: ['Petrol'], variants: ['Single Disc', 'Twin Disc'], engine: '149.5cc', partsMapped: 0 },
  { id: 'vm16', brand: 'Royal Enfield', model: 'Classic 350', type: 'Bike', yearFrom: 2015, yearTo: 2025, fuels: ['Petrol'], variants: ['Redditch', 'Halcyon', 'Signals', 'Chrome'], engine: '349cc J-series', partsMapped: 0 },
  { id: 'vm17', brand: 'Tata', model: 'Ace Gold', type: 'Commercial', yearFrom: 2014, yearTo: 2025, fuels: ['Diesel', 'Petrol', 'CNG'], variants: ['Diesel', 'Petrol', 'CNG'], engine: '0.7L', partsMapped: 0 },
];
