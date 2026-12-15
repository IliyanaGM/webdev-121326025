import test, { mock } from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, closePool, createClub, createEvent, makeMember } from './helpers.js';
import * as authService from '../src/services/authService.js';
import * as eventService from '../src/services/eventService.js';
import { createGoogleClient } from '../src/services/googleClient.js';
import { EmailAlreadyExists, InvalidEmail, WeakPassword, UnverifiedEmailTaken, GoogleAuthError } from '../src/services/errors.js';

test.before(async () => {
  await resetDatabase();
});

test.after(async () => {
  await closePool();
});

test('AC-18: registerUser creates a user with bcrypt hash and default name', async () => {
  await resetDatabase();
  const user = await authService.registerUser({ email: 'alice@example.com', password: 'Password123!' });
  assert.ok(user);
  assert.strictEqual(user.email, 'alice@example.com');
  assert.strictEqual(user.name, 'alice');

  const dbRes = await pool.query('SELECT * FROM users WHERE email = $1', ['alice@example.com']);
  assert.strictEqual(dbRes.rows.length, 1);
  const dbUser = dbRes.rows[0];
  assert.ok(dbUser.password_hash.startsWith('$2'));
  assert.notStrictEqual(dbUser.password_hash, 'Password123!');

  await assert.rejects(
    async () => {
      await authService.registerUser({ email: 'alice@example.com', password: 'Password123!' });
    },
    EmailAlreadyExists
  );

  const countRes = await pool.query('SELECT COUNT(*) FROM users');
  assert.strictEqual(parseInt(countRes.rows[0].count, 10), 1);
});

test('AC-27: registerUser throws InvalidEmail for invalid e-mail and WeakPassword for short password', async () => {
  await resetDatabase();

  await assert.rejects(
    async () => {
      await authService.registerUser({ email: 'notanemail', password: 'Password123!' });
    },
    InvalidEmail
  );

  await assert.rejects(
    async () => {
      await authService.registerUser({ email: 'alice@example.com', password: 'Pass123' });
    },
    WeakPassword
  );

  const dbRes = await pool.query('SELECT * FROM users');
  assert.strictEqual(dbRes.rows.length, 0);
});

test('AC-19: new verified profile creates user with google_id and no password; second call returns same user', async () => {
  await resetDatabase();
  const fakeClient = {
    async getProfile(code) {
      return { sub: 'google-sub-123', email: 'google@example.com', emailVerified: true, name: 'Google User' };
    }
  };

  const user1 = await authService.signInWithGoogle('code1', fakeClient);
  assert.ok(user1);
  assert.strictEqual(user1.email, 'google@example.com');
  assert.strictEqual(user1.name, 'Google User');

  const dbRes = await pool.query('SELECT * FROM users WHERE google_id = $1', ['google-sub-123']);
  assert.strictEqual(dbRes.rows.length, 1);
  assert.strictEqual(dbRes.rows[0].password_hash, null);

  const user2 = await authService.signInWithGoogle('code2', fakeClient);
  assert.strictEqual(user2.id, user1.id);

  const countRes = await pool.query('SELECT COUNT(*) FROM users');
  assert.strictEqual(parseInt(countRes.rows[0].count, 10), 1);
});

test('AC-10: Google sign-in links existing account with same verified e-mail (case-insensitive) and keeps sign-ups', async () => {
  await resetDatabase();
  const regUser = await authService.registerUser({ email: 'alice@example.com', password: 'Password123!' });

  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  await makeMember(regUser.id, club.id);
  await eventService.signUpForEvent(regUser.id, event.id);

  const fakeClient = {
    async getProfile(code) {
      return { sub: 'google-sub-alice', email: 'ALICE@EXAMPLE.COM', emailVerified: true, name: 'Alice Google' };
    }
  };

  const googleUser = await authService.signInWithGoogle('code-alice', fakeClient);
  assert.strictEqual(googleUser.id, regUser.id);

  const dbRes = await pool.query('SELECT * FROM users WHERE id = $1', [regUser.id]);
  assert.strictEqual(dbRes.rows[0].google_id, 'google-sub-alice');

  const upcoming = await eventService.getUpcomingEvents(googleUser.id);
  const myEvent = upcoming.find(e => e.id === event.id);
  assert.ok(myEvent.mySignUpId);
});

test('AC-29: signInWithGoogle with unverified email belonging to existing account throws UnverifiedEmailTaken and does not link', async () => {
  await resetDatabase();
  await authService.registerUser({ email: 'alice@example.com', password: 'Password123!' });

  const fakeClient = {
    async getProfile(code) {
      return { sub: 'google-sub-evil', email: 'alice@example.com', emailVerified: false, name: 'Evil' };
    }
  };

  await assert.rejects(
    async () => {
      await authService.signInWithGoogle('code-evil', fakeClient);
    },
    UnverifiedEmailTaken
  );

  const dbRes = await pool.query('SELECT google_id FROM users WHERE email = $1', ['alice@example.com']);
  assert.strictEqual(dbRes.rows[0].google_id, null);

  const countRes = await pool.query('SELECT COUNT(*) FROM users WHERE google_id IS NOT NULL');
  assert.strictEqual(parseInt(countRes.rows[0].count, 10), 0);
});

test('signInWithGoogle throws GoogleAuthError when client getProfile throws', async () => {
  await resetDatabase();
  const fakeClient = {
    async getProfile(code) {
      throw new Error('Network failure');
    }
  };

  await assert.rejects(
    async () => {
      await authService.signInWithGoogle('bad-code', fakeClient);
    },
    GoogleAuthError
  );
});

test('account created through Google has no password: authenticateUser throws Wrong e-mail or password', async () => {
  await resetDatabase();
  const fakeClient = {
    async getProfile(code) {
      return { sub: 'google-sub-nopass', email: 'nopass@example.com', emailVerified: true, name: 'No Pass' };
    }
  };

  await authService.signInWithGoogle('code-nopass', fakeClient);

  await assert.rejects(
    async () => {
      await authService.authenticateUser('nopass@example.com', 'AnyPassword123!');
    },
    /Wrong e-mail or password/
  );
});

test('createGoogleClient sets isConfigured correctly based on inputs', () => {
  const clientConfigured = createGoogleClient({ clientId: 'id', clientSecret: 'secret', redirectUri: 'uri' });
  assert.strictEqual(clientConfigured.isConfigured, true);

  const clientEmpty = createGoogleClient({ clientId: '', clientSecret: 'secret', redirectUri: 'uri' });
  assert.strictEqual(clientEmpty.isConfigured, false);

  const clientUndefined = createGoogleClient({ clientId: undefined, clientSecret: 'secret', redirectUri: 'uri' });
  assert.strictEqual(clientUndefined.isConfigured, false);
});

test('registerUser concurrent calls with same email handle 23505 and throw EmailAlreadyExists', async () => {
  await resetDatabase();
  const results = await Promise.allSettled([
    authService.registerUser({ email: 'concurrent@example.com', password: 'Password123!' }),
    authService.registerUser({ email: 'concurrent@example.com', password: 'Password123!' })
  ]);
  const fulfilled = results.filter(r => r.status === 'fulfilled');
  const rejected = results.filter(r => r.status === 'rejected');
  assert.strictEqual(fulfilled.length, 1);
  assert.strictEqual(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof EmailAlreadyExists);

  const dbRes = await pool.query('SELECT * FROM users WHERE email = $1', ['concurrent@example.com']);
  assert.strictEqual(dbRes.rows.length, 1);
});

test('signInWithGoogle with profile missing email rejects with GoogleAuthError', async () => {
  await resetDatabase();
  const fakeClient = {
    async getProfile(code) {
      return { sub: '1' };
    }
  };
  await assert.rejects(
    async () => {
      await authService.signInWithGoogle('code', fakeClient);
    },
    GoogleAuthError
  );
});

test('registerUser with name \'  Iliyana  \' stores name \'Iliyana\'', async () => {
  await resetDatabase();
  const user = await authService.registerUser({ email: 'iliyana@example.com', password: 'Password123!', name: '  Iliyana  ' });
  assert.strictEqual(user.name, 'Iliyana');
});

test('signInWithGoogle with a fake profile { sub: \'g-2\', email: \'noname@example.com\', emailVerified: true } and no name creates a user named \'noname\'', async () => {
  await resetDatabase();
  const fakeClient = {
    async getProfile() {
      return { sub: 'g-2', email: 'noname@example.com', emailVerified: true };
    }
  };
  const user = await authService.signInWithGoogle('code-noname', fakeClient);
  assert.strictEqual(user.name, 'noname');
});

test('registerUser rethrows database errors other than 23505', async () => {
  mock.method(pool, 'query', async () => {
    const err = new Error('Database error');
    err.code = 'XX000';
    throw err;
  });
  try {
    await assert.rejects(
      async () => {
        await authService.registerUser({ email: 'dberror@example.com', password: 'Password123!' });
      },
      (err) => err.code === 'XX000' && !(err instanceof EmailAlreadyExists)
    );
  } finally {
    mock.restoreAll();
  }
});