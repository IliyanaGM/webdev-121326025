import pool from './db.js';

export async function findUserByEmail(email) {
  const result = await pool.query(
    'SELECT id, email, password_hash, name, role, google_id FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] || null;
}

export async function findUserById(id) {
  const result = await pool.query(
    'SELECT id, email, name, role, google_id FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
}

export async function findUserByGoogleId(googleId) {
  const result = await pool.query(
    'SELECT id, email, name, role, google_id FROM users WHERE google_id = $1',
    [googleId]
  );
  return result.rows[0] || null;
}

export async function createUser({ email, passwordHash, name, role = 'member', googleId = null }) {
  const result = await pool.query(
    'INSERT INTO users (email, password_hash, name, role, google_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, email, name, role, google_id',
    [email, passwordHash, name, role, googleId]
  );
  return result.rows[0];
}

export async function updateUserGoogleId(userId, googleId) {
  const result = await pool.query(
    'UPDATE users SET google_id = $2 WHERE id = $1 RETURNING id, email, name, role, google_id',
    [userId, googleId]
  );
  return result.rows[0];
}
