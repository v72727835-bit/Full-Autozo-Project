import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Geo, km } from '../src/geo';
import { MODELS } from '../src/master';

const geo = new Geo('data');

test('a GPS point gives a pincode of the right district', () => {
  const cities: [number, number, string][] = [[25.31, 83.01, 'Varanasi'], [28.63, 77.22, 'Delhi'], [19.07, 72.88, 'Mumbai'], [26.85, 80.95, 'Lucknow'], [12.97, 77.59, 'Bengaluru'], [22.57, 88.36, 'Kolkata'], [13.08, 80.27, 'Chennai'], [17.39, 78.49, 'Hyderabad'], [23.02, 72.57, 'Ahmedabad'], [26.91, 75.79, 'Jaipur'], [25.59, 85.14, 'Patna'], [18.52, 73.86, 'Pune']];
  const wrong = cities.map(([lat, lng, c]) => [c, geo.nearest({ lat, lng })?.city ?? 'none']).filter(([c, got]) => !got.toLowerCase().includes(c.toLowerCase()));
  assert.deepEqual(wrong, []);
});

test('a pincode with a wrong point falls back to its own area', () => {
  const p = geo.byPincode('221718')!; assert.equal(p.city, 'Ballia'); assert.equal(p.approx, true);
  assert.ok(km(p, { lat: 25.31, lng: 83.01 }) > 40);
});

test('the vehicle list has no doubles and sane years', () => {
  assert.ok(MODELS.length > 300);
  assert.equal(new Set(MODELS.map((m) => m.id)).size, MODELS.length);
  assert.deepEqual(MODELS.map((m) => `${m.brand} ${m.model} ${m.type}`).filter((x, i, l) => l.indexOf(x) !== i), []);
  assert.ok(MODELS.every((m) => m.fuels.length && m.yearFrom >= 1980 && (m.yearTo === 0 || m.yearTo >= m.yearFrom)));
});
