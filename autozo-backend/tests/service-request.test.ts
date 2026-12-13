import './env';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADMIN_PERMISSIONS, permissionForPath } from '../src/config/permissions';
import { AdminAlert } from '../src/models/AdminAlert';
import { ServiceRequest } from '../src/models/ServiceRequest';
import {
  adminServiceRequestContactBody,
  adminServiceRequestUpdateBody,
  serviceRequestBody,
  serviceRequestTrackQuery,
} from '../src/validators/schemas';

const valid = {
  fullName: 'Ravi Kumar',
  mobile: '+91 98765-43210',
  email: 'Ravi@Example.com',
  serviceName: 'AC repair',
  details: 'Split AC is not cooling, needs gas refill.',
  city: 'Robertsganj',
};

test('service request form accepts a minimal request and cleans the fields', () => {
  const r = serviceRequestBody.parse({ ...valid, category: 'other', pincode: '', budget: '', otherPhone: '' });
  assert.equal(r.mobile, '9876543210');
  assert.equal(r.email, 'ravi@example.com');
  assert.equal(r.category, undefined);
  assert.equal(r.pincode, undefined);
  assert.equal(r.budget, undefined);
  assert.equal(r.otherPhone, undefined);
  assert.equal(r.contactBy, 'call');
});

test('service request form keeps optional fields when given', () => {
  const r = serviceRequestBody.parse({
    ...valid,
    category: '507f1f77bcf86cd799439011',
    pincode: '231216',
    budget: '1500',
    preferredDate: '2026-12-20',
    contactBy: 'whatsapp',
  });
  assert.equal(r.category, '507f1f77bcf86cd799439011');
  assert.equal(r.budget, 1500);
  assert.ok(r.preferredDate instanceof Date);
  assert.equal(r.contactBy, 'whatsapp');
});

test('service request form rejects bad input', () => {
  assert.equal(serviceRequestBody.safeParse({ ...valid, mobile: '12345' }).success, false);
  assert.equal(serviceRequestBody.safeParse({ ...valid, email: 'nope' }).success, false);
  assert.equal(serviceRequestBody.safeParse({ ...valid, details: '' }).success, false);
  assert.equal(serviceRequestBody.safeParse({ ...valid, pincode: '12' }).success, false);
  assert.equal(serviceRequestBody.safeParse({ ...valid, category: 'xyz' }).success, false);
  const { city: _c, ...noCity } = valid;
  assert.equal(serviceRequestBody.safeParse(noCity).success, false);
});

test('tracking needs a number and a valid mobile', () => {
  assert.equal(serviceRequestTrackQuery.safeParse({ number: 'SR261213-ABC123', mobile: '9876543210' }).success, true);
  assert.equal(serviceRequestTrackQuery.safeParse({ number: 'SR261213-ABC123', mobile: '1' }).success, false);
});

test('admin update and contact bodies', () => {
  assert.equal(adminServiceRequestUpdateBody.safeParse({}).success, false);
  assert.equal(adminServiceRequestUpdateBody.safeParse({ status: 'completed', note: 'Done' }).success, true);
  assert.equal(adminServiceRequestUpdateBody.safeParse({ status: 'paid' }).success, false);
  assert.equal(adminServiceRequestUpdateBody.safeParse({ quotedPrice: null }).success, true);
  assert.equal(adminServiceRequestContactBody.safeParse({ via: 'whatsapp' }).success, true);
  assert.equal(adminServiceRequestContactBody.safeParse({ via: 'sms' }).success, false);
});

test('admin service-requests API is behind its own permission', () => {
  assert.equal(permissionForPath('/service-requests'), 'service_requests');
  assert.equal(permissionForPath('/service-requests/507f1f77bcf86cd799439011/contact'), 'service_requests');
  assert.ok(ADMIN_PERMISSIONS.some((p) => p.key === 'service_requests'));
  // Service bookings keep working as before.
  assert.notEqual(permissionForPath('/service-bookings'), 'service_requests');
});

test('model defaults and admin alert type', () => {
  const doc = new ServiceRequest({ requestNumber: 'SR1', ...valid, mobile: '9876543210' });
  assert.equal(doc.status, 'new');
  assert.equal(doc.contactBy, 'call');
  assert.equal(doc.validateSync(), undefined);
  const alert = new AdminAlert({ type: 'service_request', message: 'x' });
  assert.equal(alert.validateSync(), undefined);
});
