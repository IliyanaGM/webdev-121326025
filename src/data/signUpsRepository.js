import pool from './db.js';

export async function insertSignUp(client, userId, eventId) {
  const query = `
    INSERT INTO sign_ups (user_id, event_id)
    VALUES ($1, $2)
    RETURNING id, user_id, event_id, created_at;
  `;
  const result = await client.query(query, [userId, eventId]);
  return result.rows[0];
}

export async function findSignUpByIdWithEvent(client, signUpId) {
  const query = `
    SELECT
      s.id AS sign_up_id,
      s.user_id,
      s.event_id,
      e.event_date
    FROM sign_ups s
    JOIN events e ON s.event_id = e.id
    WHERE s.id = $1;
  `;
  const result = await client.query(query, [signUpId]);
  return result.rows[0] || null;
}

export async function deleteSignUp(client, signUpId) {
  const query = `DELETE FROM sign_ups WHERE id = $1;`;
  await client.query(query, [signUpId]);
}

export async function countSignUpsForEvent(client, eventId) {
  const query = `SELECT COUNT(*) FROM sign_ups WHERE event_id = $1;`;
  const result = await client.query(query, [eventId]);
  return parseInt(result.rows[0].count, 10);
}

export async function findSignUp(client, userId, eventId) {
  const query = `SELECT * FROM sign_ups WHERE user_id = $1 AND event_id = $2;`;
  const result = await client.query(query, [userId, eventId]);
  return result.rows[0] || null;
}

export async function findSignUpNamesForEvent(eventId, client = pool) {
  const query = `
    SELECT u.name
    FROM sign_ups s
    JOIN users u ON s.user_id = u.id
    WHERE s.event_id = $1
    ORDER BY s.created_at ASC;
  `;
  const result = await client.query(query, [eventId]);
  return result.rows.map(row => ({ name: row.name }));
}
