import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { closePool } from './helpers.js';

// Helper to start ephemeral server with a custom app instance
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

test('GET /health answers 200 {"status":"ok","db":"ok"} when database ping succeeds', async () => {
  const app = createApp(); // uses real pingDatabase against test db
  const server = await startTestServer(app);
  try {
    const res = await fetch(`${server.baseUrl}/health`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.deepStrictEqual(data, { status: 'ok', db: 'ok' });
  } finally {
    await server.close();
  }
});

test('GET /health answers 503 {"status":"error","db":"down"} when database ping fails', async () => {
  const app = createApp({
    pingDatabase: async () => { throw new Error('DB down'); }
  });
  const server = await startTestServer(app);
  try {
    const res = await fetch(`${server.baseUrl}/health`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res.status, 503);
    const data = await res.json();
    assert.deepStrictEqual(data, { status: 'error', db: 'down' });
  } finally {
    await server.close();
  }
});

test('Unknown paths answer 404 with error JSON message', async () => {
  const app = createApp();
  const server = await startTestServer(app);
  try {
    const res = await fetch(`${server.baseUrl}/non-existent-path-12345`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error, 'NotFound');
    assert.strictEqual(data.message, 'This page does not exist.');
  } finally {
    await server.close();
  }
});

test('Broken JSON request answers 400 with BadRequest error message', async () => {
  const app = createApp();
  const server = await startTestServer(app);
  try {
    const res = await fetch(`${server.baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json ...',
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error, 'BadRequest');
    assert.strictEqual(data.message, 'The request could not be read.');
  } finally {
    await server.close();
  }
});

test('GET /api/auth/google with throwing buildAuthUrl answers 500 without stack trace', async () => {
  const fakeGoogleClient = {
    isConfigured: true,
    buildAuthUrl: () => {
      throw new Error('OAuth configuration error');
    }
  };
  const app = createApp({ googleClient: fakeGoogleClient });
  const server = await startTestServer(app);
  try {
    const res = await fetch(`${server.baseUrl}/api/auth/google`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res.status, 500);
    const text = await res.text();
    // Ensure response is JSON with ServerError message and no stack trace
    const data = JSON.parse(text);
    assert.strictEqual(data.error, 'ServerError');
    assert.strictEqual(data.message, 'Something went wrong on our side, please try again.');
    assert.strictEqual(text.includes('Error: OAuth configuration error'), false);
    assert.strictEqual(text.includes('at '), false);
  } finally {
    await server.close();
  }
});

test('responses do not reveal the server technology', async () => {
  const app = createApp();
  const server = await startTestServer(app);
  try {
    const resHealth = await fetch(`${server.baseUrl}/health`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(resHealth.headers.get('x-powered-by'), null);

    const resNotFound = await fetch(`${server.baseUrl}/no-such-page`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(resNotFound.headers.get('x-powered-by'), null);
  } finally {
    await server.close();
  }
});

test('R9: responses carry security headers against framing and MIME sniffing', async () => {
  const app = createApp();
  const server = await startTestServer(app);
  try {
    const resHealth = await fetch(`${server.baseUrl}/health`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(resHealth.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.strictEqual(resHealth.headers.get('x-content-type-options'), 'nosniff');

    const resLogin = await fetch(`${server.baseUrl}/login`, {
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(resLogin.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.strictEqual(resLogin.headers.get('x-content-type-options'), 'nosniff');
  } finally {
    await server.close();
  }
});
