import {
  isValidPhone,
  isValidPincode,
  isValidPlate,
  isValidVin,
} from '../src/utils/validators';
import { formatINR, formatPlate } from '../src/utils/format';
import { lookupByPlate, lookupByVin } from '../src/services/vehicle.service';
import {
  bookQuote,
  createInquiry,
  getOrder,
  getQuotes,
  payOrder,
} from '../src/services/marketplace.service';
import { CATALOG } from '../src/mocks/catalog';

jest.setTimeout(20000);

describe('validators', () => {
  it('checks Indian mobile numbers, pincodes, plates and VINs', () => {
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('1234567890')).toBe(false);
    expect(isValidPincode('411001')).toBe(true);
    expect(isValidPincode('011001')).toBe(false);
    expect(isValidPlate('MH12AB1234')).toBe(true);
    expect(isValidPlate('MH 12 AB 1234')).toBe(true);
    expect(isValidPlate('22BH1234AA')).toBe(true);
    expect(isValidPlate('HELLO')).toBe(false);
    expect(isValidVin('MA3EWDE1S00123456')).toBe(true);
    expect(isValidVin('MA3EWDE1S0012345O')).toBe(false);
  });
});

describe('format', () => {
  it('formats plates and rupees', () => {
    expect(formatPlate('mh12ab1234')).toBe('MH 12 AB 1234');
    expect(formatINR(125000)).toContain('1,25,000');
  });
});

describe('vehicle lookup', () => {
  it('decodes a known plate and VIN', async () => {
    const byPlate = await lookupByPlate('MH12AB1234');
    expect(byPlate.model).toBe('Swift');
    const byVin = await lookupByVin('MAT627301PLK12345');
    expect(byVin.model).toBe('Nexon');
  });
  it('rejects bad input', async () => {
    await expect(lookupByPlate('XX')).rejects.toThrow();
  });
});

describe('inquiry → quotes → booking → payment', () => {
  it('runs the full customer flow', async () => {
    const vehicle = await lookupByPlate('MH12AB1234');
    const items = CATALOG.filter(i => i.categoryId === 'spare_parts').slice(
      0,
      2,
    );
    const inq = await createInquiry({
      categoryId: 'spare_parts',
      vehicle,
      items,
      fulfilment: 'delivery',
    });
    const { quotes } = await getQuotes(inq.id);
    expect(quotes.length).toBeGreaterThan(1);
    const order = await bookQuote({
      quote: quotes[0],
      address: 'Test address',
    });
    expect(order.status).toBe('PaymentPending');
    expect(order.total).toBe(order.subtotal + order.gst + order.deliveryFee);
    expect(order.items.reduce((s, i) => s + i.price, 0)).toBe(order.subtotal);
    await payOrder(order.id, 'upi');
    expect((await getOrder(order.id)).status).toBe('Paid');
  });
});
