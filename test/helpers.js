import pool from '../src/data/db.js';
import { runMigrations } from '../src/data/migrate.js';

export async function resetDatabase() {
  await runMigrations();
  const client = await pool.connect();
  try {
    await client.query('TRUNCATE sign_ups, events, clubs, users RESTART IDENTITY CASCADE;');
  } finally {
    client.release();
  }
}

export async function createUser(email = 'test@example.com', role = 'member') {
  const client = await pool.connect();
  try {
    const res = await client.query(
      'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email, 'hash', 'Test User', role]
    );
    return res.rows[0];
  } finally {
    client.release();
  }
}

export async function createClub(name = 'Test Club') {
  const client = await pool.connect();
  try {
    const res = await client.query(
      'INSERT INTO clubs (name) VALUES ($1) RETURNING *',
      [name]
    );
    return res.rows[0];
  } finally {
    client.release();
  }
}

export async function createEvent(clubId, { daysFromNow = 5, capacity = 10 } = {}) {
  const client = await pool.connect();
  try {
    const eventDate = new Date();
    eventDate.setDate(eventDate.getDate() + daysFromNow);
    const res = await client.query(
      'INSERT INTO events (club_id, title, description, event_date, place, capacity) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [clubId, 'Test Event', 'Description', eventDate, 'Test Place', capacity]
    );
    return res.rows[0];
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool.end();
}
