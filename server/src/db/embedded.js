// Starts a local PostgreSQL server using the `embedded-postgres` package, so the project
// runs without installing PostgreSQL. Data is kept in server/.pgdata.
// Usage: npm run db   (leave it running, then start the API in another terminal)
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, '../../.pgdata');
const port = Number(process.env.PGPORT || 5433);

const pgServer = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
});

async function main() {
  const firstRun = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  if (firstRun) await pgServer.initialise();
  await pgServer.start();

  const admin = new pg.Client({ host: 'localhost', port, user: 'postgres', password: 'postgres', database: 'postgres' });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'fleet_db'");
  if (!rowCount) {
    await admin.query('CREATE DATABASE fleet_db');
    console.log('Created database fleet_db');
  }
  await admin.end();

  console.log(`PostgreSQL running on port ${port} (data: ${dataDir}). Press Ctrl+C to stop.`);
}

async function shutdown() {
  console.log('\nStopping PostgreSQL...');
  try { await pgServer.stop(); } catch { /* already stopped */ }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch(async (err) => {
  console.error('Failed to start embedded PostgreSQL:', err);
  try { await pgServer.stop(); } catch { /* ignore */ }
  process.exit(1);
});
