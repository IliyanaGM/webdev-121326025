import test from 'node:test';
import assert from 'node:assert';
import { suggestDescription } from '../src/services/describe.js';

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

test('AC-12: with no client passed and process.env.GEMINI_API_KEY set to \'\' for that test (restore it in finally), the result is the fallback', async () => {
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
