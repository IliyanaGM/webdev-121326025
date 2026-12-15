import pool from '../src/data/db.js';
import { runMigrations } from '../src/data/migrate.js';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';

export async function resetDatabase() {
  await runMigrations();
  const client = await pool.connect();
  try {
    await client.query('TRUNCATE sign_ups, events, clubs, users, club_organizers, club_members, mcp_tokens RESTART IDENTITY CASCADE;');
  } finally {
    client.release();
  }
}

export async function makeOrganizer(userId, clubId) {
  const client = await pool.connect();
  try {
    await client.query(
      'INSERT INTO club_organizers (club_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [clubId, userId]
    );
  } finally {
    client.release();
  }
}

export async function makeMember(userId, clubId) {
  const client = await pool.connect();
  try {
    await client.query(
      'INSERT INTO club_members (club_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [clubId, userId]
    );
  } finally {
    client.release();
  }
}

export async function createUser(email = 'test@example.com', role = 'member', password = 'Password123!') {
  const client = await pool.connect();
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const res = await client.query(
      'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email, passwordHash, 'Test User', role]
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

export async function startServer(customApp = null) {
  const appToStart = customApp || app;
  return new Promise((resolve) => {
    const server = appToStart.listen(0, () => {
      const { port } = server.address();
      const baseUrl = `http://localhost:${port}`;
      const close = () => {
        return new Promise((res) => server.close(res));
      };
      resolve({ baseUrl, close });
    });
  });
}

export async function signIn(baseUrl, email, password = 'Password123!') {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    throw new Error(`Sign in failed: ${res.status} ${await res.text()}`);
  }
  const setCookie = res.headers.get('set-cookie');
  return setCookie;
}

export async function closePool() {
  await pool.end();
}
