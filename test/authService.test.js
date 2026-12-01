import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, closePool } from './helpers.js';
import * as authService from '../src/services/authService.js';
import { EmailAlreadyExists, InvalidEmail, WeakPassword } from '../src/services/errors.js';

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
