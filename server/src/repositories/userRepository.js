import { query } from '../db/pool.js';

const SELECT = `
  SELECT u.user_id, u.full_name, u.username, u.role_id, r.role_name, u.is_active
  FROM users u JOIN roles r ON r.role_id = u.role_id`;

export async function findById(id, client) {
  const { rows } = await query(`${SELECT} WHERE u.user_id = $1`, [id], client);
  return rows[0] || null;
}

export async function findByUsernameWithHash(username) {
  const { rows } = await query(
    `SELECT u.*, r.role_name FROM users u JOIN roles r ON r.role_id = u.role_id WHERE lower(u.username) = lower($1)`,
    [username],
  );
  return rows[0] || null;
}

export async function getPasswordHash(id) {
  const { rows } = await query('SELECT password_hash FROM users WHERE user_id = $1', [id]);
  return rows[0]?.password_hash || null;
}

export async function list() {
  const { rows } = await query(`${SELECT} ORDER BY u.is_active DESC, u.full_name`);
  return rows;
}

export async function create({ full_name, username, password_hash, role_id }, client) {
  const { rows } = await query(
    `INSERT INTO users (full_name, username, password_hash, role_id) VALUES ($1, $2, $3, $4) RETURNING user_id`,
    [full_name, username, password_hash, role_id],
    client,
  );
  return findById(rows[0].user_id, client);
}

export async function update(id, fields) {
  const allowed = ['full_name', 'username', 'role_id', 'is_active', 'password_hash'];
  const sets = [];
  const params = [];
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      params.push(fields[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) return findById(id);
  params.push(id);
  const { rowCount } = await query(`UPDATE users SET ${sets.join(', ')} WHERE user_id = $${params.length}`, params);
  return rowCount ? findById(id) : null;
}

export async function listRoles() {
  const { rows } = await query('SELECT role_id, role_name FROM roles ORDER BY role_id');
  return rows;
}

export async function findRole(roleId) {
  const { rows } = await query('SELECT role_id, role_name FROM roles WHERE role_id = $1', [roleId]);
  return rows[0] || null;
}
