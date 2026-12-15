import { findClubByJoinCode, insertClubMember } from '../data/clubRepository.js';
import { InvalidJoinCode, AlreadyMember } from './errors.js';

export async function joinClub(userId, code) {
  const trimmedCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!trimmedCode) {
    throw new InvalidJoinCode();
  }
  const club = await findClubByJoinCode(trimmedCode);
  if (!club) {
    throw new InvalidJoinCode();
  }
  try {
    await insertClubMember(club.id, userId);
  } catch (err) {
    if (err.code === '23505') {
      throw new AlreadyMember();
    }
    throw err;
  }
  return { id: club.id, name: club.name };
}
