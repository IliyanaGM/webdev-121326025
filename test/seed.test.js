import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, closePool } from './helpers.js';
import { runSeeds } from '../src/data/seed.js';

test.before(async () => {
  await resetDatabase();
});

test.after(async () => {
  await closePool();
});

test('runSeeds with demoUsers: false creates no users', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: false });

  const usersRes = await pool.query('SELECT * FROM users');
  assert.strictEqual(usersRes.rows.length, 0);
});

test('runSeeds with organizerEmail of an existing user links them to Coding Club, safe to run twice', async () => {
  await resetDatabase();
  const user = await createUser('manager@example.com', 'member', 'Password123!');

  await runSeeds({ demoUsers: false, organizerEmail: '  Manager@Example.com ' });

  const orgRes = await pool.query('SELECT * FROM club_organizers');
  assert.strictEqual(orgRes.rows.length, 1);
  assert.strictEqual(orgRes.rows[0].user_id, user.id);

  // Run second time (safe to run twice)
  await runSeeds({ demoUsers: false, organizerEmail: '  Manager@Example.com ' });

  const orgRes2 = await pool.query('SELECT * FROM club_organizers');
  assert.strictEqual(orgRes2.rows.length, 1);
  assert.strictEqual(orgRes2.rows[0].user_id, user.id);
});

test('runSeeds with unknown organizerEmail adds no organizer row and does not crash', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: false, organizerEmail: 'unknown@example.com' });

  const orgRes = await pool.query('SELECT * FROM club_organizers');
  assert.strictEqual(orgRes.rows.length, 0);
});

test('seeded future events are 30, 45, and 60 days ahead', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: false });

  const eventsRes = await pool.query('SELECT event_date FROM events ORDER BY event_date ASC');
  // 1 past event, 3 future events
  assert.strictEqual(eventsRes.rows.length, 4);

  const now = new Date();
  // Filter future events (event_date > now)
  const futureEvents = eventsRes.rows.filter(e => new Date(e.event_date) > now);
  assert.strictEqual(futureEvents.length, 3);

  // Check approximate days ahead (30, 45, 60 days)
  const diffDays = futureEvents.map(e => Math.round((new Date(e.event_date) - now) / (1000 * 60 * 60 * 24)));

  // Allow small delta (e.g. 29-30, 44-45, 59-60 due to test execution time)
  assert.ok(diffDays[0] >= 29 && diffDays[0] <= 30);
  assert.ok(diffDays[1] >= 44 && diffDays[1] <= 45);
  assert.ok(diffDays[2] >= 59 && diffDays[2] <= 60);
});

test('seed makes the ADMIN_EMAIL user an administrator', async () => {
  await resetDatabase();
  const boss = await createUser('boss@example.com', 'member', 'Password123!');
  const other = await createUser('other@example.com', 'member', 'Password123!');

  await runSeeds({ demoUsers: false, adminEmail: '  BOSS@Example.com ' });

  const bossRes = await pool.query('SELECT role FROM users WHERE id = $1', [boss.id]);
  assert.strictEqual(bossRes.rows[0].role, 'admin');

  const otherRes = await pool.query('SELECT role FROM users WHERE id = $1', [other.id]);
  assert.strictEqual(otherRes.rows[0].role, 'member');
});

test('AC-49: production seed (demoUsers: false) has 1 club, 4 events, and no demo users', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: false });

  const clubsRes = await pool.query('SELECT * FROM clubs');
  assert.strictEqual(clubsRes.rows.length, 1);
  assert.strictEqual(clubsRes.rows[0].name, 'Coding Club');

  const eventsRes = await pool.query('SELECT * FROM events');
  assert.strictEqual(eventsRes.rows.length, 4);

  const usersRes = await pool.query("SELECT * FROM users WHERE email LIKE '%@example.com'");
  assert.strictEqual(usersRes.rows.length, 0);
});

test('AC-49: development seed creates 3 clubs with descriptions, 3 demo users (admin, organizer, member), and 7 future events', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: true });

  const clubsRes = await pool.query('SELECT * FROM clubs ORDER BY name');
  assert.strictEqual(clubsRes.rows.length, 3);
  assert.strictEqual(clubsRes.rows[0].name, 'Book Club');
  assert.notStrictEqual(clubsRes.rows[0].description, '');
  assert.strictEqual(clubsRes.rows[1].name, 'Chess Club');
  assert.notStrictEqual(clubsRes.rows[1].description, '');
  assert.strictEqual(clubsRes.rows[2].name, 'Coding Club');
  assert.notStrictEqual(clubsRes.rows[2].description, '');

  const usersRes = await pool.query('SELECT role, email FROM users ORDER BY email');
  assert.strictEqual(usersRes.rows.length, 3);
  assert.strictEqual(usersRes.rows[0].email, 'admin@example.com');
  assert.strictEqual(usersRes.rows[0].role, 'admin');
  assert.strictEqual(usersRes.rows[1].email, 'member@example.com');
  assert.strictEqual(usersRes.rows[1].role, 'member');
  assert.strictEqual(usersRes.rows[2].email, 'organizer@example.com');
  assert.strictEqual(usersRes.rows[2].role, 'organizer');

  const orgRes = await pool.query(`
    SELECT c.name, u.email FROM club_organizers co
    JOIN clubs c ON c.id = co.club_id
    JOIN users u ON u.id = co.user_id
  `);
  assert.strictEqual(orgRes.rows.length, 1);
  assert.strictEqual(orgRes.rows[0].name, 'Coding Club');
  assert.strictEqual(orgRes.rows[0].email, 'organizer@example.com');

  const memRes = await pool.query(`
    SELECT c.name, u.email FROM club_members cm
    JOIN clubs c ON c.id = cm.club_id
    JOIN users u ON u.id = cm.user_id
  `);
  assert.strictEqual(memRes.rows.length, 1);
  assert.strictEqual(memRes.rows[0].name, 'Coding Club');
  assert.strictEqual(memRes.rows[0].email, 'member@example.com');

  const eventsRes = await pool.query('SELECT event_date FROM events');
  assert.strictEqual(eventsRes.rows.length, 8); // 3 future + 1 past base + 4 new future events = 7 future + 1 past

  const now = new Date();
  const futureEvents = eventsRes.rows.filter(e => new Date(e.event_date) > now);
  assert.strictEqual(futureEvents.length, 7);
});

test('AC-49: running development seed twice is idempotent', async () => {
  await resetDatabase();
  await runSeeds({ demoUsers: true });

  const c1 = await pool.query('SELECT COUNT(*) FROM clubs');
  const u1 = await pool.query('SELECT COUNT(*) FROM users');
  const e1 = await pool.query('SELECT COUNT(*) FROM events');
  const org1 = await pool.query('SELECT COUNT(*) FROM club_organizers');
  const mem1 = await pool.query('SELECT COUNT(*) FROM club_members');

  await runSeeds({ demoUsers: true });

  const c2 = await pool.query('SELECT COUNT(*) FROM clubs');
  const u2 = await pool.query('SELECT COUNT(*) FROM users');
  const e2 = await pool.query('SELECT COUNT(*) FROM events');
  const org2 = await pool.query('SELECT COUNT(*) FROM club_organizers');
  const mem2 = await pool.query('SELECT COUNT(*) FROM club_members');

  assert.strictEqual(c2.rows[0].count, c1.rows[0].count);
  assert.strictEqual(u2.rows[0].count, u1.rows[0].count);
  assert.strictEqual(e2.rows[0].count, e1.rows[0].count);
  assert.strictEqual(org2.rows[0].count, org1.rows[0].count);
  assert.strictEqual(mem2.rows[0].count, mem1.rows[0].count);
});
