import test from 'node:test';
import assert from 'node:assert';
import { resetDatabase, createUser, startServer, closePool } from './helpers.js';
import { createApp } from '../src/app.js';

test.after(async () => {
  await closePool();
});

test('R7: after 10 failed sign-ins from the same address the next attempt answers 429', async () => {
  await resetDatabase();
  const server = await startServer(createApp());
  const baseUrl = server.baseUrl;

  try {
    await createUser('r7@example.com');

    for (let i = 0; i < 10; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'r7@example.com', password: 'wrong' }),
        signal: AbortSignal.timeout(5000)
      });
      assert.strictEqual(res.status, 401);
    }

    const res11 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'r7@example.com', password: 'wrong' }),
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res11.status, 429);
    const data11 = await res11.json();
    assert.strictEqual(data11.error, 'TooManyAttempts');

    const resRight = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'r7@example.com', password: 'Password123!' }),
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(resRight.status, 429);
  } finally {
    await server.close();
  }
});
