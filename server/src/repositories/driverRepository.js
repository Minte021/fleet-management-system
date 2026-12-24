import { query } from '../db/pool.js';

const SELECT = `
  SELECT d.driver_id, d.user_id, u.full_name, u.username, u.is_active, d.phone,
         d.licence_number, d.licence_expiry_date,
         (d.licence_expiry_date < CURRENT_DATE) AS licence_expired
  FROM drivers d JOIN users u ON u.user_id = d.user_id`;

export async function list() {
  const { rows } = await query(`${SELECT} ORDER BY u.is_active DESC, u.full_name`);
  return rows;
}

export async function findById(id, client) {
  const { rows } = await query(`${SELECT} WHERE d.driver_id = $1`, [id], client);
  return rows[0] || null;
}

export async function findByUserId(userId) {
  const { rows } = await query(`${SELECT} WHERE d.user_id = $1`, [userId]);
  return rows[0] || null;
}

/** Driver-role user accounts that do not yet have a driver record. */
export async function unlinkedDriverUsers() {
  const { rows } = await query(
    `SELECT u.user_id, u.full_name, u.username FROM users u JOIN roles r ON r.role_id = u.role_id
     WHERE r.role_name = 'Driver' AND u.is_active
       AND NOT EXISTS (SELECT 1 FROM drivers d WHERE d.user_id = u.user_id)
     ORDER BY u.full_name`,
  );
  return rows;
}

export async function create({ user_id, phone, licence_number, licence_expiry_date }) {
  const { rows } = await query(
    `INSERT INTO drivers (user_id, phone, licence_number, licence_expiry_date) VALUES ($1, $2, $3, $4) RETURNING driver_id`,
    [user_id, phone, licence_number, licence_expiry_date],
  );
  return findById(rows[0].driver_id);
}

export async function update(id, { phone, licence_number, licence_expiry_date }) {
  const { rowCount } = await query(
    `UPDATE drivers SET phone = COALESCE($1, phone), licence_number = COALESCE($2, licence_number),
       licence_expiry_date = COALESCE($3, licence_expiry_date) WHERE driver_id = $4`,
    [phone, licence_number, licence_expiry_date, id],
  );
  return rowCount ? findById(id) : null;
}

export async function lockById(id, client) {
  const { rows } = await query('SELECT * FROM drivers WHERE driver_id = $1 FOR UPDATE', [id], client);
  return rows[0] || null;
}

// ---- shifts ----

const SHIFT_SELECT = `
  SELECT ds.shift_id, ds.schedule_id, ds.driver_id, u.full_name AS driver_name, ds.assigned_at,
         s.schedule_date, to_char(s.start_time, 'HH24:MI') AS start_time, to_char(s.end_time, 'HH24:MI') AS end_time,
         r.route_name, r.start_point, r.end_point, v.plate_number, v.vehicle_type
  FROM driver_shifts ds
  JOIN drivers d ON d.driver_id = ds.driver_id
  JOIN users u ON u.user_id = d.user_id
  JOIN schedules s ON s.schedule_id = ds.schedule_id
  JOIN routes r ON r.route_id = s.route_id
  LEFT JOIN vehicle_assignments va ON va.schedule_id = s.schedule_id
  LEFT JOIN vehicles v ON v.vehicle_id = va.vehicle_id`;

export async function listShifts({ driver_id, from, to } = {}) {
  const where = [];
  const params = [];
  if (driver_id) { params.push(driver_id); where.push(`ds.driver_id = $${params.length}`); }
  if (from) { params.push(from); where.push(`s.schedule_date >= $${params.length}`); }
  if (to) { params.push(to); where.push(`s.schedule_date <= $${params.length}`); }
  const { rows } = await query(
    `${SHIFT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY s.schedule_date, s.start_time`,
    params,
  );
  return rows;
}

export async function findShift(id, client) {
  const { rows } = await query(`${SHIFT_SELECT} WHERE ds.shift_id = $1`, [id], client);
  return rows[0] || null;
}

/** Shifts of this driver whose schedule overlaps the window (FR-14). */
export async function findShiftOverlaps(driverId, { date, start, end, excludeScheduleId }, client) {
  const { rows } = await query(
    `SELECT s.schedule_id, r.route_name, to_char(s.start_time, 'HH24:MI') AS start_time, to_char(s.end_time, 'HH24:MI') AS end_time
     FROM driver_shifts ds
     JOIN schedules s ON s.schedule_id = ds.schedule_id
     JOIN routes r ON r.route_id = s.route_id
     WHERE ds.driver_id = $1 AND s.schedule_date = $2
       AND s.start_time < $4::time AND s.end_time > $3::time
       AND s.schedule_id <> $5`,
    [driverId, date, start, end, excludeScheduleId || 0],
    client,
  );
  return rows;
}

export async function shiftsForSchedule(scheduleId, client) {
  const { rows } = await query('SELECT driver_id FROM driver_shifts WHERE schedule_id = $1', [scheduleId], client);
  return rows.map((r) => r.driver_id);
}

export async function createShift(scheduleId, driverId, client) {
  const { rows } = await query(
    'INSERT INTO driver_shifts (schedule_id, driver_id) VALUES ($1, $2) RETURNING shift_id',
    [scheduleId, driverId],
    client,
  );
  return rows[0].shift_id;
}

export async function deleteShift(id) {
  const { rowCount } = await query('DELETE FROM driver_shifts WHERE shift_id = $1', [id]);
  return rowCount > 0;
}
