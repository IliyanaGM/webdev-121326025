import pool from './db.js';

export async function insertMcpToken(tokenHash, userId, client = pool) {
  const result = await client.query(
    'INSERT INTO mcp_tokens (token_hash, user_id) VALUES ($1, $2) RETURNING token_hash, user_id, created_at',
    [tokenHash, userId]
  );
  return result.rows[0];
}

export async function findUserByTokenHash(tokenHash, client = pool) {
  const result = await client.query(
    'SELECT u.id, u.email, u.name, u.role FROM mcp_tokens t JOIN users u ON t.user_id = u.id WHERE t.token_hash = $1',
    [tokenHash]
  );
  return result.rows[0] || null;
}
