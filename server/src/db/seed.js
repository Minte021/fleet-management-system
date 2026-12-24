// Creates the schema and loads demo data. Usage:
//   npm run seed           create tables if missing, add demo data if the database is empty
//   npm run seed -- --reset   drop everything and start fresh
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import { today, addDays } from '../utils/dates.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const reset = process.argv.includes('--reset');
const DEMO_PASSWORD = 'Password123!';

const TABLES = [
  'fuel_records', 'routine_services', 'maintenance_records', 'driver_shifts', 'vehicle_assignments',
  'schedules', 'routes', 'vehicles', 'drivers', 'users', 'roles',
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (reset) {
      await client.query(`DROP TABLE IF EXISTS ${TABLES.join(', ')} CASCADE`);
      console.log('Dropped existing tables.');
    }
    await client.query(fs.readFileSync(path.join(here, 'schema.sql'), 'utf8'));

    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM roles');
    if (rows[0].n > 0) {
      await client.query('COMMIT');
      console.log('Schema is up to date; demo data already present (use --reset to reload).');
      return;
    }

    const q = (sql, params) => client.query(sql, params);
    const t = today();
    const d = (n) => addDays(t, n);

    // Roles
    const roleNames = ['Administrator', 'Transport Manager', 'Dispatcher', 'Maintenance Staff', 'Driver'];
    const roleId = {};
    for (const name of roleNames) {
      roleId[name] = (await q('INSERT INTO roles (role_name) VALUES ($1) RETURNING role_id', [name])).rows[0].role_id;
    }

    // Users
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const users = [
      ['System Administrator', 'admin', 'Administrator'],
      ['Meron Tadesse', 'manager', 'Transport Manager'],
      ['Dawit Bekele', 'dispatcher', 'Dispatcher'],
      ['Solomon Girma', 'mechanic', 'Maintenance Staff'],
      ['Abebe Kebede', 'driver1', 'Driver'],
      ['Tigist Alemu', 'driver2', 'Driver'],
      ['Yonas Haile', 'driver3', 'Driver'],
      ['Kalkidan Mulu', 'driver4', 'Driver'],
    ];
    const userId = {};
    for (const [full, uname, role] of users) {
      userId[uname] = (await q(
        'INSERT INTO users (full_name, username, password_hash, role_id) VALUES ($1, $2, $3, $4) RETURNING user_id',
        [full, uname, hash, roleId[role]],
      )).rows[0].user_id;
    }

    // Drivers (driver3's licence has expired → demonstrates FR-16; driver4 not yet registered as driver)
    const driverId = {};
    const drivers = [
      ['driver1', '+251 911 234 567', 'AA-DL-102938', d(400)],
      ['driver2', '+251 922 345 678', 'AA-DL-203847', d(25)],
      ['driver3', '+251 933 456 789', 'AD-DL-384756', d(-10)],
    ];
    for (const [uname, phone, lic, exp] of drivers) {
      driverId[uname] = (await q(
        'INSERT INTO drivers (user_id, phone, licence_number, licence_expiry_date) VALUES ($1, $2, $3, $4) RETURNING driver_id',
        [userId[uname], phone, lic, exp],
      )).rows[0].driver_id;
    }

    // Vehicles
    const vehicles = [
      ['3-A12345', 'Bus', 60, 'Available'],
      ['3-A23456', 'Bus', 60, 'In Service'],
      ['3-A34567', 'Bus', 45, 'Under Maintenance'],
      ['3-B45678', 'Bus', 30, 'Available'],
      ['2-T11223', 'Taxi', 12, 'Available'],
      ['2-T22334', 'Taxi', 12, 'Available'],
      ['2-T33445', 'Taxi', 4, 'Retired'],
    ];
    const vehicleId = {};
    for (const [plate, type, cap, status] of vehicles) {
      vehicleId[plate] = (await q(
        'INSERT INTO vehicles (plate_number, vehicle_type, capacity, status, is_active) VALUES ($1, $2, $3, $4, $5) RETURNING vehicle_id',
        [plate, type, cap, status, status !== 'Retired'],
      )).rows[0].vehicle_id;
    }

    // Routes
    const routes = [
      ['R1 Adama – Addis Ababa', 'Adama Bus Station', 'Addis Ababa (Lamberet)'],
      ['R2 Adama – Mojo', 'Adama Bus Station', 'Mojo Town'],
      ['R3 City Loop', 'Franko', 'ASTU Main Gate'],
      ['R4 Adama – Wonji', 'Adama Bus Station', 'Wonji Shoa'],
    ];
    const routeId = [];
    for (const [name, a, b] of routes) {
      routeId.push((await q('INSERT INTO routes (route_name, start_point, end_point) VALUES ($1, $2, $3) RETURNING route_id', [name, a, b])).rows[0].route_id);
    }

    // Schedules for yesterday, today and the next 3 days
    const scheduleTemplates = [
      [0, '06:00', '09:00', '3-A12345', ['driver1']],
      [0, '10:00', '13:00', '3-A12345', ['driver1']],
      [1, '07:00', '08:30', '3-A23456', ['driver2']],
      [2, '08:00', '10:00', '2-T11223', []],
      [3, '14:00', '17:00', '3-B45678', ['driver2']],
      [1, '15:00', '16:30', null, []],
    ];
    for (const day of [-1, 0, 1, 2, 3]) {
      for (const [ri, start, end, plate, drv] of scheduleTemplates) {
        if (day === 3 && ri !== 0) continue; // fewer schedules further out
        const sid = (await q(
          'INSERT INTO schedules (route_id, schedule_date, start_time, end_time) VALUES ($1, $2, $3, $4) RETURNING schedule_id',
          [routeId[ri], d(day), start, end],
        )).rows[0].schedule_id;
        if (plate) await q('INSERT INTO vehicle_assignments (schedule_id, vehicle_id) VALUES ($1, $2)', [sid, vehicleId[plate]]);
        for (const u of drv) await q('INSERT INTO driver_shifts (schedule_id, driver_id) VALUES ($1, $2)', [sid, driverId[u]]);
      }
    }

    // Maintenance history
    const maint = [
      ['3-A12345', -60, 'Oil change', 3500, 'Engine oil and filter replaced'],
      ['3-A12345', -20, 'Brake inspection', 1200, 'Front pads at 40%'],
      ['3-A23456', -45, 'Tyre replacement', 18000, 'Two rear tyres replaced'],
      ['3-A34567', -2, 'Engine repair', 42000, 'Overheating; radiator and water pump replaced. Waiting for parts.'],
      ['2-T11223', -30, 'Oil change', 1800, null],
      ['3-B45678', -15, 'Full service', 9500, '20,000 km service'],
    ];
    for (const [plate, day, type, cost, notes] of maint) {
      await q(
        'INSERT INTO maintenance_records (vehicle_id, maintenance_date, maintenance_type, cost, notes) VALUES ($1, $2, $3, $4, $5)',
        [vehicleId[plate], d(day), type, cost, notes],
      );
    }

    // Routine services: overdue, upcoming, and completed
    const services = [
      ['3-A23456', 'Oil change', -5, 'Pending'],
      ['2-T22334', 'Brake inspection', -1, 'Pending'],
      ['3-A12345', 'Full service', 6, 'Pending'],
      ['3-B45678', 'Tyre rotation', 12, 'Pending'],
      ['2-T11223', 'Oil change', 40, 'Pending'],
      ['3-A12345', 'Oil change', -60, 'Completed'],
    ];
    for (const [plate, type, day, status] of services) {
      await q(
        'INSERT INTO routine_services (vehicle_id, service_type, due_date, status) VALUES ($1, $2, $3, $4)',
        [vehicleId[plate], type, d(day), status],
      );
    }

    // Fuel purchases over the last 30 days
    const fuelPlan = [
      ['3-A12345', 'driver1', 120, 92],
      ['3-A23456', 'driver2', 110, 92],
      ['2-T11223', 'driver1', 35, 95],
      ['3-B45678', 'driver2', 70, 92],
    ];
    for (let day = -30; day <= 0; day += 3) {
      for (const [i, [plate, drv, litres, price]] of fuelPlan.entries()) {
        if ((day + i) % 2 === 0) continue;
        const l = litres - ((day * 7 + i * 13) % 20 + 20) % 20;
        await q(
          'INSERT INTO fuel_records (vehicle_id, driver_id, fuel_date, litres, total_cost) VALUES ($1, $2, $3, $4, $5)',
          [vehicleId[plate], driverId[drv], d(day), l, (l * price).toFixed(2)],
        );
      }
    }

    await client.query('COMMIT');
    console.log('Schema created and demo data loaded.');
    console.log(`Demo accounts (password "${DEMO_PASSWORD}"): ${users.map((u) => u[1]).join(', ')}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
