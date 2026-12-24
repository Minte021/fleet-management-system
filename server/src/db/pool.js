// DB Connection Pool (pg) — Deliverable 2 data layer.
import pg from 'pg';
import { config } from '../config.js';

// Return DATE columns as 'YYYY-MM-DD' strings instead of JS Dates (avoids timezone shifts).
pg.types.setTypeParser(1082, (v) => v);
// Return NUMERIC as JS numbers (amounts fit comfortably in a double).
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 20 });

/** Run a query on the pool, or on a client inside a transaction. */
export function query(text, params, client = pool) {
  return client.query(text, params);
}

/**
 * Run `fn(client)` inside one database transaction (NFR-06): either every
 * statement commits or everything is rolled back.
 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
