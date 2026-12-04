import crypto, { createHash } from 'node:crypto';
import { findUserByEmail } from '../data/userRepository.js';
import { insertMcpToken, findUserByTokenHash } from '../data/mcpTokenRepository.js';
import { UserNotFound } from './errors.js';

export async function createMcpToken(email) {
  if (!email || typeof email !== 'string') {
    throw new UserNotFound();
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user) {
    throw new UserNotFound();
  }
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await insertMcpToken(tokenHash, user.id);
  return token;
}

export async function findUserByMcpToken(token) {
  if (!token || typeof token !== 'string' || token === '') {
    return null;
  }
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return await findUserByTokenHash(tokenHash);
}
