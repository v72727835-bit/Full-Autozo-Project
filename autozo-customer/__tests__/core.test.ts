import { isOurs } from '../src/services/phoneCheck';
import {
  isValidPhone,
  isValidPincode,
  isValidPlate,
  isValidVin,
} from '../src/utils/validators';
import { formatINR, formatPlate, priceText } from '../src/utils/format';
import { freeSlots, SLOT_DAYS } from '../src/utils/slots';
import { toPixels, zoomFor } from '../src/components/LiveMap';
import { translate } from '../src/i18n';
import { hi } from '../src/i18n/hi';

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
  it('shows no price when no shop gave one', () => {
    expect(priceText({ priceFrom: 0, priceTo: 0 })).toBe('');
    expect(priceText({ priceFrom: 500, priceTo: 500 })).toBe('₹500');
  });
});

describe('visit times', () => {
  it('leaves out times of today that already started', () => {
    const now = new Date(2026, 11, 22, 15, 10);
    expect(freeSlots(now, now)).toEqual(['4 to 6 PM', '6 to 8 PM']);
    expect(freeSlots(SLOT_DAYS(now)[1].date, now)).toHaveLength(5);
  });
});

describe('live map', () => {
  it('fits both points and keeps north up', () => {
    const rider = { lat: 25.31, lng: 83.01 };
    const home = { lat: 25.33, lng: 83.02 };
    const z = zoomFor(rider, home, 340, 220);
    const a = toPixels(rider, z);
    const b = toPixels(home, z);
    expect(a.y).toBeGreaterThan(b.y);
    expect(Math.abs(a.x - b.x)).toBeLessThan(340);
    expect(Math.abs(a.y - b.y)).toBeLessThan(220);
    expect(z).toBeGreaterThanOrEqual(12);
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

test('the OTP page is heard, other sites are not', () => {
  expect(isOurs('https://anshpath.com')).toBe(true);
  expect(isOurs('https://anshpath.com/api/otp/frame#phone=1')).toBe(true);
  expect(isOurs('https://anshpath.com.evil.test')).toBe(false);
  expect(isOurs('https://www.google.com')).toBe(false);
});
