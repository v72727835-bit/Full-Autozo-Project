import assert from 'node:assert/strict';
import test from 'node:test';
import './env';
import { buildBundle, dnsRecords, licenseState, newLicenseKey, slugify } from '../src/services/reseller.service';
import type { IResellerClient } from '../src/models/ResellerClient';

const client = {
  name: 'Fresh Mart', slug: 'fresh-mart', status: 'active', plan: 'standard', licenseKey: 'AZ-abc',
  domains: { web: 'shop.freshmart.in', admin: 'panel.freshmart.in', api: 'api.freshmart.in' },
  branding: { appName: 'Fresh Mart', brand: '#112233' }, owner: {},
} as IResellerClient;

test('slug and licence key', () => {
  assert.equal(slugify(' Fresh Mart!! '), 'fresh-mart');
  assert.match(newLicenseKey(), /^AZ-[0-9a-f]{36}$/);
});

test('licence state: only active and unexpired clients may run', () => {
  assert.equal(licenseState({ status: 'active', expiresAt: null }).ok, true);
  assert.deepEqual(licenseState({ status: 'suspended', expiresAt: null }), { ok: false, reason: 'suspended' });
  assert.equal(licenseState({ status: 'draft', expiresAt: null }).ok, false);
  assert.equal(licenseState({ status: 'active', expiresAt: new Date(Date.now() - 1000) }).reason, 'expired');
});

test('bundle has client domains, licence and DNS', () => {
  const files = Object.fromEntries(buildBundle(client, { masterApi: 'https://m.example.com/api/v1', serverIp: '1.2.3.4' }).map((f) => [f.name, f.content]));
  assert.match(files['backend.env'], /LICENSE_KEY=AZ-abc/);
  assert.match(files['backend.env'], /LICENSE_URL=https:\/\/m\.example\.com\/api\/v1\/reseller\/license/);
  assert.match(files['backend.env'], /CORS_ORIGINS=https:\/\/shop\.freshmart\.in,https:\/\/panel\.freshmart\.in/);
  assert.match(files['nginx.conf'], /server_name api\.freshmart\.in/);
  assert.match(files['install.sh'], /NEXT_PUBLIC_API_URL=https:\/\/api\.freshmart\.in\/api\/v1/);
  assert.equal(JSON.parse(files['branding.json']).appName, 'Fresh Mart');
  assert.equal(dnsRecords(client, '1.2.3.4').length, 3);
});
