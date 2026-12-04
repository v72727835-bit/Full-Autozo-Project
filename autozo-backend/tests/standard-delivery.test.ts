import './env';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quoteDelivery, standardDelivery } from '../src/services/pricing.service';
import { usableRules } from '../src/services/settings.service';

const bands = { handlingFee: 2, beyondDays: 3, beyondMinOrder: 199, bands: [{ upToKm: 9, minOrder: 199, freeAbove: 199, fee: 39, nextDay: false, redOrder: false }] };

test('standard delivery is on by default: flat Rs 99, no minimum, no day slots', () => {
  for (const settings of [null, { pricing: bands, twoHourCharge: { enabled: true, amount: 30 } }] as const) {
    for (const slot of ['instant', 'twoHour', 'nextDay'] as const) {
      const q = quoteDelivery(settings as never, { subtotal: 50, distanceKm: 12, slot });
      assert.equal(q.deliveryFee, 99);
      assert.equal(q.twoHourFee, 0);
      assert.equal(q.days, 0);
      assert.equal(q.meetsMinOrder, true);
      assert.equal(q.longDistance, false);
      assert.equal(q.total, 50 + 99 + 2);
    }
  }
  assert.equal(quoteDelivery(null, { subtotal: 500, distanceKm: 25, slot: 'instant' }).longDistance, true);
});

test('admin values win, and turning it off brings back the distance bands', () => {
  const custom = { pricing: { ...bands, standard: { enabled: true, fee: 49, maxKm: 10, minOrder: 100 } } };
  assert.deepEqual(standardDelivery(custom as never), { enabled: true, fee: 49, maxKm: 10, minOrder: 100 });
  const q = quoteDelivery(custom as never, { subtotal: 80, distanceKm: 5, slot: 'instant' });
  assert.equal(q.deliveryFee, 49);
  assert.equal(q.meetsMinOrder, false);

  const off = { pricing: { ...bands, standard: { enabled: false } } };
  const old = quoteDelivery(off as never, { subtotal: 100, distanceKm: 5, slot: 'instant' });
  assert.equal(old.deliveryFee, 39);
  assert.equal(old.minOrder, 199);
});

test('online-only products fall back to COD while online payment is off', () => {
  const onlineOnly = { codAvailable: false, onlineAvailable: true };
  assert.deepEqual(usableRules(onlineOnly, true), onlineOnly);
  assert.deepEqual(usableRules(onlineOnly, false), { codAvailable: true, onlineAvailable: false });
  const codOnly = { codAvailable: true, onlineAvailable: false };
  assert.deepEqual(usableRules(codOnly, false), codOnly);
});
