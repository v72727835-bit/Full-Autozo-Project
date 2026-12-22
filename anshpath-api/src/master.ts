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

const DETAILED: MasterModel[] = [
  { id: 'vm1', brand: 'Maruti Suzuki', model: 'Swift', type: 'Car', yearFrom: 2012, yearTo: 0, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.2L K-Series', partsMapped: 0 },
  { id: 'vm2', brand: 'Maruti Suzuki', model: 'Baleno', type: 'Car', yearFrom: 2015, yearTo: 0, fuels: ['Petrol', 'CNG'], variants: ['Sigma', 'Delta', 'Zeta', 'Alpha'], engine: '1.2L DualJet', partsMapped: 0 },
  { id: 'vm3', brand: 'Maruti Suzuki', model: 'Brezza', type: 'Car', yearFrom: 2016, yearTo: 0, fuels: ['Petrol', 'CNG'], variants: ['LXi', 'VXi', 'ZXi', 'ZXi+'], engine: '1.5L K15C', partsMapped: 0 },
  { id: 'vm4', brand: 'Hyundai', model: 'Creta', type: 'Car', yearFrom: 2015, yearTo: 0, fuels: ['Petrol', 'Diesel'], variants: ['E', 'EX', 'S', 'SX', 'SX(O)'], engine: '1.5L MPi / CRDi', partsMapped: 0 },
  { id: 'vm5', brand: 'Hyundai', model: 'i20', type: 'Car', yearFrom: 2014, yearTo: 0, fuels: ['Petrol', 'Diesel'], variants: ['Magna', 'Sportz', 'Asta'], engine: '1.2L Kappa', partsMapped: 0 },
  { id: 'vm6', brand: 'Tata', model: 'Nexon', type: 'Car', yearFrom: 2017, yearTo: 0, fuels: ['Petrol', 'Diesel', 'Electric'], variants: ['Smart', 'Pure', 'Creative', 'Fearless'], engine: '1.2L Revotron', partsMapped: 0 },
  { id: 'vm7', brand: 'Tata', model: 'Punch', type: 'Car', yearFrom: 2021, yearTo: 0, fuels: ['Petrol', 'CNG', 'Electric'], variants: ['Pure', 'Adventure', 'Accomplished', 'Creative'], engine: '1.2L Revotron', partsMapped: 0 },
  { id: 'vm8', brand: 'Mahindra', model: 'Scorpio-N', type: 'Car', yearFrom: 2022, yearTo: 0, fuels: ['Petrol', 'Diesel'], variants: ['Z2', 'Z4', 'Z6', 'Z8', 'Z8L'], engine: '2.2L mHawk', partsMapped: 0 },
  { id: 'vm9', brand: 'Mahindra', model: 'Bolero', type: 'Car', yearFrom: 2010, yearTo: 0, fuels: ['Diesel'], variants: ['B4', 'B6', 'B6(O)'], engine: '1.5L mHawk75', partsMapped: 0 },
  { id: 'vm10', brand: 'Toyota', model: 'Innova Crysta', type: 'Car', yearFrom: 2016, yearTo: 0, fuels: ['Diesel', 'Petrol'], variants: ['GX', 'VX', 'ZX'], engine: '2.4L GD', partsMapped: 0 },
  { id: 'vm11', brand: 'Honda', model: 'City', type: 'Car', yearFrom: 2014, yearTo: 0, fuels: ['Petrol', 'Hybrid'], variants: ['V', 'VX', 'ZX'], engine: '1.5L i-VTEC', partsMapped: 0 },
  { id: 'vm12', brand: 'Kia', model: 'Seltos', type: 'Car', yearFrom: 2019, yearTo: 0, fuels: ['Petrol', 'Diesel'], variants: ['HTE', 'HTK', 'HTX', 'GTX+'], engine: '1.5L Smartstream', partsMapped: 0 },
  { id: 'vm13', brand: 'Hero', model: 'Splendor Plus', type: 'Bike', yearFrom: 2010, yearTo: 0, fuels: ['Petrol'], variants: ['Kick', 'Self', 'i3S'], engine: '97.2cc', partsMapped: 0 },
  { id: 'vm14', brand: 'Honda', model: 'Activa 6G', type: 'Bike', yearFrom: 2020, yearTo: 0, fuels: ['Petrol'], variants: ['STD', 'DLX', 'Smart'], engine: '109.5cc', partsMapped: 0 },
  { id: 'vm15', brand: 'Bajaj', model: 'Pulsar 150', type: 'Bike', yearFrom: 2012, yearTo: 0, fuels: ['Petrol'], variants: ['Single Disc', 'Twin Disc'], engine: '149.5cc', partsMapped: 0 },
  { id: 'vm16', brand: 'Royal Enfield', model: 'Classic 350', type: 'Bike', yearFrom: 2015, yearTo: 0, fuels: ['Petrol'], variants: ['Redditch', 'Halcyon', 'Signals', 'Chrome'], engine: '349cc J-series', partsMapped: 0 },
  { id: 'vm17', brand: 'Tata', model: 'Ace Gold', type: 'Commercial', yearFrom: 2014, yearTo: 0, fuels: ['Diesel', 'Petrol', 'CNG'], variants: ['Diesel', 'Petrol', 'CNG'], engine: '0.7L', partsMapped: 0 },
];

/**
 * The other vehicles seen on Indian roads: model, first year, last year (0 = still sold), fuels.
 * P petrol, D diesel, C CNG, E electric, H hybrid. Years are a starting point; the super admin corrects the list.
 */
const MORE: Record<'Car' | 'Bike' | 'Commercial', Record<string, string>> = {
  Car: {
    'Maruti Suzuki': 'Alto 800 2012 2023 PC;Alto K10 2010 0 PC;Celerio 2014 0 PC;Ciaz 2014 0 PDH;Dzire 2008 0 PDC;Eeco 2010 0 PC;Ertiga 2012 0 PDC;Fronx 2023 0 PC;Grand Vitara 2022 0 PHC;Ignis 2017 0 PD;Invicto 2023 0 H;Jimny 2023 0 P;Omni 2000 2019 PC;Ritz 2009 2017 PD;S-Cross 2015 2022 PD;S-Presso 2019 0 PC;SX4 2007 2014 PDC;Wagon R 2000 0 PC;XL6 2019 0 PC;Zen Estilo 2006 2013 PC;800 2000 2014 P;A-Star 2008 2014 P',
    Hyundai: 'Alcazar 2021 0 PD;Aura 2020 0 PDC;Elantra 2004 2022 PD;Eon 2011 2019 P;Exter 2023 0 PC;Getz 2004 2010 PD;Grand i10 2013 2021 PDC;Grand i10 Nios 2019 0 PDC;i10 2007 2017 P;Santro 2000 2022 PC;Tucson 2016 0 PD;Venue 2019 0 PD;Verna 2006 0 PD;Xcent 2014 2020 PDC;Accent 2000 2013 PDC;Ioniq 5 2023 0 E',
    Tata: 'Altroz 2020 0 PDC;Bolt 2014 2019 PD;Curvv 2024 0 PDE;Harrier 2019 0 DEP;Hexa 2017 2020 D;Indica 2000 2018 PDC;Indigo 2002 2016 PDC;Manza 2009 2016 PD;Nano 2009 2018 PC;Safari 2000 0 DP;Sumo 2000 2019 D;Tiago 2016 0 PDCE;Tigor 2017 0 PDCE;Zest 2014 2019 PD',
    Mahindra: 'Alturas G4 2018 2022 D;BE 6 2025 0 E;Bolero Neo 2021 0 D;KUV100 2016 2023 PD;Marazzo 2018 2024 D;Scorpio 2002 0 D;Thar 2010 0 PD;Thar Roxx 2024 0 PD;TUV300 2015 2021 D;Verito 2011 2020 PDE;XUV 3XO 2024 0 PD;XUV300 2019 2024 PD;XUV400 2023 0 E;XUV500 2011 2022 PD;XUV700 2021 0 PD;Xylo 2009 2019 D;XEV 9e 2025 0 E',
    Toyota: 'Camry 2002 0 PH;Corolla Altis 2003 2020 PD;Etios 2010 2020 PD;Etios Liva 2011 2020 PD;Fortuner 2009 0 PD;Glanza 2019 0 PC;Hilux 2022 0 D;Innova 2005 2016 PD;Innova Hycross 2022 0 PH;Qualis 2000 2005 D;Rumion 2023 0 PC;Taisor 2024 0 PC;Urban Cruiser 2020 2022 P;Urban Cruiser Hyryder 2022 0 PHC;Yaris 2018 2021 P',
    Honda: 'Amaze 2013 0 PD;BR-V 2016 2020 PD;Brio 2011 2019 P;Civic 2006 2021 PD;CR-V 2003 2020 PD;Elevate 2023 0 P;Jazz 2009 2023 PD;Mobilio 2014 2017 PD;WR-V 2017 2023 PD',
    Kia: 'Carens 2022 0 PD;Carnival 2020 0 D;EV6 2022 0 E;Sonet 2020 0 PD;Syros 2025 0 PD',
    MG: 'Astor 2021 0 P;Comet EV 2023 0 E;Gloster 2020 0 D;Hector 2019 0 PD;Hector Plus 2020 0 PD;Windsor EV 2024 0 E;ZS EV 2020 0 E',
    Renault: 'Duster 2012 2022 PD;Kiger 2021 0 P;Kwid 2015 0 P;Lodgy 2015 2020 D;Captur 2017 2020 PD;Triber 2019 0 P',
    Nissan: 'Kicks 2019 2023 PD;Magnite 2020 0 P;Micra 2010 2020 PD;Sunny 2011 2020 PD;Terrano 2013 2020 PD',
    Volkswagen: 'Ameo 2016 2020 PD;Jetta 2008 2017 PD;Passat 2007 2020 PD;Polo 2009 2022 PD;Taigun 2021 0 P;Tiguan 2017 0 PD;Vento 2010 2022 PD;Virtus 2022 0 P',
    Skoda: 'Fabia 2008 2013 PD;Kodiaq 2017 0 PD;Kushaq 2021 0 P;Kylaq 2025 0 P;Laura 2005 2013 PD;Octavia 2002 2023 PD;Rapid 2011 2021 PD;Slavia 2022 0 P;Superb 2004 0 PD;Yeti 2010 2017 D',
    Ford: 'Aspire 2015 2021 PDC;EcoSport 2013 2021 PD;Endeavour 2003 2021 PD;Fiesta 2005 2015 PD;Figo 2010 2021 PDC;Freestyle 2018 2021 PD;Ikon 2000 2011 PD',
    Chevrolet: 'Aveo 2006 2012 PC;Beat 2010 2017 PD;Cruze 2009 2017 PD;Enjoy 2013 2017 PD;Optra 2003 2013 PD;Sail 2012 2017 PD;Spark 2007 2017 P;Tavera 2004 2017 D',
    Jeep: 'Compass 2017 0 PD;Meridian 2022 0 D;Wrangler 2016 0 PD',
    Citroen: 'Basalt 2024 0 P;C3 2022 0 PE;C3 Aircross 2023 0 P;C5 Aircross 2021 0 D',
    Fiat: 'Linea 2009 2018 PD;Palio 2001 2010 PD;Punto 2009 2018 PD',
    Datsun: 'Go 2014 2022 P;Go Plus 2015 2022 P;Redi-Go 2016 2022 P',
    Isuzu: 'D-Max V-Cross 2016 0 D;MU-X 2017 0 D',
    Force: 'Gurkha 2013 0 D;Trax 2000 0 D',
    BYD: 'Atto 3 2022 0 E;Seal 2024 0 E;e6 2021 2024 E',
    BMW: '3 Series 2007 0 PD;5 Series 2007 0 PD;X1 2010 0 PD;X3 2008 0 PD;X5 2007 0 PD',
    'Mercedes-Benz': 'A-Class 2013 0 PD;C-Class 2001 0 PD;E-Class 2000 0 PD;GLA 2014 0 PD;GLC 2016 0 PD;GLE 2015 0 PD',
    Audi: 'A3 2014 2020 PD;A4 2008 0 PD;A6 2005 0 PD;Q3 2012 0 PD;Q5 2009 0 PD;Q7 2006 0 PD',
  },
  Bike: {
    Hero: 'CD Deluxe 2010 2016 P;Destini 125 2018 0 P;Glamour 2010 0 P;HF Deluxe 2010 0 P;Karizma 2010 0 P;Maestro Edge 2015 2024 P;Passion Pro 2010 2023 P;Passion Plus 2010 0 P;Pleasure Plus 2010 0 P;Splendor iSmart 2014 2021 P;Super Splendor 2010 0 P;Xoom 2023 0 P;Xpulse 200 2019 0 P;Xtreme 125R 2024 0 P;Xtreme 160R 2020 0 P;Vida V1 2022 0 E',
    Honda: 'Activa 2005 2020 P;Activa 125 2014 0 P;Aviator 2009 2020 P;CB Shine 2006 0 P;CB Hornet 160R 2015 2020 P;CB350 2020 0 P;Dio 2005 0 P;Dream Yuga 2012 2020 P;Hornet 2.0 2020 0 P;Livo 2015 0 P;Shine 100 2023 0 P;SP 125 2019 0 P;SP160 2023 0 P;Unicorn 2005 0 P',
    Bajaj: 'Avenger 2005 0 P;Chetak 2020 0 E;CT 100 2005 2022 P;CT 110 2019 0 P;Discover 2005 2020 P;Dominar 250 2020 0 P;Dominar 400 2017 0 P;Freedom 125 2024 0 CP;Platina 2006 0 P;Pulsar 125 2019 0 P;Pulsar 180 2005 2022 P;Pulsar 220F 2007 0 P;Pulsar N160 2022 0 P;Pulsar N250 2021 0 P;Pulsar NS160 2017 0 P;Pulsar NS200 2012 0 P;Pulsar RS200 2015 0 P',
    TVS: 'Apache RR 310 2017 0 P;Apache RTR 160 2006 0 P;Apache RTR 180 2009 0 P;Apache RTR 200 4V 2016 0 P;iQube 2020 0 E;Jupiter 2013 0 P;Jupiter 125 2021 0 P;NTORQ 125 2018 0 P;Radeon 2018 0 P;Raider 125 2021 0 P;Ronin 2022 0 P;Scooty Pep Plus 2005 2024 P;Scooty Zest 2014 0 P;Sport 2007 0 P;Star City Plus 2006 0 P;Wego 2010 2020 P;XL100 2015 0 P',
    Yamaha: 'Aerox 155 2021 0 P;Fascino 125 2015 0 P;FZ-S 2008 0 P;FZ 25 2017 2023 P;MT-15 2019 0 P;R15 2008 0 P;R3 2015 0 P;RayZR 125 2013 0 P;RX 100 1985 1996 P;Saluto 2015 2020 P;SZ-RR 2010 2018 P',
    'Royal Enfield': 'Bullet 350 2000 0 P;Classic 500 2009 2020 P;Continental GT 650 2018 0 P;Himalayan 2016 0 P;Hunter 350 2022 0 P;Interceptor 650 2018 0 P;Meteor 350 2020 0 P;Super Meteor 650 2023 0 P;Thunderbird 2002 2020 P',
    Suzuki: 'Access 125 2007 0 P;Avenis 2021 0 P;Burgman Street 2018 0 P;Gixxer 2014 0 P;Gixxer SF 2015 0 P;Gixxer 250 2019 0 P;Hayate 2012 2020 P;V-Strom SX 2022 0 P',
    KTM: '125 Duke 2018 0 P;200 Duke 2012 0 P;250 Duke 2017 0 P;390 Duke 2013 0 P;390 Adventure 2020 0 P;RC 200 2014 0 P;RC 390 2014 0 P',
    Jawa: '42 2018 0 P;Jawa 350 2018 0 P;Perak 2019 0 P',
    Yezdi: 'Adventure 2022 0 P;Roadster 2022 0 P;Scrambler 2022 0 P',
    Mahindra: 'Centuro 2013 2018 P;Gusto 2014 2019 P;Mojo 2015 2022 P',
    Ola: 'S1 Air 2023 0 E;S1 Pro 2021 0 E;S1 X 2023 0 E',
    Ather: '450S 2023 0 E;450X 2020 0 E;Rizta 2024 0 E',
    Triumph: 'Scrambler 400 X 2023 0 P;Speed 400 2023 0 P',
    'Harley-Davidson': 'X440 2023 0 P;Street 750 2014 2020 P',
  },
  Commercial: {
    Tata: '407 2000 0 DC;Intra V30 2019 0 DC;LPT 1109 2000 0 D;LPT 1613 2000 0 D;LPT 2518 2000 0 D;Prima 2010 0 D;Signa 2016 0 D;Starbus 2005 0 DCE;Ultra T.7 2014 0 D;Winger 2007 0 D;Xenon 2008 2022 D;Yodha 2017 0 D',
    Mahindra: 'Alfa 2005 0 DC;Blazo X 2016 0 D;Bolero Maxi Truck 2010 0 DC;Bolero Pickup 2010 0 DC;Furio 2019 0 D;Jeeto 2015 0 DCP;Supro 2015 0 DCP;Treo 2018 0 E',
    'Ashok Leyland': '1616 2010 0 D;Bada Dost 2020 0 D;Dost 2011 0 DC;Ecomet 2005 0 D;Partner 2014 0 D;U-Truck 2010 0 D;Viking Bus 2000 0 DC',
    Eicher: 'Pro 1049 2014 0 D;Pro 2049 2019 0 DC;Pro 2095 2019 0 DC;Pro 3015 2014 0 D;Pro 6028 2015 0 D;Skyline 2010 0 DC',
    BharatBenz: '1217 2012 0 D;1617 2014 0 D;2823 2014 0 D',
    'Maruti Suzuki': 'Super Carry 2016 0 PDC;Eeco Cargo 2015 0 PC',
    Bajaj: 'Maxima 2010 0 DCPE;RE Auto 2000 0 PDCE',
    Piaggio: 'Ape Auto 2000 0 DCPE;Ape Xtra 2008 0 DCE',
    Force: 'Tempo Traveller 2000 0 DC;Urbania 2022 0 D',
    TVS: 'King 2008 0 PCE',
    Isuzu: 'D-Max 2016 0 D',
    'SML Isuzu': 'Sartaj 2010 0 DC;Samrat 2010 0 DC',
  },
};
const FUEL = { P: 'Petrol', D: 'Diesel', C: 'CNG', E: 'Electric', H: 'Hybrid' } as const;

export const MODELS: MasterModel[] = [...DETAILED, ...Object.entries(MORE).flatMap(([type, brands]) => Object.entries(brands).flatMap(([brand, list]) => list.split(';').map((row) => {
  const [, model, from, to, fuels] = /^(.+) (\d{4}) (\d{4}|0) ([PDCEH]+)$/.exec(row)!;
  return { brand, model, type, yearFrom: Number(from), yearTo: Number(to), fuels: [...fuels].map((f) => FUEL[f as keyof typeof FUEL]), variants: [] as string[], engine: '', partsMapped: 0 };
}))).map((m, n) => ({ id: `vm${n + 101}`, ...m }))];
