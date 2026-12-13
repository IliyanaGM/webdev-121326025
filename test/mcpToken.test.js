import test from 'node:test';
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, closePool } from './helpers.js';
import * as mcpTokenService from '../src/services/mcpTokenService.js';

test.before(async () => {
  await resetDatabase();
});

test.after(async () => {
  await closePool();
});

test('createMcpToken returns 64-character hex token and stores SHA-256 hash', async () => {
  await resetDatabase();
  const user = await createUser('alice@example.com', 'member', 'Password123!');
  const token = await mcpTokenService.createMcpToken('alice@example.com');

  assert.strictEqual(typeof token, 'string');
  assert.strictEqual(token.length, 64);
  assert.match(token, /^[0-9a-f]{64}$/);

  const dbRes = await pool.query('SELECT token_hash FROM mcp_tokens WHERE user_id = $1', [user.id]);
  assert.strictEqual(dbRes.rows.length, 1);
  const storedHash = dbRes.rows[0].token_hash;
  assert.notStrictEqual(storedHash, token);
  assert.strictEqual(storedHash, createHash('sha256').update(token).digest('hex'));
});

test('findUserByMcpToken returns user without password_hash for valid token', async () => {
  await resetDatabase();
  const user = await createUser('bob@example.com', 'member', 'Password123!');
  const token = await mcpTokenService.createMcpToken('bob@example.com');

  const foundUser = await mcpTokenService.findUserByMcpToken(token);
  assert.ok(foundUser);
  assert.strictEqual(foundUser.id, user.id);
  assert.strictEqual(foundUser.email, 'bob@example.com');
  assert.strictEqual(foundUser.name, user.name);
  assert.strictEqual(foundUser.role, user.role);
  assert.strictEqual(foundUser.password_hash, undefined);
  assert.ok(!('password_hash' in foundUser));
});

test('findUserByMcpToken returns null for wrong token, empty string, and undefined', async () => {
  await resetDatabase();
  await createUser('charlie@example.com', 'member', 'Password123!');
  await mcpTokenService.createMcpToken('charlie@example.com');

  const wrongResult = await mcpTokenService.findUserByMcpToken('a'.repeat(64));
  assert.strictEqual(wrongResult, null);

  const emptyResult = await mcpTokenService.findUserByMcpToken('');
  assert.strictEqual(emptyResult, null);

  const undefinedResult = await mcpTokenService.findUserByMcpToken(undefined);
  assert.strictEqual(undefinedResult, null);
});

test('createMcpToken throws UserNotFound for non-existent email', async () => {
  await resetDatabase();
  await assert.rejects(
    async () => {
      await mcpTokenService.createMcpToken('nonexistent@example.com');
    },
    (err) => {
      assert.strictEqual(err.name, 'UserNotFound');
      return true;
    }
  );
});

test('createMcpToken throws UserNotFound for undefined email', async () => {
  await resetDatabase();
  await assert.rejects(
    async () => {
      await mcpTokenService.createMcpToken(undefined);
    },
    (err) => {
      assert.strictEqual(err.name, 'UserNotFound');
      return true;
    }
  );
});
