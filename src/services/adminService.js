import { findUserById, findUserByEmail } from '../data/userRepository.js';
import {
  findClubById,
  insertClub,
  updateClub as updateClubRepo,
  findAllClubsWithOrganizers,
  insertClubOrganizer,
  deleteClubOrganizer
} from '../data/clubRepository.js';
import {
  NotAdmin,
  InvalidClubInput,
  ClubNameTaken,
  ClubNotFound,
  AlreadyOrganizer,
  OrganizerNotFound,
  UserNotFound
} from './errors.js';

async function verifyAdmin(adminId) {
  const admin = await findUserById(adminId);
  if (!admin || admin.role !== 'admin') {
    throw new NotAdmin();
  }
}

function checkClubId(clubId) {
  const num = Number(clubId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ClubNotFound();
  }
  return num;
}

function checkUserId(userId) {
  const num = Number(userId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new OrganizerNotFound();
  }
  return num;
}

export async function listClubs(adminId) {
  await verifyAdmin(adminId);
  return await findAllClubsWithOrganizers();
}

export async function createClub(adminId, data) {
  await verifyAdmin(adminId);
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name) {
    throw new InvalidClubInput();
  }
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  if (description.length > 500) {
    throw new InvalidClubInput('A description can have at most 500 characters');
  }
  try {
    return await insertClub(name, description);
  } catch (err) {
    if (err.code === '23505') {
      throw new ClubNameTaken();
    }
    throw err;
  }
}

export async function updateClub(adminId, clubId, data) {
  await verifyAdmin(adminId);
  const cId = checkClubId(clubId);
  const club = await findClubById(cId);
  if (!club) {
    throw new ClubNotFound();
  }
  if (typeof data.name !== 'string' || !data.name.trim()) {
    throw new InvalidClubInput();
  }
  const name = data.name.trim();

  let description = club.description;
  if (data.description !== undefined) {
    if (typeof data.description !== 'string') {
      throw new InvalidClubInput('A description must be text');
    }
    description = data.description.trim();
    if (description.length > 500) {
      throw new InvalidClubInput('A description can have at most 500 characters');
    }
  }

  try {
    return await updateClubRepo(cId, name, description);
  } catch (err) {
    if (err.code === '23505') {
      throw new ClubNameTaken();
    }
    throw err;
  }
}

export async function addOrganizer(adminId, clubId, email) {
  await verifyAdmin(adminId);
  const cId = checkClubId(clubId);
  const club = await findClubById(cId);
  if (!club) {
    throw new ClubNotFound();
  }
  const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const user = await findUserByEmail(trimmedEmail);
  if (!user) {
    throw new UserNotFound();
  }
  try {
    await insertClubOrganizer(cId, user.id);
  } catch (err) {
    if (err.code === '23505') {
      throw new AlreadyOrganizer();
    }
    throw err;
  }
}

export async function removeOrganizer(adminId, clubId, userId) {
  await verifyAdmin(adminId);
  const cId = checkClubId(clubId);
  const uId = checkUserId(userId);
  const club = await findClubById(cId);
  if (!club) {
    throw new ClubNotFound();
  }
  const deleted = await deleteClubOrganizer(cId, uId);
  if (!deleted) {
    throw new OrganizerNotFound();
  }
}
