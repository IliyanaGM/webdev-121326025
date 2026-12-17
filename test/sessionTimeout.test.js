import test from 'node:test';
import assert from 'node:assert';
import { createApp } from '../src/app.js';
import pool from '../src/data/db.js';
import { resetDatabase, startServer, createUser, signIn, closePool } from './helpers.js';

test.after(async () => {
  await closePool();
});

test('AC-51: the session cookie and the session row expire 2 hours after the last request, and every request renews them', async () => {
  await resetDatabase();
  await pool.query('DELETE FROM session');
  await createUser('timeout@example.com', 'member', 'Password123!');

  const app = createApp();
  const server = await startServer(app);

  try {
    const res = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'timeout@example.com', password: 'Password123!' }),
      signal: AbortSignal.timeout(5000)
    });

    assert.strictEqual(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie, 'Expected set-cookie header');

    const expiresMatch = setCookie.match(/Expires=([^;]+)/i);
    assert.ok(expiresMatch, 'Expected Expires in set-cookie');
    const expiresDate = new Date(expiresMatch[1]);
    const now = Date.now();
    const diff = expiresDate.getTime() - now;

    const minTime = (2 * 60 - 5) * 60 * 1000; // 1h55m
    const maxTime = (2 * 60 + 5) * 60 * 1000; // 2h05m
    assert.ok(diff >= minTime && diff <= maxTime, `Expires time ${diff}ms is not between 1h55m and 2h05m`);

    const dbRes = await pool.query('SELECT expire FROM session');
    assert.strictEqual(dbRes.rows.length, 1);
    const dbExpire = new Date(dbRes.rows[0].expire).getTime();
    const diffDb = dbExpire - Date.now();
    assert.ok(diffDb >= minTime && diffDb <= maxTime, `DB expire time ${diffDb}ms is not between 1h55m and 2h05m`);

    const meRes = await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { Cookie: setCookie.split(';')[0] },
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(meRes.status, 200);
    const newCookie = meRes.headers.get('set-cookie');
    assert.ok(newCookie, 'Expected set-cookie header on rolling renewal');
  } finally {
    await server.close();
  }
});
