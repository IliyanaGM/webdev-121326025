import pool from './db.js';

export async function isOrganizerOfClub(userId, clubId, client = pool) {
  const query = `
    SELECT 1 FROM club_organizers
    WHERE user_id = $1 AND club_id = $2;
  `;
  const result = await client.query(query, [userId, clubId]);
  return result.rows.length > 0;
}
