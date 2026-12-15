import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, createEvent, startServer, signIn, closePool, makeOrganizer, makeMember } from './helpers.js';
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
  await makeMember(user.id, club.id);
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
  await makeMember(user1.id, club.id);
  await makeMember(user2.id, club.id);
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
  await makeMember(user.id, club.id);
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
  await makeMember(user.id, club.id);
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
  await makeMember(user.id, club.id);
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
  await makeMember(user.id, club.id);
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
  await makeMember(user1.id, club.id);
  await makeMember(user2.id, club.id);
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
  await makeMember(userA.id, club.id);
  const cookieA = await signIn(baseUrl, 'usera@example.com', 'Password123!');

  const userB = await createUser('userb@example.com', 'member', 'Password123!');
  await makeMember(userB.id, club.id);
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
  await makeMember(userA.id, club.id);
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

test('GET /api/auth/google when Google is not configured redirects to /login?error=google_unavailable', async () => {
  const appInstance = createApp({ googleClient: { isConfigured: false } });
  const serverInstance = await startServer(appInstance);

  try {
    const res = await fetch(`${serverInstance.baseUrl}/api/auth/google`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    });

    assert.strictEqual(res.status, 302);
    const location = res.headers.get('location');
    assert.strictEqual(location, '/login?error=google_unavailable');
  } finally {
    await serverInstance.close();
  }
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

test('AC-6: org1 POST /api/events with clubId of club1 answers 201, returns event with id and club_id, and adds row in events', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const countBefore = await pool.query('SELECT COUNT(*) FROM events');
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  const res = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'New Event',
      description: 'Desc',
      eventDate,
      place: 'Auditorium',
      capacity: 10
    })
  });

  assert.strictEqual(res.status, 201);
  const data = await res.json();
  assert.ok(data.event);
  assert.ok(data.event.id);
  assert.strictEqual(data.event.club_id, club1.id);

  const countAfter = await pool.query('SELECT COUNT(*) FROM events');
  assert.strictEqual(Number(countAfter.rows[0].count), Number(countBefore.rows[0].count) + 1);
});

test('AC-8: member POST /api/events answers 403 NotClubOrganizer and adds no new row', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const memberUser = await createUser('member@example.com', 'member', 'Password123!');
  const cookieMember = await signIn(baseUrl, 'member@example.com', 'Password123!');

  const countBefore = await pool.query('SELECT COUNT(*) FROM events');
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  const res = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieMember },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'New Event',
      description: 'Desc',
      eventDate,
      place: 'Auditorium',
      capacity: 10
    })
  });

  assert.strictEqual(res.status, 403);
  const data = await res.json();
  assert.strictEqual(data.error, 'NotClubOrganizer');

  const countAfter = await pool.query('SELECT COUNT(*) FROM events');
  assert.strictEqual(Number(countAfter.rows[0].count), Number(countBefore.rows[0].count));
});

test('AC-7: org1 PUT /api/events/:id with a new place answers 200 { event } and updates the place in database', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  const res = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: event.title,
      description: event.description,
      eventDate,
      place: 'Updated Place',
      capacity: event.capacity
    })
  });

  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.event);
  assert.strictEqual(data.event.place, 'Updated Place');

  const dbRes = await pool.query('SELECT * FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbRes.rows[0].place, 'Updated Place');
});

test('AC-9: one member signed up; org1 GET /api/events/:id/sign-ups answers 200 { signUps: [{ name }] } length 1; member answers 403 NotClubOrganizer', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const memberUser = await createUser('member@example.com', 'member', 'Password123!');
  const cookieMember = await signIn(baseUrl, 'member@example.com', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  await pool.query('INSERT INTO sign_ups (user_id, event_id) VALUES ($1, $2)', [memberUser.id, event.id]);

  // org1 GET sign-ups
  const resOrg1 = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(resOrg1.status, 200);
  const dataOrg1 = await resOrg1.json();
  assert.ok(Array.isArray(dataOrg1.signUps));
  assert.strictEqual(dataOrg1.signUps.length, 1);
  assert.strictEqual(dataOrg1.signUps[0].name, memberUser.name);

  // member GET sign-ups -> 403 NotClubOrganizer
  const resMember = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    headers: { Cookie: cookieMember }
  });
  assert.strictEqual(resMember.status, 403);
  const dataMember = await resMember.json();
  assert.strictEqual(dataMember.error, 'NotClubOrganizer');
});

test('AC-30: org1 POST with an empty title answers 422 InvalidEventInput; org1 PUT with capacity 0 answers 422 InvalidEventInput; no new row and capacity unchanged', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const countBefore = await pool.query('SELECT COUNT(*) FROM events');
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  // POST with title '' -> 422
  const resPost = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: '',
      description: 'Desc',
      eventDate,
      place: 'Place',
      capacity: 10
    })
  });
  assert.strictEqual(resPost.status, 422);
  const dataPost = await resPost.json();
  assert.strictEqual(dataPost.error, 'InvalidEventInput');

  const countAfter = await pool.query('SELECT COUNT(*) FROM events');
  assert.strictEqual(Number(countAfter.rows[0].count), Number(countBefore.rows[0].count));

  // Create event for PUT test
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });

  // PUT with capacity 0 -> 422
  const resPut = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: event.title,
      description: event.description,
      eventDate,
      place: event.place,
      capacity: 0
    })
  });
  assert.strictEqual(resPut.status, 422);
  const dataPut = await resPut.json();
  assert.strictEqual(dataPut.error, 'InvalidEventInput');

  const dbRes = await pool.query('SELECT capacity FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbRes.rows[0].capacity, 10);
});

test('AC-31: org2 POST for club1, PUT and GET sign-ups on a club1 event answers 403 NotClubOrganizer; no new row, place unchanged', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org2User = await createUser('org2@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org2User.id, club2.id);
  const cookieOrg2 = await signIn(baseUrl, 'org2@example.com', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();
  const countBefore = await pool.query('SELECT COUNT(*) FROM events');

  // 1. org2 POST for club1 -> 403 NotClubOrganizer
  const resPost = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg2 },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'Org2 Event',
      description: 'Desc',
      eventDate,
      place: 'Place',
      capacity: 10
    })
  });
  assert.strictEqual(resPost.status, 403);
  const dataPost = await resPost.json();
  assert.strictEqual(dataPost.error, 'NotClubOrganizer');

  const countAfter = await pool.query('SELECT COUNT(*) FROM events');
  assert.strictEqual(Number(countAfter.rows[0].count), Number(countBefore.rows[0].count));

  // 2. org2 PUT on club1 event -> 403 NotClubOrganizer
  const resPut = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg2 },
    body: JSON.stringify({
      clubId: club1.id,
      title: event.title,
      description: event.description,
      eventDate,
      place: 'Changed Place',
      capacity: event.capacity
    })
  });
  assert.strictEqual(resPut.status, 403);
  const dataPut = await resPut.json();
  assert.strictEqual(dataPut.error, 'NotClubOrganizer');

  let dbEvent = await pool.query('SELECT place FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbEvent.rows[0].place, event.place);

  // 3. org2 GET sign-ups on club1 event -> 403 NotClubOrganizer
  const resGet = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    headers: { Cookie: cookieOrg2 }
  });
  assert.strictEqual(resGet.status, 403);
  const dataGet = await resGet.json();
  assert.strictEqual(dataGet.error, 'NotClubOrganizer');
});

test('AC-32: org1 PUT and GET sign-ups for id 999999 and for "abc" answers 404 with error EventNotFound', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  // PUT id 999999
  const resPut99 = await fetch(`${baseUrl}/api/events/999999`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'Title',
      description: 'Desc',
      eventDate,
      place: 'Place',
      capacity: 10
    })
  });
  assert.strictEqual(resPut99.status, 404);
  const dataPut99 = await resPut99.json();
  assert.strictEqual(dataPut99.error, 'EventNotFound');

  // GET sign-ups id 999999
  const resGet99 = await fetch(`${baseUrl}/api/events/999999/sign-ups`, {
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(resGet99.status, 404);
  const dataGet99 = await resGet99.json();
  assert.strictEqual(dataGet99.error, 'EventNotFound');

  // PUT id "abc"
  const resPutAbc = await fetch(`${baseUrl}/api/events/abc`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'Title',
      description: 'Desc',
      eventDate,
      place: 'Place',
      capacity: 10
    })
  });
  assert.strictEqual(resPutAbc.status, 404);
  const dataPutAbc = await resPutAbc.json();
  assert.strictEqual(dataPutAbc.error, 'EventNotFound');

  // GET sign-ups id "abc"
  const resGetAbc = await fetch(`${baseUrl}/api/events/abc/sign-ups`, {
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(resGetAbc.status, 404);
  const dataGetAbc = await resGetAbc.json();
  assert.strictEqual(dataGetAbc.error, 'EventNotFound');
});

test('AC-33: event capacity 5, two members signed up; org1 PUT with capacity 1 -> 409 CapacityBelowSignUps; capacity still 5', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const member1 = await createUser('m1@example.com', 'member', 'Password123!');
  const member2 = await createUser('m2@example.com', 'member', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  await pool.query('INSERT INTO sign_ups (user_id, event_id) VALUES ($1, $2), ($3, $4)', [member1.id, event.id, member2.id, event.id]);

  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();
  const res = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: event.title,
      description: event.description,
      eventDate,
      place: event.place,
      capacity: 1
    })
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'CapacityBelowSignUps');

  const dbRes = await pool.query('SELECT capacity FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbRes.rows[0].capacity, 5);
});

test('AC-34: event 2 days in the past; org1 PUT with valid data -> 409 EventInPast; row does not change', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: -2, capacity: 5 });
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();

  const res = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOrg1 },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'New Title',
      description: event.description,
      eventDate,
      place: event.place,
      capacity: event.capacity
    })
  });

  assert.strictEqual(res.status, 409);
  const data = await res.json();
  assert.strictEqual(data.error, 'EventInPast');

  const dbRes = await pool.query('SELECT title FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbRes.rows[0].title, event.title);
});

test('AC-35: no cookie: POST, PUT and GET sign-ups -> all 401; no new row, place unchanged', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  const eventDate = new Date(Date.now() + 86400000 * 5).toISOString();
  const countBefore = await pool.query('SELECT COUNT(*) FROM events');

  // 1. POST without cookie -> 401
  const resPost = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clubId: club1.id,
      title: 'Title',
      description: 'Desc',
      eventDate,
      place: 'Place',
      capacity: 10
    })
  });
  assert.strictEqual(resPost.status, 401);

  const countAfter = await pool.query('SELECT COUNT(*) FROM events');
  assert.strictEqual(Number(countAfter.rows[0].count), Number(countBefore.rows[0].count));

  // 2. PUT without cookie -> 401
  const resPut = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clubId: club1.id,
      title: event.title,
      description: event.description,
      eventDate,
      place: 'Changed Place',
      capacity: event.capacity
    })
  });
  assert.strictEqual(resPut.status, 401);

  let dbEvent = await pool.query('SELECT place FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbEvent.rows[0].place, event.place);

  // 3. GET sign-ups without cookie -> 401
  const resGet = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`);
  assert.strictEqual(resGet.status, 401);
});

test('AC-9: GET /api/events/:id as organizer (200 canManage true), member (200 canManage false), 999999 (404 EventNotFound), no cookie (401)', async () => {
  await resetDatabase();
  const club = await createClub('Club Test');
  const org = await createUser('orgac9@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org.id, club.id);
  const member = await createUser('memac9@example.com', 'member', 'Password123!');
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 10 });

  const { baseUrl, close } = await startServer();
  try {
    const orgCookie = await signIn(baseUrl, 'orgac9@example.com', 'Password123!');
    const memCookie = await signIn(baseUrl, 'memAC9@example.com', 'Password123!');

    // As organizer -> 200 { event, canManage: true }
    const resOrg = await fetch(`${baseUrl}/api/events/${event.id}`, {
      headers: { Cookie: orgCookie }
    });
    assert.strictEqual(resOrg.status, 200);
    const dataOrg = await resOrg.json();
    assert.strictEqual(dataOrg.canManage, true);
    assert.strictEqual(dataOrg.event.id, event.id);
    assert.strictEqual(typeof dataOrg.event.signUpCount, 'number');
    assert.strictEqual(typeof dataOrg.event.freePlaces, 'number');

    // As member -> 200 with canManage false
    const resMem = await fetch(`${baseUrl}/api/events/${event.id}`, {
      headers: { Cookie: memCookie }
    });
    assert.strictEqual(resMem.status, 200);
    const dataMem = await resMem.json();
    assert.strictEqual(dataMem.canManage, false);
    assert.strictEqual(dataMem.event.id, event.id);

    // id 999999 -> 404 EventNotFound
    const res404 = await fetch(`${baseUrl}/api/events/999999`, {
      headers: { Cookie: orgCookie }
    });
    assert.strictEqual(res404.status, 404);
    const data404 = await res404.json();
    assert.strictEqual(data404.error, 'EventNotFound');

    // no cookie -> 401
    const res401 = await fetch(`${baseUrl}/api/events/${event.id}`);
    assert.strictEqual(res401.status, 401);
  } finally {
    await close();
  }
});

test('AC-9: GET /api/me/clubs as organizer (200 clubs with their club only), member (200 clubs []), no cookie (401)', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org = await createUser('orgclubs@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org.id, club1.id);
  const member = await createUser('memclubs@example.com', 'member', 'Password123!');

  const { baseUrl, close } = await startServer();
  try {
    const orgCookie = await signIn(baseUrl, 'orgClubs@example.com', 'Password123!');
    const memCookie = await signIn(baseUrl, 'memClubs@example.com', 'Password123!');

    // As organizer -> 200 { clubs: [{ id, name }] } with their club only
    const resOrg = await fetch(`${baseUrl}/api/me/clubs`, {
      headers: { Cookie: orgCookie }
    });
    assert.strictEqual(resOrg.status, 200);
    const dataOrg = await resOrg.json();
    assert.deepStrictEqual(dataOrg.clubs, [{ id: club1.id, name: club1.name }]);

    // As member -> 200 { clubs: [] }
    const resMem = await fetch(`${baseUrl}/api/me/clubs`, {
      headers: { Cookie: memCookie }
    });
    assert.strictEqual(resMem.status, 200);
    const dataMem = await resMem.json();
    assert.deepStrictEqual(dataMem.clubs, []);

    // no cookie -> 401
    const res401 = await fetch(`${baseUrl}/api/me/clubs`);
    assert.strictEqual(res401.status, 401);
  } finally {
    await close();
  }
});

test('AC-36: org1 POST /api/events/:id/sign-ups on a club1 event -> 403 with data.error OrganizerCannotSignUp, and no row in sign_ups for org1; org2 POST on the same event -> 201', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1 = await createUser('org1@example.com', 'organizer', 'Password123!');
  const org2 = await createUser('org2@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org1.id, club1.id);
  await makeOrganizer(org2.id, club2.id);
  await makeMember(org2.id, club1.id);

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');
  const cookieOrg2 = await signIn(baseUrl, 'org2@example.com', 'Password123!');

  const res1 = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(res1.status, 403);
  const data1 = await res1.json();
  assert.strictEqual(data1.error, 'OrganizerCannotSignUp');

  const dbRes1 = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, org1.id]);
  assert.strictEqual(dbRes1.rows.length, 0);

  const res2 = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookieOrg2 }
  });
  assert.strictEqual(res2.status, 201);

  const dbRes2 = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, org2.id]);
  assert.strictEqual(dbRes2.rows.length, 1);
});

test('AC-12: with process.env.GEMINI_API_KEY set to \'\' (restore in finally), the organizer\'s POST /api/events/describe answers 200 with suggestion null and the fallback message, and the number of rows in events does not change; a member gets 403 NotClubOrganizer; no cookie gets 401', async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const org1 = await createUser('org1@example.com', 'organizer', 'Password123!');
  const member = await createUser('member@example.com', 'member', 'Password123!');
  await makeOrganizer(org1.id, club1.id);
  const eventData = {
    clubId: club1.id,
    title: 'New Event',
    eventDate: new Date(Date.now() + 5 * 86400000).toISOString(),
    place: 'Main Hall',
    notes: 'Some notes'
  };

  const initialEventsCount = await pool.query('SELECT COUNT(*)::int AS n FROM events').then(res => res.rows[0].n);

  // 1. No cookie gets 401
  const resNoAuth = await fetch(`${baseUrl}/api/events/describe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(eventData)
  });
  assert.strictEqual(resNoAuth.status, 401);

  // 2. Member gets 403 NotClubOrganizer
  const memberCookie = await signIn(baseUrl, 'member@example.com', 'Password123!');
  const resMember = await fetch(`${baseUrl}/api/events/describe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': memberCookie
    },
    body: JSON.stringify(eventData)
  });
  assert.strictEqual(resMember.status, 403);
  const memberJson = await resMember.json();
  assert.strictEqual(memberJson.error, 'NotClubOrganizer');

  // 3. Organizer with empty GEMINI_API_KEY gets 200 with suggestion null and fallback message, events count unchanged
  const orgCookie = await signIn(baseUrl, 'org1@example.com', 'Password123!');
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const resOrg = await fetch(`${baseUrl}/api/events/describe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': orgCookie
      },
      body: JSON.stringify(eventData)
    });
    assert.strictEqual(resOrg.status, 200);
    const json = await resOrg.json();
    assert.deepStrictEqual(json, {
      suggestion: null,
      message: 'No suggestion right now, please write the description yourself'
    });

    const finalEventsCount = await pool.query('SELECT COUNT(*)::int AS n FROM events').then(res => res.rows[0].n);
    assert.strictEqual(finalEventsCount, initialEventsCount);
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('POST /api/auth/login with empty JSON body answers 401', async () => {
  await resetDatabase();
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.strictEqual(res.status, 401);
});

test('GET /api/auth/me signed in returns 200 with user email and no password_hash, no cookie returns 401', async () => {
  await resetDatabase();
  await createUser('me@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'me@example.com', 'Password123!');

  const resNoCookie = await fetch(`${baseUrl}/api/auth/me`);
  assert.strictEqual(resNoCookie.status, 401);

  const res = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookie }
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.user);
  assert.strictEqual(data.user.email, 'me@example.com');
  assert.strictEqual(data.user.password_hash, undefined);
  assert.ok(!('password_hash' in data.user));
});

test('POST /api/auth/register without email answers 422 InvalidEmail', async () => {
  await resetDatabase();
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'Password123!' })
  });
  assert.strictEqual(res.status, 422);
  const data = await res.json();
  assert.strictEqual(data.error, 'InvalidEmail');
});

test('POST /api/events/describe by organizer without clubId answers 422 InvalidEventInput', async () => {
  await resetDatabase();
  const club = await createClub();
  const org = await createUser('org@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org.id, club.id);
  const cookie = await signIn(baseUrl, 'org@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/events/describe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({ title: 'Event', eventDate: new Date(Date.now() + 86400000).toISOString(), place: 'Here' })
  });
  assert.strictEqual(res.status, 422);
  const data = await res.json();
  assert.strictEqual(data.error, 'InvalidEventInput');
});

test('GET /api/events returns isOrganizer true for organizer and false for member', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const organizer = await createUser('org@example.com', 'organizer', 'Password123!');
  const member = await createUser('mem@example.com', 'member', 'Password123!');
  await makeOrganizer(organizer.id, club.id);

  const orgCookie = await signIn(baseUrl, 'org@example.com', 'Password123!');
  const memCookie = await signIn(baseUrl, 'mem@example.com', 'Password123!');

  const resOrg = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: orgCookie }
  });
  assert.strictEqual(resOrg.status, 200);
  const dataOrg = await resOrg.json();
  const evOrg = dataOrg.events.find(e => e.id === event.id);
  assert.strictEqual(evOrg.isOrganizer, true);

  const resMem = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: memCookie }
  });
  assert.strictEqual(resMem.status, 200);
  const dataMem = await resMem.json();
  const evMem = dataMem.events.find(e => e.id === event.id);
  assert.strictEqual(evMem.isOrganizer, false);
});

async function adminSetup() {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin', 'Password123!');
  const cookie = await signIn(baseUrl, 'admin@example.com', 'Password123!');
  return { admin, cookie };
}

test('AC-37: admin creates a club and sees it in the list', async () => {
  const { cookie } = await adminSetup();

  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });
  assert.strictEqual(resCreate.status, 201);
  const createdClub = await resCreate.json();
  assert.ok(createdClub.id);
  assert.strictEqual(createdClub.name, 'Chess Club');

  const resList = await fetch(`${baseUrl}/api/admin/clubs`, {
    headers: { 'Cookie': cookie }
  });
  assert.strictEqual(resList.status, 200);
  const listData = await resList.json();
  assert.strictEqual(listData.clubs.length, 1);
  assert.strictEqual(listData.clubs[0].id, createdClub.id);
  assert.strictEqual(listData.clubs[0].name, 'Chess Club');
  assert.deepStrictEqual(listData.clubs[0].organizers, []);
});

test('AC-38: empty or duplicate club name is refused', async () => {
  const { cookie } = await adminSetup();

  await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });

  const resEmpty = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '' })
  });
  assert.strictEqual(resEmpty.status, 422);
  const dataEmpty = await resEmpty.json();
  assert.strictEqual(dataEmpty.error, 'InvalidClubInput');

  const resDup = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });
  assert.strictEqual(resDup.status, 409);
  const dataDup = await resDup.json();
  assert.strictEqual(dataDup.error, 'ClubNameTaken');
});

test('AC-39: admin adds an organizer by e-mail', async () => {
  const { cookie } = await adminSetup();
  const targetUser = await createUser('target@example.com', 'member', 'Password123!');

  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });
  const createdClub = await resCreate.json();

  const resOrgAdd = await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'target@example.com' })
  });
  assert.strictEqual(resOrgAdd.status, 201);

  const resListOrg = await fetch(`${baseUrl}/api/admin/clubs`, {
    headers: { 'Cookie': cookie }
  });
  const listOrgData = await resListOrg.json();
  assert.strictEqual(listOrgData.clubs[0].organizers.length, 1);
  assert.strictEqual(listOrgData.clubs[0].organizers[0].id, targetUser.id);
  assert.strictEqual(listOrgData.clubs[0].organizers[0].email, 'target@example.com');
});

test('AC-40: unknown e-mail, second add and unknown club are refused', async () => {
  const { cookie } = await adminSetup();
  const targetUser = await createUser('target@example.com', 'member', 'Password123!');

  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });
  const createdClub = await resCreate.json();

  await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'target@example.com' })
  });

  const resUnknown = await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'unknown@example.com' })
  });
  assert.strictEqual(resUnknown.status, 404);
  const dataUnknown = await resUnknown.json();
  assert.strictEqual(dataUnknown.error, 'UserNotFound');

  const resTwice = await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'target@example.com' })
  });
  assert.strictEqual(resTwice.status, 409);
  const dataTwice = await resTwice.json();
  assert.strictEqual(dataTwice.error, 'AlreadyOrganizer');

  const resBadClub = await fetch(`${baseUrl}/api/admin/clubs/999999/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'target@example.com' })
  });
  assert.strictEqual(resBadClub.status, 404);
  const dataBadClub = await resBadClub.json();
  assert.strictEqual(dataBadClub.error, 'ClubNotFound');
});

test('AC-41: admin removes an organizer', async () => {
  const { cookie } = await adminSetup();
  const targetUser = await createUser('target@example.com', 'member', 'Password123!');

  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club' })
  });
  const createdClub = await resCreate.json();

  await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'target@example.com' })
  });

  const resDel = await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers/${targetUser.id}`, {
    method: 'DELETE',
    headers: { 'Cookie': cookie }
  });
  assert.strictEqual(resDel.status, 204);

  const resDelAgain = await fetch(`${baseUrl}/api/admin/clubs/${createdClub.id}/organizers/${targetUser.id}`, {
    method: 'DELETE',
    headers: { 'Cookie': cookie }
  });
  assert.strictEqual(resDelAgain.status, 404);
  const dataDelAgain = await resDelAgain.json();
  assert.strictEqual(dataDelAgain.error, 'OrganizerNotFound');
});

test('AC-42: member gets 403 and visitor 401 on all admin routes', async () => {
  await resetDatabase();
  const member = await createUser('member@example.com', 'member', 'Password123!');
  const memberCookie = await signIn(baseUrl, 'member@example.com', 'Password123!');

  const routes = [
    { method: 'GET', url: '/api/admin/clubs' },
    { method: 'POST', url: '/api/admin/clubs', body: { name: 'Test' } },
    { method: 'POST', url: '/api/admin/clubs/1/organizers', body: { email: 'target@example.com' } },
    { method: 'DELETE', url: '/api/admin/clubs/1/organizers/1' }
  ];

  for (const r of routes) {
    const resNoCookie = await fetch(`${baseUrl}${r.url}`, {
      method: r.method,
      headers: r.body ? { 'Content-Type': 'application/json' } : {},
      body: r.body ? JSON.stringify(r.body) : undefined
    });
    assert.strictEqual(resNoCookie.status, 401);

    const resMember = await fetch(`${baseUrl}${r.url}`, {
      method: r.method,
      headers: {
        'Cookie': memberCookie,
        ...(r.body ? { 'Content-Type': 'application/json' } : {})
      },
      body: r.body ? JSON.stringify(r.body) : undefined
    });
    assert.strictEqual(resMember.status, 403);
    const dataMember = await resMember.json();
    assert.strictEqual(dataMember.error, 'NotAdmin');
  }
});

test("AC-42: /api/auth/me tells the page the user is an admin", async () => {
  await resetDatabase();
  await createUser('admin@example.com', 'admin', 'Password123!');
  const { baseUrl, close } = await startServer();
  try {
    const adminCookie = await signIn(baseUrl, 'admin@example.com', 'Password123!');
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: adminCookie }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'admin');
  } finally {
    await close();
  }
});

test("AC-44: admin creates a club with a description", async () => {
  const { cookie } = await adminSetup();

  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Chess Club', description: 'Weekly games' })
  });
  assert.strictEqual(resCreate.status, 201);
  const createdClub = await resCreate.json();
  assert.strictEqual(createdClub.description, 'Weekly games');

  const resList = await fetch(`${baseUrl}/api/admin/clubs`, {
    headers: { 'Cookie': cookie }
  });
  assert.strictEqual(resList.status, 200);
  const listData = await resList.json();
  assert.strictEqual(listData.clubs[0].description, 'Weekly games');
});

test("AC-45: DELETE /api/events/:id", async () => {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const org1User = await createUser('org1@example.com', 'organizer', 'Password123!');
  const memberUser = await createUser('member@example.com', 'member', 'Password123!');
  await makeOrganizer(org1User.id, club1.id);
  const cookieOrg1 = await signIn(baseUrl, 'org1@example.com', 'Password123!');
  const cookieMember = await signIn(baseUrl, 'member@example.com', 'Password123!');

  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });

  // Member 403 NotClubOrganizer
  const resMember = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookieMember }
  });
  assert.strictEqual(resMember.status, 403);
  const dataMember = await resMember.json();
  assert.strictEqual(dataMember.error, 'NotClubOrganizer');

  // No cookie 401
  const resNoCookie = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'DELETE'
  });
  assert.strictEqual(resNoCookie.status, 401);

  // Organizer 204
  const resOrg = await fetch(`${baseUrl}/api/events/${event.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(resOrg.status, 204);

  // Then GET /api/events/:id 404
  const resGet = await fetch(`${baseUrl}/api/events/${event.id}`, {
    headers: { Cookie: cookieOrg1 }
  });
  assert.strictEqual(resGet.status, 404);
});

test('AC-47: POST /api/clubs/join (201, 404 InvalidJoinCode, 409 AlreadyMember, 401 no cookie)', async () => {
  await resetDatabase();
  const club = await createClub('Coding Club');
  await pool.query("UPDATE clubs SET join_code = 'ABCD1234' WHERE id = $1", [club.id]);
  const user = await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  // No cookie 401
  const resNoCookie = await fetch(`${baseUrl}/api/clubs/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'ABCD1234' })
  });
  assert.strictEqual(resNoCookie.status, 401);

  // Unknown code 404 InvalidJoinCode
  const resUnknown = await fetch(`${baseUrl}/api/clubs/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ code: 'UNKNOWN99' })
  });
  assert.strictEqual(resUnknown.status, 404);
  const dataUnknown = await resUnknown.json();
  assert.strictEqual(dataUnknown.error, 'InvalidJoinCode');

  // Success 201 with trimmed lowercase code
  const resSuccess = await fetch(`${baseUrl}/api/clubs/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ code: '  abcd1234 ' })
  });
  assert.strictEqual(resSuccess.status, 201);
  const dataSuccess = await resSuccess.json();
  assert.strictEqual(dataSuccess.name, 'Coding Club');

  // Joining twice 409 AlreadyMember
  const resTwice = await fetch(`${baseUrl}/api/clubs/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ code: 'ABCD1234' })
  });
  assert.strictEqual(resTwice.status, 409);
  const dataTwice = await resTwice.json();
  assert.strictEqual(dataTwice.error, 'AlreadyMember');
});

test('AC-48: sign-up by a non-member answers 403 NotClubMember', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  await createUser('user@example.com', 'member', 'Password123!');
  const cookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const res = await fetch(`${baseUrl}/api/events/${event.id}/sign-ups`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  assert.strictEqual(res.status, 403);
  const data = await res.json();
  assert.strictEqual(data.error, 'NotClubMember');
});

test('AC-50: admin updates a club via PATCH /api/admin/clubs/:id answers 200 with updated club', async () => {
  const { cookie } = await adminSetup();
  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Original Club', description: 'Original Desc' })
  });
  const created = await resCreate.json();

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${created.id}`, {
    method: 'PATCH',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Updated Club', description: 'Updated Desc' })
  });
  assert.strictEqual(resUpdate.status, 200);
  const updated = await resUpdate.json();
  assert.strictEqual(updated.name, 'Updated Club');
  assert.strictEqual(updated.description, 'Updated Desc');
  assert.strictEqual(updated.joinCode, created.joinCode);
});

test('AC-50: admin updating club with duplicate name answers 409', async () => {
  const { cookie } = await adminSetup();
  await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A' })
  });
  const resCreateB = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club B' })
  });
  const clubB = await resCreateB.json();

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${clubB.id}`, {
    method: 'PATCH',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A', description: 'Desc' })
  });
  assert.strictEqual(resUpdate.status, 409);
  const data = await resUpdate.json();
  assert.strictEqual(data.error, 'ClubNameTaken');
});

test('AC-50: admin updating unknown club answers 404', async () => {
  const { cookie } = await adminSetup();
  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/999999`, {
    method: 'PATCH',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Name', description: 'Desc' })
  });
  assert.strictEqual(resUpdate.status, 404);
  const data = await resUpdate.json();
  assert.strictEqual(data.error, 'ClubNotFound');
});

test('AC-50: admin updating club with empty name answers 422', async () => {
  const { cookie } = await adminSetup();
  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A' })
  });
  const club = await resCreate.json();

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${club.id}`, {
    method: 'PATCH',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '', description: 'Desc' })
  });
  assert.strictEqual(resUpdate.status, 422);
  const data = await resUpdate.json();
  assert.strictEqual(data.error, 'InvalidClubInput');
});

test('AC-50: admin updating club with description over 500 characters answers 422', async () => {
  const { cookie } = await adminSetup();
  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A' })
  });
  const club = await resCreate.json();

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${club.id}`, {
    method: 'PATCH',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A', description: 'a'.repeat(501) })
  });
  assert.strictEqual(resUpdate.status, 422);
  const data = await resUpdate.json();
  assert.strictEqual(data.error, 'InvalidClubInput');
});

test('AC-50: member gets 403 on PATCH /api/admin/clubs/:id', async () => {
  await resetDatabase();
  await createUser('admin@example.com', 'admin', 'Password123!');
  const adminCookie = await signIn(baseUrl, 'admin@example.com', 'Password123!');
  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': adminCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A' })
  });
  const club = await resCreate.json();

  await createUser('user@example.com', 'member', 'Password123!');
  const memberCookie = await signIn(baseUrl, 'user@example.com', 'Password123!');

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${club.id}`, {
    method: 'PATCH',
    headers: { 'Cookie': memberCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'New Name', description: 'Desc' })
  });
  assert.strictEqual(resUpdate.status, 403);
  const data = await resUpdate.json();
  assert.strictEqual(data.error, 'NotAdmin');
});

test('AC-50: visitor gets 401 on PATCH /api/admin/clubs/:id', async () => {
  await resetDatabase();
  await createUser('admin@example.com', 'admin', 'Password123!');
  const adminCookie = await signIn(baseUrl, 'admin@example.com', 'Password123!');
  const resCreate = await fetch(`${baseUrl}/api/admin/clubs`, {
    method: 'POST',
    headers: { 'Cookie': adminCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Club A' })
  });
  const club = await resCreate.json();

  const resUpdate = await fetch(`${baseUrl}/api/admin/clubs/${club.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'New Name', description: 'Desc' })
  });
  assert.strictEqual(resUpdate.status, 401);
});
