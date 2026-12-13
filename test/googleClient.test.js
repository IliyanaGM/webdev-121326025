import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { mock } from 'node:test';
import { createGoogleClient } from '../src/services/googleClient.js';

beforeEach(() => {
  mock.method(globalThis, 'fetch', async () => {
    throw new Error('no network in tests');
  });
});

afterEach(() => {
  mock.restoreAll();
});

test('Google client isConfigured checks', () => {
  const configured = createGoogleClient({ clientId: 'id', clientSecret: 'secret', redirectUri: 'uri' });
  assert.strictEqual(configured.isConfigured, true);

  const unconfigured1 = createGoogleClient({ clientId: '', clientSecret: 'secret', redirectUri: 'uri' });
  assert.strictEqual(unconfigured1.isConfigured, false);
});

test('buildAuthUrl constructs correct URL and query parameters', () => {
  const client = createGoogleClient({ clientId: 'my-client-id', clientSecret: 'my-secret', redirectUri: 'my-redirect' });
  const urlString = client.buildAuthUrl('my-state-123');
  const parsedUrl = new URL(urlString);

  assert.strictEqual(parsedUrl.origin + parsedUrl.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.strictEqual(parsedUrl.searchParams.get('client_id'), 'my-client-id');
  assert.strictEqual(parsedUrl.searchParams.get('redirect_uri'), 'my-redirect');
  assert.strictEqual(parsedUrl.searchParams.get('response_type'), 'code');
  assert.strictEqual(parsedUrl.searchParams.get('scope'), 'openid email profile');
  assert.strictEqual(parsedUrl.searchParams.get('state'), 'my-state-123');
});

test('getProfile successful token exchange and profile fetch with correct request payload and headers', async () => {
  const client = createGoogleClient({ clientId: 'my-client-id', clientSecret: 'my-secret', redirectUri: 'my-redirect' });

  let tokenReqBody = '';
  let profileReqHeaders = null;

  mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      tokenReqBody = options.body;
      return {
        ok: true,
        json: async () => ({ access_token: 'fake-token-abc' })
      };
    }
    if (url === 'https://openidconnect.googleapis.com/v1/userinfo') {
      profileReqHeaders = options.headers;
      return {
        ok: true,
        json: async () => ({
          sub: 'sub-123',
          email: 'test@example.com',
          email_verified: true,
          name: 'Test User'
        })
      };
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  });

  const profile = await client.getProfile('auth-code-999');

  // Assert token request body params
  const params = new URLSearchParams(tokenReqBody);
  assert.strictEqual(params.get('grant_type'), 'authorization_code');
  assert.strictEqual(params.get('client_id'), 'my-client-id');
  assert.strictEqual(params.get('client_secret'), 'my-secret');
  assert.strictEqual(params.get('code'), 'auth-code-999');
  assert.strictEqual(params.get('redirect_uri'), 'my-redirect');

  // Assert profile request authorization header
  assert.strictEqual(profileReqHeaders['Authorization'], 'Bearer fake-token-abc');

  // Assert returned profile mapping
  assert.deepStrictEqual(profile, {
    sub: 'sub-123',
    email: 'test@example.com',
    emailVerified: true,
    name: 'Test User'
  });
});

test('getProfile token exchange failure throws error', async () => {
  const client = createGoogleClient({ clientId: 'id', clientSecret: 'secret', redirectUri: 'uri' });

  mock.method(globalThis, 'fetch', async () => ({
    ok: false,
    status: 400
  }));

  await assert.rejects(
    async () => await client.getProfile('code'),
    /Google token exchange failed: 400/
  );
});

test('getProfile profile fetch failure throws error', async () => {
  const client = createGoogleClient({ clientId: 'id', clientSecret: 'secret', redirectUri: 'uri' });

  let callCount = 0;
  mock.method(globalThis, 'fetch', async () => {
    callCount++;
    if (callCount === 1) {
      return {
        ok: true,
        json: async () => ({ access_token: 'token' })
      };
    }
    return {
      ok: false,
      status: 401
    };
  });

  await assert.rejects(
    async () => await client.getProfile('code'),
    /Google profile fetch failed: 401/
  );
});

test('getProfile network error throws error', async () => {
  const client = createGoogleClient({ clientId: 'id', clientSecret: 'secret', redirectUri: 'uri' });

  mock.method(globalThis, 'fetch', async () => {
    throw new Error('Network failure');
  });

  await assert.rejects(
    async () => await client.getProfile('code'),
    /Network failure/
  );
});
