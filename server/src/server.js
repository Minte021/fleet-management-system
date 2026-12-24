import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';

try {
  await pool.query('SELECT 1');
} catch (err) {
  console.error(`Cannot connect to PostgreSQL at ${config.databaseUrl.replace(/:[^:@/]+@/, ':***@')}`);
  console.error('Start it with "npm run db" (embedded) or set DATABASE_URL.');
  console.error(err.message);
  process.exit(1);
}

createApp().listen(config.port, () => {
  console.log(`Fleet API listening on http://localhost:${config.port}`);
});
