import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, startServer, signIn, closePool } from './helpers.js';
import { runSeeds } from '../src/data/seed.js';

let server;
let baseUrl;

test.before(async () => {
  await resetDatabase();
  server = await startServer();
  baseUrl = server.baseUrl;
});

test.after(async () => {
  await server.close();
  await closePool();
});

test('AC-13: GET /events without a cookie answers 302 with location /login', async () => {
  await resetDatabase();
  const res = await fetch(`${baseUrl}/events`, { redirect: 'manual' });
  assert.strictEqual(res.status, 302);
  assert.strictEqual(res.headers.get('location'), '/login');
});

test('AC-14: POST /api/auth/login with a seeded e-mail and a wrong password answers 401 and carries error body', async () => {
  await resetDatabase();
  await runSeeds();
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'organizer@example.com', password: 'WrongPassword123!' })
  });
  assert.strictEqual(res.status, 401);
  const text = await res.text();
  assert.ok(text.includes('Wrong e-mail or password'));
  assert.strictEqual(res.headers.get('set-cookie'), null);
});

test('AC-15: after runSeeds() and signing in as member@example.com, GET /api/events returns future seeded events and not past event', async () => {
  await resetDatabase();
  await runSeeds();
  const cookie = await signIn(baseUrl, 'member@example.com', 'Password123!');
  const res = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: cookie }
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  const events = Array.isArray(data) ? data : (data.events || []);

  const titles = events.map(e => e.title);
  assert.ok(titles.includes('Node.js Intro Workshop'));
  assert.ok(titles.includes('Advanced Database Design'));
  assert.ok(titles.includes('Hackathon Kickoff'));
  assert.strictEqual(titles.includes('Past Meetup: Git Basics'), false);

  for (const ev of events) {
    assert.ok(ev.title);
    assert.ok(ev.date);
    assert.strictEqual(typeof ev.freePlaces, 'number');
  }
});

test('AC-16: sign in, POST /api/auth/logout, then GET /events with the same cookie answers 302 to /login', async () => {
  await resetDatabase();
  await runSeeds();
  const cookie = await signIn(baseUrl, 'member@example.com', 'Password123!');

  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  assert.strictEqual(logoutRes.status, 200);

  const res = await fetch(`${baseUrl}/events`, {
    headers: { Cookie: cookie },
    redirect: 'manual'
  });
  assert.strictEqual(res.status, 302);
  assert.strictEqual(res.headers.get('location'), '/login');
});

test('AC-17: calling runSeeds() twice leaves one row in clubs named Coding Club and 4 rows in events', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: false });
  await runSeeds({ demoUsers: false });

  const clubsRes = await pool.query('SELECT * FROM clubs');
  assert.strictEqual(clubsRes.rows.length, 1);
  assert.strictEqual(clubsRes.rows[0].name, 'Coding Club');

  const eventsRes = await pool.query('SELECT * FROM events');
  assert.strictEqual(eventsRes.rows.length, 4);
});

test('AC-1: GET /api/events returns only future events sorted by date with freePlaces', async () => {
  await resetDatabase();
  const club = await createClub('Event Club');

  const now = new Date();
  const pastDate = new Date(now.getTime() - 86400000 * 2);
  const futureDate1 = new Date(now.getTime() + 86400000 * 3);
  const futureDate2 = new Date(now.getTime() + 86400000 * 1);
  const futureDate3 = new Date(now.getTime() + 86400000 * 5);

  await pool.query(
    'INSERT INTO events (club_id, title, description, event_date, place, capacity) VALUES ($1, $2, $3, $4, $5, $6)',
    [club.id, 'Past Event', 'Desc', pastDate, 'Place A', 10]
  );
  await pool.query(
    'INSERT INTO events (club_id, title, description, event_date, place, capacity) VALUES ($1, $2, $3, $4, $5, $6)',
    [club.id, 'Future Event 3d', 'Desc', futureDate1, 'Place B', 10]
  );
  await pool.query(
    'INSERT INTO events (club_id, title, description, event_date, place, capacity) VALUES ($1, $2, $3, $4, $5, $6)',
    [club.id, 'Future Event 1d', 'Desc', futureDate2, 'Place C', 10]
  );
  await pool.query(
    'INSERT INTO events (club_id, title, description, event_date, place, capacity) VALUES ($1, $2, $3, $4, $5, $6)',
    [club.id, 'Future Event 5d', 'Desc', futureDate3, 'Place D', 10]
  );

  await createUser('member1@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'member1@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: cookie }
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  const events = Array.isArray(data) ? data : (data.events || []);

  assert.strictEqual(events.length, 3);
  assert.strictEqual(events[0].title, 'Future Event 1d');
  assert.strictEqual(events[1].title, 'Future Event 3d');
  assert.strictEqual(events[2].title, 'Future Event 5d');

  for (const ev of events) {
    assert.strictEqual(typeof ev.freePlaces, 'number');
    assert.ok(ev.freePlaces >= 0);
  }
});
