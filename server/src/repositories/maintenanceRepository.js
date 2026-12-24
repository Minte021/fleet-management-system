import { query } from '../db/pool.js';

export async function listRecords({ vehicle_id, from, to } = {}) {
  const where = [];
  const params = [];
  if (vehicle_id) { params.push(vehicle_id); where.push(`m.vehicle_id = $${params.length}`); }
  if (from) { params.push(from); where.push(`m.maintenance_date >= $${params.length}`); }
  if (to) { params.push(to); where.push(`m.maintenance_date <= $${params.length}`); }
  const { rows } = await query(
    `SELECT m.*, v.plate_number, v.vehicle_type FROM maintenance_records m
     JOIN vehicles v ON v.vehicle_id = m.vehicle_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY m.maintenance_date DESC, m.record_id DESC`,
    params,
  );
  return rows;
}

export async function createRecord({ vehicle_id, maintenance_date, maintenance_type, cost, notes }, client) {
  const { rows } = await query(
    `INSERT INTO maintenance_records (vehicle_id, maintenance_date, maintenance_type, cost, notes)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [vehicle_id, maintenance_date, maintenance_type, cost, notes],
    client,
  );
  return rows[0];
}

// ---- routine services ----
// "Overdue" is derived, not stored: a Pending service whose due date has passed (Deliverable 2 §5.1).

export async function listServices({ vehicle_id, status } = {}) {
  const where = [];
  const params = [];
  if (vehicle_id) { params.push(vehicle_id); where.push(`rs.vehicle_id = $${params.length}`); }
  if (status) { params.push(status); where.push(`rs.status = $${params.length}`); }
  const { rows } = await query(
    `SELECT rs.*, v.plate_number, v.vehicle_type,
            (rs.status = 'Pending' AND rs.due_date < CURRENT_DATE) AS overdue,
            (rs.due_date - CURRENT_DATE) AS days_until_due
     FROM routine_services rs JOIN vehicles v ON v.vehicle_id = rs.vehicle_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY (rs.status = 'Completed'), rs.due_date`,
    params,
  );
  return rows;
}

export async function upcomingServices(days = 14) {
  const { rows } = await query(
    `SELECT rs.*, v.plate_number, (rs.due_date < CURRENT_DATE) AS overdue, (rs.due_date - CURRENT_DATE) AS days_until_due
     FROM routine_services rs JOIN vehicles v ON v.vehicle_id = rs.vehicle_id
     WHERE rs.status = 'Pending' AND rs.due_date <= CURRENT_DATE + $1::int
     ORDER BY rs.due_date`,
    [days],
  );
  return rows;
}

export async function findService(id, client) {
  const { rows } = await query('SELECT * FROM routine_services WHERE service_id = $1', [id], client);
  return rows[0] || null;
}

export async function createService({ vehicle_id, service_type, due_date }) {
  const { rows } = await query(
    `INSERT INTO routine_services (vehicle_id, service_type, due_date) VALUES ($1, $2, $3) RETURNING *`,
    [vehicle_id, service_type, due_date],
  );
  return rows[0];
}

export async function completeService(id, client) {
  const { rows } = await query(
    `UPDATE routine_services SET status = 'Completed' WHERE service_id = $1 RETURNING *`,
    [id],
    client,
  );
  return rows[0] || null;
}

export async function costSummary({ from, to }) {
  const { rows } = await query(
    `SELECT v.plate_number, v.vehicle_type, COUNT(m.record_id)::int AS records, COALESCE(SUM(m.cost), 0) AS total_cost
     FROM vehicles v JOIN maintenance_records m ON m.vehicle_id = v.vehicle_id
     WHERE ($1::date IS NULL OR m.maintenance_date >= $1) AND ($2::date IS NULL OR m.maintenance_date <= $2)
     GROUP BY v.vehicle_id ORDER BY total_cost DESC`,
    [from || null, to || null],
  );
  return rows;
}
