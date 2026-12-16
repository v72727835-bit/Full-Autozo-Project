import { searchCatalog } from '../src/services/catalog.service';
import { lookupByPlate } from '../src/services/vehicle.service';
import {
  bookQuote,
  createComplaint,
  createInquiry,
  getQuotes,
  listComplaints,
  payOrder,
} from '../src/services/marketplace.service';
import { CATALOG } from '../src/mocks/catalog';
import { translate } from '../src/i18n';
import { hi } from '../src/i18n/hi';

jest.setTimeout(20000);

describe('text search', () => {
  it('finds by part number, brand and service name', async () => {
    expect((await searchCatalog('16510M68K00')).hits[0].item.name).toBe(
      'Engine oil filter',
    );
    expect((await searchCatalog('16510-m68k00')).hits[0].matchedBy).toBe(
      'partNumber',
    );
    const bosch = await searchCatalog('bosch');
    expect(bosch.hits.length).toBeGreaterThan(0);
    expect(
      bosch.hits.every(
        h =>
          h.matchedBy === 'brand' ||
          h.item.name.toLowerCase().includes('bosch'),
      ),
    ).toBe(true);
    expect(
      (await searchCatalog('ac service')).hits.some(
        h => h.item.categoryId === 'garage',
      ),
    ).toBe(true);
    expect(
      (await searchCatalog('insurance')).categories.map(c => c.id),
    ).toContain('insurance');
  });
});

describe('quotes and complaints', () => {
  it('quotes carry part type, part number and stock; complaints can be raised', async () => {
    const vehicle = await lookupByPlate('MH12AB1234');
    const items = CATALOG.filter(i => i.id === 'p_brake_pad_f');
    const inq = await createInquiry({
      categoryId: 'spare_parts',
      vehicle,
      items,
      fulfilment: 'delivery',
    });
    const { quotes } = await getQuotes(inq.id);
    expect(quotes.map(q => q.partSource)).toEqual(
      expect.arrayContaining(['OEM', 'OES', 'Aftermarket']),
    );
    expect(quotes.every(q => q.partNumber && q.stock)).toBe(true);
    expect(quotes.find(q => q.partSource === 'OEM')?.partNumber).toBe(
      '55810M68P00',
    );
    const order = await bookQuote({ quote: quotes[0], address: 'Test' });
    await payOrder(order.id, 'upi');
    const c = await createComplaint({
      orderId: order.id,
      reason: 'Wrong part',
      details: 'Pads do not match the old ones',
    });
    expect(c.status).toBe('Open');
    expect((await listComplaints())[0].id).toBe(c.id);
  });
});

describe('hindi', () => {
  it('translates with placeholders and falls back to English', () => {
    expect(translate('Search by {x}', 'hi', { x: 'VIN' })).toBe('VIN से खोजें');
    expect(translate('Not in dictionary', 'hi')).toBe('Not in dictionary');
    expect(translate('Search by {x}', 'en', { x: 'VIN' })).toBe(
      'Search by VIN',
    );
  });
  it('keeps every placeholder in each Hindi line', () => {
    for (const [en, h] of Object.entries(hi)) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      expect([en, ph(h)]).toEqual([en, ph(en)]);
    }
  });
});
