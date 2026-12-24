import { query } from '../db/pool.js';

export async function list({ vehicle_id, driver_id, from, to } = {}) {
  const where = [];
  const params = [];
  if (vehicle_id) { params.push(vehicle_id); where.push(`f.vehicle_id = $${params.length}`); }
  if (driver_id) { params.push(driver_id); where.push(`f.driver_id = $${params.length}`); }
  if (from) { params.push(from); where.push(`f.fuel_date >= $${params.length}`); }
  if (to) { params.push(to); where.push(`f.fuel_date <= $${params.length}`); }
  const { rows } = await query(
    `SELECT f.*, v.plate_number, v.vehicle_type, u.full_name AS driver_name,
            ROUND(f.total_cost / NULLIF(f.litres, 0), 2) AS price_per_litre
     FROM fuel_records f
     JOIN vehicles v ON v.vehicle_id = f.vehicle_id
     JOIN drivers d ON d.driver_id = f.driver_id
     JOIN users u ON u.user_id = d.user_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY f.fuel_date DESC, f.fuel_id DESC`,
    params,
  );
  return rows;
}

export async function create({ vehicle_id, driver_id, fuel_date, litres, total_cost }) {
  const { rows } = await query(
    `INSERT INTO fuel_records (vehicle_id, driver_id, fuel_date, litres, total_cost) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [vehicle_id, driver_id, fuel_date, litres, total_cost],
  );
  return rows[0];
}

/** Fuel totals per vehicle for a period (FR-23). */
export async function summaryByVehicle({ from, to, vehicle_id }) {
  const { rows } = await query(
    `SELECT v.vehicle_id, v.plate_number, v.vehicle_type,
            COUNT(f.fuel_id)::int AS purchases,
            COALESCE(SUM(f.litres), 0) AS total_litres,
            COALESCE(SUM(f.total_cost), 0) AS total_cost
     FROM vehicles v JOIN fuel_records f ON f.vehicle_id = v.vehicle_id
     WHERE ($1::date IS NULL OR f.fuel_date >= $1) AND ($2::date IS NULL OR f.fuel_date <= $2)
       AND ($3::int IS NULL OR v.vehicle_id = $3)
     GROUP BY v.vehicle_id ORDER BY total_cost DESC`,
    [from || null, to || null, vehicle_id || null],
  );
  return rows;
}

export async function totalForPeriod(from, to) {
  const { rows } = await query(
    `SELECT COALESCE(SUM(total_cost), 0) AS total_cost, COALESCE(SUM(litres), 0) AS total_litres
     FROM fuel_records WHERE fuel_date >= $1 AND fuel_date <= $2`,
    [from, to],
  );
  return rows[0];
}

export async function dailyTotals(from, to) {
  const { rows } = await query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(SUM(f.total_cost), 0) AS total_cost
     FROM generate_series($1::date, $2::date, interval '1 day') d
     LEFT JOIN fuel_records f ON f.fuel_date = d::date
     GROUP BY d ORDER BY d`,
    [from, to],
  );
  return rows;
}
