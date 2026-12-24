import { query } from '../db/pool.js';

export async function list() {
  const { rows } = await query(
    `SELECT r.*, (SELECT COUNT(*)::int FROM schedules s WHERE s.route_id = r.route_id) AS schedule_count
     FROM routes r ORDER BY r.route_name`,
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await query('SELECT * FROM routes WHERE route_id = $1', [id]);
  return rows[0] || null;
}

export async function create({ route_name, start_point, end_point }) {
  const { rows } = await query(
    'INSERT INTO routes (route_name, start_point, end_point) VALUES ($1, $2, $3) RETURNING *',
    [route_name, start_point, end_point],
  );
  return rows[0];
}

export async function update(id, { route_name, start_point, end_point }) {
  const { rows } = await query(
    `UPDATE routes SET route_name = COALESCE($1, route_name), start_point = COALESCE($2, start_point),
       end_point = COALESCE($3, end_point) WHERE route_id = $4 RETURNING *`,
    [route_name, start_point, end_point, id],
  );
  return rows[0] || null;
}
