import test, { after } from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, closePool } from './helpers.js';
import { registerUser } from '../src/services/authService.js';
import { WeakPassword } from '../src/services/errors.js';

after(async () => {
  await closePool();
});

test("R11: registerUser refuses passwords longer than 72 bytes and adds no row", async () => {
  await resetDatabase();

  await assert.rejects(
    async () => {
      await registerUser({ email: 'long@example.com', password: 'a'.repeat(73) });
    },
    WeakPassword
  );

  await assert.rejects(
    async () => {
      await registerUser({ email: 'cyr@example.com', password: 'я'.repeat(37) });
    },
    WeakPassword
  );

  const countRes = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  assert.strictEqual(countRes.rows[0].n, 0);

  const user = await registerUser({ email: 'ok@example.com', password: 'a'.repeat(72) });
  assert.ok(user);
});
