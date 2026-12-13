import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { mock } from 'node:test';
import { suggestDescription, defaultClient } from '../src/services/describe.js';

beforeEach(() => {
  mock.method(globalThis, 'fetch', async () => {
    throw new Error('no network in tests');
  });
});

afterEach(() => {
  mock.restoreAll();
});

test('AC-12: fake returning short text gives suggestion and prompt contains title, place, notes', async () => {
  let receivedPrompt = '';
  const fakeClient = {
    async generate(prompt) {
      receivedPrompt = prompt;
      return 'Great event description here.';
    }
  };
  const data = {
    title: 'Yoga Class',
    eventDate: '2026-12-10T10:00:00Z',
    place: 'Room A',
    notes: 'Bring your own mat.'
  };
  const result = await suggestDescription(data, { client: fakeClient });
  assert.deepStrictEqual(result, { suggestion: 'Great event description here.' });
  assert.ok(receivedPrompt.includes('Yoga Class'));
  assert.ok(receivedPrompt.includes('Room A'));
  assert.ok(receivedPrompt.includes('Bring your own mat.'));
});

test('AC-12: fake that throws an error with status 429 gives the fallback', async () => {
  const fakeClient = {
    async generate() {
      const err = new Error('Rate limited');
      err.status = 429;
      throw err;
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  const result = await suggestDescription(data, { client: fakeClient });
  assert.deepStrictEqual(result, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });
});

test('AC-12: fake that throws a generic error without status gives the fallback (covers catch else branch)', async () => {
  const fakeClient = {
    async generate() {
      throw new Error('Generic failure');
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  const result = await suggestDescription(data, { client: fakeClient });
  assert.deepStrictEqual(result, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });
});

test('AC-12: fake returning non-string result gives fallback (covers lines 54-55)', async () => {
  const fakeClient = {
    async generate() {
      return 12345;
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  const result = await suggestDescription(data, { client: fakeClient });
  assert.deepStrictEqual(result, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });
});

test('AC-12: fake returning "" or only spaces gives the fallback', async () => {
  const fakeClientEmpty = {
    async generate() {
      return '';
    }
  };
  const fakeClientSpaces = {
    async generate() {
      return '   \n   ';
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  
  const res1 = await suggestDescription(data, { client: fakeClientEmpty });
  assert.deepStrictEqual(res1, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });

  const res2 = await suggestDescription(data, { client: fakeClientSpaces });
  assert.deepStrictEqual(res2, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });
});

test('AC-12: fake that never resolves, with timeoutMs: 50, gives the fallback, and the call finishes in under 1 second', async () => {
  const fakeClient = {
    async generate() {
      return new Promise(() => {});
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  const start = Date.now();
  const result = await suggestDescription(data, { client: fakeClient, timeoutMs: 50 });
  const duration = Date.now() - start;
  assert.ok(duration < 1000, `Expected call to finish in under 1s, took ${duration}ms`);
  assert.deepStrictEqual(result, {
    suggestion: null,
    message: 'No suggestion right now, please write the description yourself'
  });
});

test('AC-12: fake returning 120 words gives a suggestion of at most 80 words', async () => {
  const longText = Array.from({ length: 120 }, (_, i) => `word${i + 1}`).join(' ');
  const fakeClient = {
    async generate() {
      return longText;
    }
  };
  const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
  const result = await suggestDescription(data, { client: fakeClient });
  assert.strictEqual(typeof result.suggestion, 'string');
  const words = result.suggestion.trim().split(/\s+/);
  assert.ok(words.length <= 80, `Expected at most 80 words, got ${words.length}`);
});

test('AC-12: with no client passed and process.env.GEMINI_API_KEY set to \'\' for that test (restore it correctly), the result is the fallback', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const data = { title: 'Test', eventDate: '2026-12-10', place: 'Place', notes: 'Notes' };
    const result = await suggestDescription(data);
    assert.deepStrictEqual(result, {
      suggestion: null,
      message: 'No suggestion right now, please write the description yourself'
    });
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('defaultClient.generate success (200 OK) with correct URL, headers, and body', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  try {
    let capturedUrl = '';
    let capturedOptions = null;
    mock.method(globalThis, 'fetch', async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'API generated description' }] } }]
        })
      };
    });

    const text = await defaultClient.generate('Hello prompt');
    assert.strictEqual(text, 'API generated description');
    assert.strictEqual(capturedUrl, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.strictEqual(capturedOptions.method, 'POST');
    assert.strictEqual(capturedOptions.headers['x-goog-api-key'], 'test-gemini-key');
    assert.strictEqual(capturedOptions.headers['Content-Type'], 'application/json');

    const bodyObj = JSON.parse(capturedOptions.body);
    assert.strictEqual(bodyObj.contents[0].parts[0].text, 'Hello prompt');
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('defaultClient.generate missing API key throws error', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    await assert.rejects(
      async () => await defaultClient.generate('prompt'),
      /GEMINI_API_KEY is not set/
    );
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('defaultClient.generate non-OK status throws error with status', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  try {
    mock.method(globalThis, 'fetch', async () => ({
      ok: false,
      status: 503
    }));

    await assert.rejects(
      async () => await defaultClient.generate('prompt'),
      (err) => err.status === 503 && err.message.includes('HTTP error status 503')
    );
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('defaultClient.generate empty or malformed json response returns empty string', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  try {
    mock.method(globalThis, 'fetch', async () => ({
      ok: true,
      json: async () => ({ candidates: [] })
    }));

    const text = await defaultClient.generate('prompt');
    assert.strictEqual(text, '');
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('suggestDescription without notes, with a fake client that captures the prompt: the prompt ends with "Notes: " and does not contain "undefined"', async () => {
  let capturedPrompt = '';
  const fakeClient = {
    async generate(prompt) {
      capturedPrompt = prompt;
      return 'Description text';
    }
  };
  const data = { title: 'Movie Night', eventDate: '2026-12-15T18:00:00Z', place: 'Auditorium' };
  await suggestDescription(data, { client: fakeClient });
  assert.ok(capturedPrompt.endsWith('Notes: '));
  assert.strictEqual(capturedPrompt.includes('undefined'), false);
});
