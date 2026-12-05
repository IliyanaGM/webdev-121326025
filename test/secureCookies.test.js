import test from 'node:test';
import assert from 'node:assert';
import { createApp } from '../src/app.js';
import { resetDatabase, createUser, closePool } from './helpers.js';
import http from 'node:http';

async function startTestServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  return {
    baseUrl: `http://localhost:${port}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

test.after(async () => {
  await closePool();
});

test('secureCookies option sets cookie secure and trust proxy, and login cookie includes Secure', async () => {
  await resetDatabase();
  await createUser('secure@example.com', 'member', 'Password123!');

  const app = createApp({ secureCookies: true });
  const server = await startTestServer(app);

  try {
    const res = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https'
      },
      body: JSON.stringify({ email: 'secure@example.com', password: 'Password123!' }),
      signal: AbortSignal.timeout(5000)
    });

    assert.strictEqual(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie, 'Expected set-cookie header');
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
  } finally {
    await server.close();
  }
});

test('default createApp does not set Secure cookie when NODE_ENV is test / http login', async () => {
  await resetDatabase();
  await createUser('plain@example.com', 'member', 'Password123!');

  const app = createApp();
  const server = await startTestServer(app);

  try {
    const res = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: 'plain@example.com', password: 'Password123!' }),
      signal: AbortSignal.timeout(5000)
    });

    assert.strictEqual(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie, 'Expected set-cookie header');
    assert.match(setCookie, /HttpOnly/i);
    assert.doesNotMatch(setCookie, /Secure/i);
  } finally {
    await server.close();
  }
});
