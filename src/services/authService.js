import bcrypt from 'bcryptjs';
import { findUserByEmail, findUserById, createUser } from '../data/userRepository.js';
import { InvalidEmail, WeakPassword, EmailAlreadyExists } from './errors.js';

export async function authenticateUser(email, password) {
  if (!email || !password) {
    throw new Error('Wrong e-mail or password');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user || !user.password_hash) {
    throw new Error('Wrong e-mail or password');
  }

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) {
    throw new Error('Wrong e-mail or password');
  }

  const { password_hash, ...safeUser } = user;
  return safeUser;
}

export async function getUserById(id) {
  return await findUserById(id);
}

export async function registerUser({ email, password, name }) {
  if (!email || typeof email !== 'string') {
    throw new InvalidEmail();
  }
  const trimmedEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmedEmail)) {
    throw new InvalidEmail();
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    throw new WeakPassword();
  }

  const existing = await findUserByEmail(trimmedEmail);
  if (existing) {
    throw new EmailAlreadyExists();
  }

  const passwordHash = await bcrypt.hash(password, 10);

  let userName = name ? name.trim() : '';
  if (!userName) {
    userName = trimmedEmail.split('@')[0];
  }

  let user;
  try {
    user = await createUser({
      email: trimmedEmail,
      passwordHash,
      name: userName,
      role: 'member'
    });
  } catch (err) {
    if (err.code === '23505') {
      throw new EmailAlreadyExists();
    }
    throw err;
  }

  const { password_hash, ...safeUser } = user;
  return safeUser;
}
