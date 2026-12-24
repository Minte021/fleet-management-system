import { query } from '../db/pool.js';

const SELECT = `
  SELECT s.schedule_id, s.route_id, r.route_name, r.start_point, r.end_point,
         s.schedule_date, to_char(s.start_time, 'HH24:MI') AS start_time, to_char(s.end_time, 'HH24:MI') AS end_time,
         va.vehicle_id, v.plate_number, v.vehicle_type,
         COALESCE((SELECT json_agg(json_build_object('shift_id', ds.shift_id, 'driver_id', d.driver_id, 'full_name', u.full_name)
                    ORDER BY u.full_name)
                   FROM driver_shifts ds JOIN drivers d ON d.driver_id = ds.driver_id JOIN users u ON u.user_id = d.user_id
                   WHERE ds.schedule_id = s.schedule_id), '[]'::json) AS drivers
  FROM schedules s
  JOIN routes r ON r.route_id = s.route_id
  LEFT JOIN vehicle_assignments va ON va.schedule_id = s.schedule_id
  LEFT JOIN vehicles v ON v.vehicle_id = va.vehicle_id`;

export async function list({ from, to, route_id, vehicle_id } = {}) {
  const where = [];
  const params = [];
  if (from) { params.push(from); where.push(`s.schedule_date >= $${params.length}`); }
  if (to) { params.push(to); where.push(`s.schedule_date <= $${params.length}`); }
  if (route_id) { params.push(route_id); where.push(`s.route_id = $${params.length}`); }
  if (vehicle_id) { params.push(vehicle_id); where.push(`va.vehicle_id = $${params.length}`); }
  const { rows } = await query(
    `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY s.schedule_date, s.start_time`,
    params,
  );
  return rows;
}

export async function findById(id, client) {
  const { rows } = await query(`${SELECT} WHERE s.schedule_id = $1`, [id], client);
  return rows[0] || null;
}

export async function lockById(id, client) {
  const { rows } = await query(
    `SELECT schedule_id, schedule_date, start_time, end_time FROM schedules WHERE schedule_id = $1 FOR UPDATE`,
    [id],
    client,
  );
  return rows[0] || null;
}

export async function create({ route_id, schedule_date, start_time, end_time }, client) {
  const { rows } = await query(
    `INSERT INTO schedules (route_id, schedule_date, start_time, end_time) VALUES ($1, $2, $3, $4) RETURNING schedule_id`,
    [route_id, schedule_date, start_time, end_time],
    client,
  );
  return rows[0].schedule_id;
}

export async function update(id, { route_id, schedule_date, start_time, end_time }, client) {
  const { rowCount } = await query(
    `UPDATE schedules SET route_id = $1, schedule_date = $2, start_time = $3, end_time = $4 WHERE schedule_id = $5`,
    [route_id, schedule_date, start_time, end_time, id],
    client,
  );
  return rowCount > 0;
}

export async function remove(id, client) {
  await query('DELETE FROM driver_shifts WHERE schedule_id = $1', [id], client);
  await query('DELETE FROM vehicle_assignments WHERE schedule_id = $1', [id], client);
  const { rowCount } = await query('DELETE FROM schedules WHERE schedule_id = $1', [id], client);
  return rowCount > 0;
}

// ---- vehicle assignments ----

/** Assignments of this vehicle whose schedule overlaps the window (FR-09). */
export async function findVehicleOverlaps(vehicleId, { date, start, end, excludeScheduleId }, client) {
  const { rows } = await query(
    `SELECT s.schedule_id, r.route_name, to_char(s.start_time, 'HH24:MI') AS start_time, to_char(s.end_time, 'HH24:MI') AS end_time
     FROM vehicle_assignments va
     JOIN schedules s ON s.schedule_id = va.schedule_id
     JOIN routes r ON r.route_id = s.route_id
     WHERE va.vehicle_id = $1 AND s.schedule_date = $2
       AND s.start_time < $4::time AND s.end_time > $3::time
       AND s.schedule_id <> $5`,
    [vehicleId, date, start, end, excludeScheduleId || 0],
    client,
  );
  return rows;
}

export async function getAssignment(scheduleId, client) {
  const { rows } = await query('SELECT * FROM vehicle_assignments WHERE schedule_id = $1', [scheduleId], client);
  return rows[0] || null;
}

export async function upsertAssignment(scheduleId, vehicleId, client) {
  await query(
    `INSERT INTO vehicle_assignments (schedule_id, vehicle_id) VALUES ($1, $2)
     ON CONFLICT (schedule_id) DO UPDATE SET vehicle_id = EXCLUDED.vehicle_id, assigned_at = CURRENT_TIMESTAMP`,
    [scheduleId, vehicleId],
    client,
  );
}

export async function removeAssignment(scheduleId, client) {
  const { rowCount } = await query('DELETE FROM vehicle_assignments WHERE schedule_id = $1', [scheduleId], client);
  return rowCount > 0;
}

export async function countForDate(date) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS total,
            COUNT(va.assignment_id)::int AS with_vehicle
     FROM schedules s LEFT JOIN vehicle_assignments va ON va.schedule_id = s.schedule_id
     WHERE s.schedule_date = $1`,
    [date],
  );
  return rows[0];
}
