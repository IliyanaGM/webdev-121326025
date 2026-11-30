import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, createEvent, startServer, signIn, closePool } from './helpers.js';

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

test('AC-2: POST /api/events/:id/sign-ups answers 201', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 201);
  const data = await res.json();
  assert.ok(data.signUp);

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, user.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('AC-3: signing up for a full event answers 409', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 1 });
  const user1 = await createUser('user1@example.com', 'member', 'Password123!');
  const user2 = await createUser('user2@example.com', 'member', 'Password123!');
  const cookie1 = await signIn(baseUrl, 'user1@example.com', 'Password123!');
  const cookie2 = await signIn(baseUrl, 'user2@example.com', 'Password123!');

  await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie1 }
  });

  const res = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie2 }
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'EventFull');

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('AC-22: a second sign-up answers 409', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  const res = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'AlreadySignedUp');

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, user.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('AC-20: a missing event id and "abc" answer 404', async () => {
  await resetDatabase();
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const resMissing = await fetch(`${baseUrl}/api/events/999999/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  assert.strictEqual(resMissing.status, 404);
  const dataMissing = await resMissing.json();
  assert.strictEqual(dataMissing.error, 'EventNotFound');

  const resAbc = await fetch(`${baseUrl}/api/events/abc/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  assert.strictEqual(resAbc.status, 404);
  const dataAbc = await resAbc.json();
  assert.strictEqual(dataAbc.error, 'EventNotFound');
});

test('AC-21: a past event answers 409', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: -2, capacity: 5 });
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'EventInPast');
});

test('AC-5: DELETE /api/sign-ups/:id on my own sign-up answers 204 and the row is gone', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const signUpRes = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  const { signUp } = await signUpRes.json();

  const res = await fetch(`${baseUrl}/api/sign-ups/${signUp.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 204);

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(dbRes.rows.length, 0);
});

test('AC-25: a missing sign-up id answers 404', async () => {
  await resetDatabase();
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/sign-ups/999999`, {
    method: 'DELETE',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 404);
  const data = await res.json();
  assert.strictEqual(data.error, 'SignUpNotFound');
});

test('AC-26: cancelling after the event date answers 409', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const signUpRes = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  const { signUp } = await signUpRes.json();

  // Move event date to the past
  await pool.query('UPDATE events SET event_date = NOW() - INTERVAL \'1 day\' WHERE id = $1', [event.id]);

  const res = await fetch(`${baseUrl}/api/sign-ups/${signUp.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'EventInPast');

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('AC-11: two sign-up requests from two users for the last place sent together: one 201, one 409', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 1 });
  const user1 = await createUser('user1@example.com', 'member', 'Password123!');
  const user2 = await createUser('user2@example.com', 'member', 'Password123!');
  const cookie1 = await signIn(baseUrl, 'user1@example.com', 'Password123!');
  const cookie2 = await signIn(baseUrl, 'user2@example.com', 'Password123!');

  const [res1, res2] = await Promise.all([
    fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
      method: 'POST',
      headers: { Cookie: cookie1 }
    }),
    fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
      method: 'POST',
      headers: { Cookie: cookie2 }
    })
  ]);

  const statuses = [res1.status, res2.status].sort();
  assert.deepStrictEqual(statuses, [201, 409]);

  const errorRes = res1.status === 409 ? res1 : res2;
  const errorData = await errorRes.json();
  assert.strictEqual(errorData.error, 'EventFull');

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});
