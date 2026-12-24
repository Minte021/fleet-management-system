// API tests for the business rules (Deliverable 1 §3.1 risk: "prepare specific test cases to verify
// that overlapping assignments are prevented"). Needs PostgreSQL running and `npm run seed` done.
// Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { today, addDays } from '../src/utils/dates.js';

let server;
let base;
const tokens = {};
const created = { schedules: [] };
const DATE = addDays(today(), 200); // far enough out not to touch demo data

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

before(async () => {
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  for (const u of ['admin', 'manager', 'dispatcher', 'mechanic', 'driver1', 'driver3']) {
    const r = await call('POST', '/auth/login', { body: { username: u, password: 'Password123!' } });
    assert.equal(r.status, 200, `login ${u}`);
    tokens[u] = r.data.token;
  }
});

after(async () => {
  for (const id of created.schedules) await call('DELETE', `/schedules/${id}`, { token: tokens.dispatcher });
  server.close();
  await pool.end();
});

async function makeSchedule(start, end, extra = {}) {
  const routes = await call('GET', '/routes', { token: tokens.dispatcher });
  const r = await call('POST', '/schedules', {
    token: tokens.dispatcher,
    body: { route_id: routes.data[0].route_id, schedule_date: DATE, start_time: start, end_time: end, ...extra },
  });
  if (r.status === 201) created.schedules.push(r.data.schedule_id);
  return r;
}

async function vehicleByStatus(status) {
  const v = await call('GET', '/vehicles', { token: tokens.dispatcher });
  return v.data.find((x) => x.status === status);
}

async function driverNamed(username) {
  const d = await call('GET', '/drivers', { token: tokens.dispatcher });
  return d.data.find((x) => x.username === username);
}

test('NFR-01: protected endpoints require login', async () => {
  assert.equal((await call('GET', '/vehicles')).status, 401);
});

test('FR-01: wrong password is rejected', async () => {
  const r = await call('POST', '/auth/login', { body: { username: 'admin', password: 'nope' } });
  assert.equal(r.status, 401);
});

test('NFR-03: passwords are stored hashed', async () => {
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE username = 'admin'");
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test('NFR-02: roles cannot use functions outside their permissions', async () => {
  assert.equal((await call('GET', '/users', { token: tokens.driver1 })).status, 403);
  assert.equal((await call('GET', '/reports/fuel', { token: tokens.dispatcher })).status, 403);
  assert.equal((await call('POST', '/vehicles', { token: tokens.manager, body: {} })).status, 403);
  assert.equal((await call('GET', '/shifts/mine', { token: tokens.manager })).status, 403);
});

test('NFR-13: invalid input is rejected with a clear message', async () => {
  const r = await call('POST', '/vehicles', { token: tokens.admin, body: { plate_number: '', vehicle_type: 'Plane', capacity: 0 } });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /Plate number is required/);
  assert.match(r.data.error, /Vehicle type must be one of/);
});

test('schedule end time must be after start time', async () => {
  const r = await makeSchedule('10:00', '09:00');
  assert.equal(r.status, 400);
});

test('FR-09: overlapping vehicle assignment is refused, adjacent is allowed', async () => {
  const v = await vehicleByStatus('Available');
  const a = await makeSchedule('08:00', '10:00');
  const b = await makeSchedule('09:30', '11:00');
  const c = await makeSchedule('10:00', '12:00');
  assert.equal((await call('PUT', `/schedules/${a.data.schedule_id}/vehicle`, { token: tokens.dispatcher, body: { vehicle_id: v.vehicle_id } })).status, 200);
  const clash = await call('PUT', `/schedules/${b.data.schedule_id}/vehicle`, { token: tokens.dispatcher, body: { vehicle_id: v.vehicle_id } });
  assert.equal(clash.status, 409);
  assert.equal(clash.data.details.rule, 'FR-09');
  const ok = await call('PUT', `/schedules/${c.data.schedule_id}/vehicle`, { token: tokens.dispatcher, body: { vehicle_id: v.vehicle_id } });
  assert.equal(ok.status, 200, 'back-to-back trips do not overlap');
});

test('FR-09: moving a schedule onto an overlapping time is refused', async () => {
  const v = (await call('GET', '/vehicles', { token: tokens.dispatcher })).data.filter((x) => x.status === 'Available')[1];
  const a = await makeSchedule('13:00', '14:00', { vehicle_id: v.vehicle_id });
  const b = await makeSchedule('15:00', '16:00', { vehicle_id: v.vehicle_id });
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  const moved = await call('PUT', `/schedules/${b.data.schedule_id}`, {
    token: tokens.dispatcher,
    body: { route_id: b.data.route_id, schedule_date: DATE, start_time: '13:30', end_time: '15:00' },
  });
  assert.equal(moved.status, 409);
});

test('FR-10: vehicles Under Maintenance cannot be assigned', async () => {
  const v = await vehicleByStatus('Under Maintenance');
  const s = await makeSchedule('18:00', '19:00');
  const r = await call('PUT', `/schedules/${s.data.schedule_id}/vehicle`, { token: tokens.dispatcher, body: { vehicle_id: v.vehicle_id } });
  assert.equal(r.status, 409);
  assert.equal(r.data.details.rule, 'FR-10');
});

test('FR-14: overlapping driver shifts are refused', async () => {
  const drv = await driverNamed('driver1');
  const a = await makeSchedule('05:00', '07:00');
  const b = await makeSchedule('06:30', '08:00');
  assert.equal((await call('POST', '/shifts', { token: tokens.dispatcher, body: { schedule_id: a.data.schedule_id, driver_id: drv.driver_id } })).status, 201);
  const clash = await call('POST', '/shifts', { token: tokens.dispatcher, body: { schedule_id: b.data.schedule_id, driver_id: drv.driver_id } });
  assert.equal(clash.status, 409);
  assert.equal(clash.data.details.rule, 'FR-14');
});

test('FR-16: driver with expired licence cannot be assigned', async () => {
  const drv = await driverNamed('driver3');
  assert.equal(drv.licence_expired, true);
  const s = await makeSchedule('20:00', '21:00');
  const r = await call('POST', '/shifts', { token: tokens.dispatcher, body: { schedule_id: s.data.schedule_id, driver_id: drv.driver_id } });
  assert.equal(r.status, 409);
  assert.equal(r.data.details.rule, 'FR-16');
});

test('FR-11: availability shows booked vehicles as unavailable', async () => {
  const r = await call('GET', `/schedules/availability?date=${DATE}&start=08:30&end=09:00`, { token: tokens.manager });
  assert.equal(r.status, 200);
  assert.ok(r.data.some((v) => !v.available));
});

test('FR-15: driver sees only their own shifts', async () => {
  const r = await call('GET', '/shifts/mine', { token: tokens.driver1 });
  assert.equal(r.status, 200);
  assert.ok(r.data.shifts.every((s) => s.driver_id === r.data.driver.driver_id));
});

test('FR-21: driver records fuel; future dates refused', async () => {
  const v = await vehicleByStatus('Available');
  const bad = await call('POST', '/fuel', { token: tokens.driver1, body: { vehicle_id: v.vehicle_id, fuel_date: DATE, litres: 10, total_cost: 900 } });
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/fuel', { token: tokens.driver1, body: { vehicle_id: v.vehicle_id, fuel_date: today(), litres: 10, total_cost: 920 } });
  assert.equal(ok.status, 201);
  await pool.query('DELETE FROM fuel_records WHERE fuel_id = $1', [ok.data.fuel_id]);
});

test('FR-20: overdue services are flagged', async () => {
  const r = await call('GET', '/services', { token: tokens.mechanic });
  assert.ok(r.data.some((s) => s.overdue));
});

test('FR-24 / FR-26: dashboard and CSV/PDF export work', async () => {
  const dash = await call('GET', '/dashboard', { token: tokens.manager });
  assert.equal(dash.status, 200);
  assert.ok(dash.data.total_vehicles > 0);
  const csv = await fetch(`${base}/reports/fuel?format=csv`, { headers: { Authorization: `Bearer ${tokens.manager}` } });
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  const pdf = await fetch(`${base}/reports/maintenance?format=pdf`, { headers: { Authorization: `Bearer ${tokens.manager}` } });
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString(), '%PDF');
});
