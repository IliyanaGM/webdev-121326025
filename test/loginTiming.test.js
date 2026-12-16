import test from 'node:test';
import assert from 'node:assert';
import { performance } from 'node:perf_hooks';
import { resetDatabase, createUser, closePool } from './helpers.js';
import { authenticateUser } from '../src/services/authService.js';

test.after(async () => {
  await closePool();
});

test('R8: sign-in with an unknown e-mail takes about as long as with a wrong password', async () => {
  await resetDatabase();
  await createUser('known@example.com');

  async function timeIt(fn) {
    const durations = [];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      try {
        await fn();
      } catch (err) {
        assert.strictEqual(err.message, 'Wrong e-mail or password');
      }
      const end = performance.now();
      durations.push(end - start);
    }
    durations.sort((a, b) => a - b);
    return durations[1];
  }

  await assert.rejects(() => authenticateUser('known@example.com', 'WrongPassword1!'), { message: 'Wrong e-mail or password' });
  await assert.rejects(() => authenticateUser('nobody@example.com', 'WrongPassword1!'), { message: 'Wrong e-mail or password' });

  const knownMs = await timeIt(() => authenticateUser('known@example.com', 'WrongPassword1!'));
  const unknownMs = await timeIt(() => authenticateUser('nobody@example.com', 'WrongPassword1!'));

  assert.ok(unknownMs >= knownMs * 0.5, `unknown ${unknownMs.toFixed(1)} ms vs known ${knownMs.toFixed(1)} ms`);
});
