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
