import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, createEvent, startServer, signIn, closePool } from './helpers.js';
import { createApp } from '../src/app.js';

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

test('AC-23: user B (member) or organizer trying to delete user A sign-up answers 403 NotOwner and row stays', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });

  const userA = await createUser('usera@example.com', 'member', 'Password123!');
  const cookieA = await signIn(baseUrl, 'usera@example.com', 'Password123!');

  const userB = await createUser('userb@example.com', 'member', 'Password123!');
  const cookieB = await signIn(baseUrl, 'userb@example.com', 'Password123!');

  const organizer = await createUser('org@example.com', 'organizer', 'Password123!');
  const cookieOrg = await signIn(baseUrl, 'org@example.com', 'Password123!');

  const signUpRes = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookieA }
  });
  const { signUp } = await signUpRes.json();

  // Member B tries to delete A's sign up
  const resB = await fetch(`${baseUrl}/api/sign-ups/${signUp.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookieB }
  });
  assert.strictEqual(resB.status, 403);
  const dataB = await resB.json();
  assert.strictEqual(dataB.error, 'NotOwner');

  // Organizer tries to delete A's sign up
  const resOrg = await fetch(`${baseUrl}/api/sign-ups/${signUp.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookieOrg }
  });
  assert.strictEqual(resOrg.status, 403);
  const dataOrg = await resOrg.json();
  assert.strictEqual(dataOrg.error, 'NotOwner');

  const dbRes = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('AC-24: without any cookie, POST /api/events/:id/sign-ups gets 401 and DELETE /api/sign-ups/:id gets 401 and row stays', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const userA = await createUser('usera@example.com', 'member', 'Password123!');
  const cookieA = await signIn(baseUrl, 'usera@example.com', 'Password123!');

  const signUpRes = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookieA }
  });
  const { signUp } = await signUpRes.json();

  // POST without cookie
  const postRes = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST'
  });
  assert.strictEqual(postRes.status, 401);

  const dbRes1 = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(dbRes1.rows.length, 1); // only userA's sign up

  // DELETE without cookie
  const deleteRes = await fetch(`${baseUrl}/api/sign-ups/${signUp.id}`, {
    method: 'DELETE'
  });
  assert.strictEqual(deleteRes.status, 401);

  const dbRes2 = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(dbRes2.rows.length, 1);
});

test('AC-18: POST /api/auth/register answers 201, sets session cookie, and allows GET /api/events; duplicate answers 409 EmailAlreadyExists', async () => {
  await resetDatabase();

  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'newuser@example.com', password: 'Password123!' })
  });

  assert.strictEqual(res.status, 201);
  const data = await res.json();
  assert.ok(data.user);

  const cookie = res.headers.get('set-cookie');
  assert.ok(cookie);

  const eventsRes = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: cookie }
  });
  assert.strictEqual(eventsRes.status, 200);

  const resDuplicate = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'newuser@example.com', password: 'Password123!' })
  });

  assert.strictEqual(resDuplicate.status, 409);
  const dupData = await resDuplicate.json();
  assert.strictEqual(dupData.error, 'EmailAlreadyExists');
});

test('AC-27: POST /api/auth/register with invalid email or short password answers 422 and adds no row', async () => {
  await resetDatabase();

  const resEmail = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bademail', password: 'Password123!' })
  });
  assert.strictEqual(resEmail.status, 422);
  const dataEmail = await resEmail.json();
  assert.strictEqual(dataEmail.error, 'InvalidEmail');

  const resPassword = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'valid@example.com', password: 'Pass123' })
  });
  assert.strictEqual(resPassword.status, 422);
  const dataPassword = await resPassword.json();
  assert.strictEqual(dataPassword.error, 'WeakPassword');

  const dbRes = await pool.query('SELECT * FROM users');
  assert.strictEqual(dbRes.rows.length, 0);
});

test('GET /api/auth/google answers 302 and sets session cookie', async () => {
  const fakeGoogleClient = {
    buildAuthUrl(state) { return 'https://google.test/auth?state=' + state; }
  };
  const appInstance = createApp({ googleClient: fakeGoogleClient });
  const serverInstance = await startServer(appInstance);
  
  try {
    const res = await fetch(`${serverInstance.baseUrl}/api/auth/google`, {
      redirect: 'manual'
    });

    assert.strictEqual(res.status, 302);
    const location = res.headers.get('location');
    assert.ok(location.startsWith('https://google.test/auth?state='));
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie);
  } finally {
    await serverInstance.close();
  }
});

test('AC-28: Google callback with wrong state answers 302 to /login?error=state', async () => {
  await resetDatabase();
  const fakeGoogleClient = {
    buildAuthUrl(state) { return 'https://google.test/auth?state=' + state; }
  };
  const appInstance = createApp({ googleClient: fakeGoogleClient });
  const serverInstance = await startServer(appInstance);
  
  try {
    // 1. Get the session cookie from the first call
    const res1 = await fetch(`${serverInstance.baseUrl}/api/auth/google`, {
      redirect: 'manual'
    });
    const cookie = res1.headers.get('set-cookie');

    // 2. Call callback with wrong state
    const res2 = await fetch(`${serverInstance.baseUrl}/api/auth/google/callback?code=x&state=wrong`, {
      headers: { Cookie: cookie },
      redirect: 'manual'
    });

    assert.strictEqual(res2.status, 302);
    assert.strictEqual(res2.headers.get('location'), '/login?error=state');

    const dbRes = await pool.query('SELECT COUNT(*) FROM users');
    assert.strictEqual(parseInt(dbRes.rows[0].count, 10), 0);
  } finally {
    await serverInstance.close();
  }
});

test('AC-19: new user registration via Google Sign-In', async () => {
  await resetDatabase();
  const fakeGoogleClient = {
    buildAuthUrl(state) { return 'https://google.test/auth?state=' + state; },
    async getProfile(code) {
      return { sub: 'google-new-user', email: 'newgoogle@example.com', emailVerified: true, name: 'New Google User' };
    }
  };
  const appInstance = createApp({ googleClient: fakeGoogleClient });
  const serverInstance = await startServer(appInstance);

  try {
    // 1. Start flow to get state and cookie
    const res1 = await fetch(`${serverInstance.baseUrl}/api/auth/google`, { redirect: 'manual' });
    const location = res1.headers.get('location');
    const state = new URL(location).searchParams.get('state');
    const cookie1 = res1.headers.get('set-cookie');

    // 2. Callback with that state and cookie
    const res2 = await fetch(`${serverInstance.baseUrl}/api/auth/google/callback?code=x&state=${state}`, {
      headers: { Cookie: cookie1 },
      redirect: 'manual'
    });

    assert.strictEqual(res2.status, 302);
    assert.strictEqual(res2.headers.get('location'), '/events');
    const cookie2 = res2.headers.get('set-cookie');
    assert.ok(cookie2);
    assert.notStrictEqual(cookie1, cookie2);

    // 3. Verify access with new cookie
    const res3 = await fetch(`${serverInstance.baseUrl}/api/events`, {
      headers: { Cookie: cookie2 }
    });
    assert.strictEqual(res3.status, 200);

    // 4. Verify database row
    const dbRes = await pool.query('SELECT * FROM users WHERE google_id = $1', ['google-new-user']);
    assert.strictEqual(dbRes.rows.length, 1);
    assert.strictEqual(dbRes.rows[0].email, 'newgoogle@example.com');
    assert.strictEqual(dbRes.rows[0].password_hash, null);
  } finally {
    await serverInstance.close();
  }
});

test('AC-29: Google callback with unverified email belonging to existing account redirects to /login?error=use_password', async () => {
  await resetDatabase();
  // Existing user with password
  await createUser('alice@example.com', 'member', 'Password123!');

  const fakeGoogleClient = {
    buildAuthUrl(state) { return 'https://google.test/auth?state=' + state; },
    async getProfile(code) {
      return { sub: 'google-sub-unverified', email: 'alice@example.com', emailVerified: false, name: 'Alice' };
    }
  };
  const appInstance = createApp({ googleClient: fakeGoogleClient });
  const serverInstance = await startServer(appInstance);

  try {
    const res1 = await fetch(`${serverInstance.baseUrl}/api/auth/google`, { redirect: 'manual' });
    const state = new URL(res1.headers.get('location')).searchParams.get('state');
    const cookie = res1.headers.get('set-cookie');

    const res2 = await fetch(`${serverInstance.baseUrl}/api/auth/google/callback?code=x&state=${state}`, {
      headers: { Cookie: cookie },
      redirect: 'manual'
    });

    assert.strictEqual(res2.status, 302);
    assert.strictEqual(res2.headers.get('location'), '/login?error=use_password');

    const dbRes = await pool.query('SELECT google_id FROM users WHERE email = $1', ['alice@example.com']);
    assert.strictEqual(dbRes.rows[0].google_id, null);
  } finally {
    await serverInstance.close();
  }
});
