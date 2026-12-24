import { query } from '../db/pool.js';

export async function list({ includeInactive = false } = {}) {
  const { rows } = await query(
    `SELECT * FROM vehicles ${includeInactive ? '' : 'WHERE is_active'} ORDER BY is_active DESC, plate_number`,
  );
  return rows;
}

export async function findById(id, client) {
  const { rows } = await query('SELECT * FROM vehicles WHERE vehicle_id = $1', [id], client);
  return rows[0] || null;
}

/** Lock the vehicle row so two concurrent assignments for the same vehicle are serialised. */
export async function lockById(id, client) {
  const { rows } = await query('SELECT * FROM vehicles WHERE vehicle_id = $1 FOR UPDATE', [id], client);
  return rows[0] || null;
}

export async function create({ plate_number, vehicle_type, capacity, status }) {
  const { rows } = await query(
    `INSERT INTO vehicles (plate_number, vehicle_type, capacity, status) VALUES ($1, $2, $3, $4) RETURNING *`,
    [plate_number.toUpperCase(), vehicle_type, capacity, status || 'Available'],
  );
  return rows[0];
}

export async function update(id, fields, client) {
  const allowed = ['plate_number', 'vehicle_type', 'capacity', 'status', 'is_active'];
  const sets = [];
  const params = [];
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      params.push(key === 'plate_number' ? fields[key].toUpperCase() : fields[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) return findById(id, client);
  params.push(id);
  const { rows } = await query(`UPDATE vehicles SET ${sets.join(', ')} WHERE vehicle_id = $${params.length} RETURNING *`, params, client);
  return rows[0] || null;
}

export async function countByStatus() {
  const { rows } = await query(
    `SELECT status, COUNT(*)::int AS count FROM vehicles WHERE is_active GROUP BY status`,
  );
  return rows;
}

/** Vehicles with a flag saying whether they are free during the given window. */
export async function availability(date, start, end) {
  const { rows } = await query(
    `SELECT v.*,
       (SELECT json_agg(json_build_object('schedule_id', s.schedule_id, 'route_name', r.route_name,
                 'start_time', s.start_time, 'end_time', s.end_time) ORDER BY s.start_time)
          FROM vehicle_assignments va
          JOIN schedules s ON s.schedule_id = va.schedule_id
          JOIN routes r ON r.route_id = s.route_id
         WHERE va.vehicle_id = v.vehicle_id AND s.schedule_date = $1) AS bookings,
       EXISTS (SELECT 1 FROM vehicle_assignments va JOIN schedules s ON s.schedule_id = va.schedule_id
                WHERE va.vehicle_id = v.vehicle_id AND s.schedule_date = $1
                  AND s.start_time < $3::time AND s.end_time > $2::time) AS busy
     FROM vehicles v
     WHERE v.is_active
     ORDER BY v.plate_number`,
    [date, start, end],
  );
  return rows.map((v) => ({
    ...v,
    bookings: v.bookings || [],
    available: !v.busy && !['Under Maintenance', 'Retired'].includes(v.status),
  }));
}
