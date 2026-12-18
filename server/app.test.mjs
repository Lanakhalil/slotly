import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.mjs';
import { workspaceDate, shiftDate } from './db.mjs';

test('authenticated booking lifecycle, conflicts and resource permissions', async (t) => {
  const fixture = createApp({ demo: true });
  const server = fixture.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    fixture.close();
    server.close();
    await once(server, 'close');
  });
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const request = (path, { method = 'GET', body, cookie } = {}) =>
    fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const login = async (role, password) => {
    const response = await request('/login', {
      method: 'POST',
      body: { email: role + '@slotly.test', password },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).role, role);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    return cookie.split(';')[0];
  };
  assert.equal((await request('/resources')).status, 401);
  assert.equal(
    (
      await request('/login', {
        method: 'POST',
        body: { email: 'admin@slotly.test', password: 'wrong' },
      })
    ).status,
    401,
  );
  const admin = await login('admin', 'SlotlyDemoAdmin!');
  const member = await login('member', 'SlotlyDemoMember!');
  assert.equal((await request('/resources', { cookie: admin })).status, 200);
  assert.equal((await request('/users', { cookie: member })).status, 403);
  const newUser = {
    name: 'Test Member',
    email: 'test@example.test',
    password: 'a-test-password-123',
    role: 'member',
  };
  assert.equal(
    (await request('/users', { method: 'POST', body: newUser, cookie: member })).status,
    403,
  );
  assert.equal(
    (await request('/users', { method: 'POST', body: newUser, cookie: admin })).status,
    201,
  );
  assert.equal(
    (await request('/users', { method: 'POST', body: newUser, cookie: admin })).status,
    409,
  );
  const users = await (await request('/users', { cookie: admin })).json();
  assert.equal(users.length, 3);
  assert.equal(
    users.some((user) => 'password_hash' in user),
    false,
  );
  const body = {
    name: 'Focus room',
    description: 'Quiet meeting space',
    capacity: 4,
    active: true,
  };
  assert.equal((await request('/resources', { method: 'POST', body, cookie: member })).status, 403);
  const roomResponse = await request('/resources', { method: 'POST', body, cookie: admin });
  assert.equal(roomResponse.status, 201);
  const room = await roomResponse.json();
  const date = shiftDate(workspaceDate(), 2);
  const draft = {
    title: 'Focus time',
    resourceId: room.id,
    date,
    startMinute: 540,
    endMinute: 600,
    attendees: 2,
    status: 'confirmed',
  };
  const created = await request('/bookings', { method: 'POST', body: draft, cookie: member });
  assert.equal(created.status, 201);
  const booking = await created.json();
  assert.equal(booking.status, 'confirmed');
  const conflict = await request('/bookings', {
    method: 'POST',
    body: { ...draft, startMinute: 570, endMinute: 630 },
    cookie: admin,
  });
  assert.equal(conflict.status, 409);
  const adjacent = await request('/bookings', {
    method: 'POST',
    body: { ...draft, startMinute: 600, endMinute: 660 },
    cookie: admin,
  });
  assert.equal(adjacent.status, 201);
  assert.equal(
    (
      await request('/bookings', {
        method: 'POST',
        body: { ...draft, attendees: 5, startMinute: 720, endMinute: 780 },
        cookie: admin,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/bookings', {
        method: 'POST',
        body: { ...draft, date: '2026-02-30' },
        cookie: admin,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/bookings/' + booking.id, {
        method: 'PATCH',
        body: { ...draft, title: 'Updated focus' },
        cookie: member,
      })
    ).status,
    200,
  );
  const other = await adjacent.json();
  assert.equal(
    (await request('/bookings/' + other.id, { method: 'DELETE', cookie: member })).status,
    403,
  );
  assert.equal(
    (
      await request('/resources/' + room.id, {
        method: 'PATCH',
        body: { ...body, active: false },
        cookie: admin,
      })
    ).status,
    409,
  );
  assert.equal(
    (await request('/bookings/' + booking.id, { method: 'DELETE', cookie: member })).status,
    204,
  );
  assert.equal(
    (await request('/bookings', { method: 'POST', body: draft, cookie: admin })).status,
    201,
  );
  const list = await (
    await request('/bookings?from=' + date + '&to=' + date, { cookie: member })
  ).json();
  assert.equal(list.length, 3);
  assert.equal(list.filter((b) => b.status !== 'cancelled').length, 2);
  const simultaneous = await Promise.all([
    request('/bookings', {
      method: 'POST',
      body: { ...draft, startMinute: 720, endMinute: 780 },
      cookie: admin,
    }),
    request('/bookings', {
      method: 'POST',
      body: { ...draft, startMinute: 720, endMinute: 780 },
      cookie: member,
    }),
  ]);
  assert.deepEqual(simultaneous.map((response) => response.status).sort(), [201, 409]);
  assert.equal(
    (await request('/logout', { method: 'POST', body: {}, cookie: member })).status,
    204,
  );
  assert.equal((await request('/session', { cookie: member })).status, 401);
});

test('production initialization requires credentials; data persists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slotly-test-'));
  const dbPath = join(dir, 'data.sqlite');
  try {
    assert.throws(() => createApp({ dbPath }), /SLOTLY_ADMIN_EMAIL/);
    const first = createApp({
      dbPath,
      adminEmail: 'admin@example.test',
      adminPassword: 'a-long-local-password',
    });
    first.close();
    const second = createApp({ dbPath });
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
