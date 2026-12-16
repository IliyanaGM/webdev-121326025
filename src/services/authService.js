import bcrypt from 'bcryptjs';
import { findUserByEmail, findUserById, createUser, findUserByGoogleId, updateUserGoogleId } from '../data/userRepository.js';
import { InvalidEmail, WeakPassword, EmailAlreadyExists, UnverifiedEmailTaken, GoogleAuthError } from './errors.js';

// Used so that an unknown e-mail costs the same bcrypt work as a wrong password (no timing difference).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export async function authenticateUser(email, password) {
  if (!email || !password) {
    throw new Error('Wrong e-mail or password');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user || !user.password_hash) {
    await bcrypt.compare(password, DUMMY_HASH);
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

  if (!password || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new WeakPassword();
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


export async function signInWithGoogle(code, googleClient) {
  let profile;
  try {
    profile = await googleClient.getProfile(code);
  } catch (err) {
    throw new GoogleAuthError();
  }

  if (!profile || !profile.sub || !profile.email) {
    throw new GoogleAuthError();
  }

  const normalizedEmail = profile.email.trim().toLowerCase();

  const userByGoogleId = await findUserByGoogleId(profile.sub);
  if (userByGoogleId) {
    const { password_hash, ...safeUser } = userByGoogleId;
    return safeUser;
  }

  const userByEmail = await findUserByEmail(normalizedEmail);
  if (userByEmail) {
    if (profile.emailVerified) {
      const updatedUser = await updateUserGoogleId(userByEmail.id, profile.sub);
      const { password_hash, ...safeUser } = updatedUser;
      return safeUser;
    } else {
      throw new UnverifiedEmailTaken();
    }
  }

  const userName = profile.name || normalizedEmail.split('@')[0];
  const newUser = await createUser({
    email: normalizedEmail,
    passwordHash: null,
    name: userName,
    role: 'member',
    googleId: profile.sub,
  });

  const { password_hash, ...safeUser } = newUser;
  return safeUser;
}
