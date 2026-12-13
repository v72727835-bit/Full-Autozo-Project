import './env';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import app from '../src/app';
import { AdminAlert } from '../src/models/AdminAlert';
import { ServiceCategory } from '../src/models/ServiceCategory';
import { User } from '../src/models/User';
import { signAccessToken } from '../src/utils/jwt';

test('service request: customer asks, admin contacts and completes, customer tracks', { timeout: 900000 }, async () => {
  const db = await MongoMemoryServer.create({ binary: { version: '8.2.6' }, instance: { launchTimeout: 60000 } });
  await mongoose.connect(db.getUri());
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/v1`;
  try {
    const admin = await User.create({ name: 'Boss', phone: '9000000001', email: 'boss@example.com', password: 'test-password', role: 'admin' });
    const sub = await User.create({ name: 'Sub', phone: '9000000002', email: 'sub@example.com', password: 'test-password', role: 'admin', isSuperAdmin: false, adminPermissions: ['orders'] });
    const category = await ServiceCategory.create({ name: 'AC repair' });

    const call = async (method: string, path: string, body?: unknown, as?: { _id: unknown; role: string }) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (as) headers.Authorization = `Bearer ${signAccessToken(String(as._id), as.role as 'admin')}`;
      const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: (await response.json()) as any };
    };

    // 1. A visitor (no login) sends a request from the website.
    const sent = await call('POST', '/service-requests', {
      fullName: 'Ravi Kumar',
      mobile: '9876543210',
      email: 'ravi@example.com',
      category: String(category._id),
      serviceName: 'AC repair',
      details: 'Split AC not cooling',
      city: 'Robertsganj',
      contactBy: 'whatsapp',
    });
    assert.equal(sent.status, 201, JSON.stringify(sent.body));
    const number: string = sent.body.data.requestNumber;
    assert.match(number, /^SR\d{6}-[0-9A-F]{6}$/);

    // 2. It lands in admin with a dashboard alert.
    assert.equal(await AdminAlert.countDocuments({ type: 'service_request' }), 1);
    const list = await call('GET', '/admin/service-requests?status=new', undefined, admin);
    assert.equal(list.status, 200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.meta.counts.new, 1);
    const id = list.body.data[0]._id;
    assert.equal(list.body.data[0].category.name, 'AC repair');

    // A sub admin without the permission is kept out.
    assert.equal((await call('GET', '/admin/service-requests', undefined, sub)).status, 403);

    // 3. Admin WhatsApps the customer: status moves to contacted.
    const contacted = await call('POST', `/admin/service-requests/${id}/contact`, { via: 'whatsapp' }, admin);
    assert.equal(contacted.status, 200);
    assert.equal(contacted.body.data.status, 'contacted');
    assert.equal(contacted.body.data.contactLog.length, 1);

    // 4. Admin quotes, assigns and completes.
    const progress = await call('PATCH', `/admin/service-requests/${id}`, { status: 'in_progress', quotedPrice: 800, assignedTo: 'Sharma AC', customerNote: 'Technician comes tomorrow 11 AM', adminNote: 'internal only' }, admin);
    assert.equal(progress.status, 200);
    const done = await call('PATCH', `/admin/service-requests/${id}`, { status: 'completed', note: 'Gas filled, cooling OK' }, admin);
    assert.equal(done.body.data.status, 'completed');
    assert.deepEqual(done.body.data.history.map((h: { status: string }) => h.status), ['new', 'contacted', 'in_progress', 'completed']);

    // 5. Customer tracks it: sees status and the note for them, not the internal note.
    const wrong = await call('GET', `/service-requests/track?number=${number}&mobile=9876543211`);
    assert.equal(wrong.status, 404);
    const tracked = await call('GET', `/service-requests/track?number=${number.toLowerCase()}&mobile=9876543210`);
    assert.equal(tracked.status, 200);
    assert.equal(tracked.body.data.status, 'completed');
    assert.equal(tracked.body.data.quotedPrice, 800);
    assert.equal(tracked.body.data.customerNote, 'Technician comes tomorrow 11 AM');
    assert.equal(tracked.body.data.adminNote, undefined);
    assert.equal(tracked.body.data.history.at(-1).by, undefined);
  } finally {
    server.close();
    await mongoose.disconnect();
    await db.stop();
  }
});
