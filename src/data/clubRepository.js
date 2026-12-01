import pool from './db.js';

export async function isOrganizerOfClub(userId, clubId, client = pool) {
  const query = `
    SELECT 1 FROM club_organizers
    WHERE user_id = $1 AND club_id = $2;
  `;
  const result = await client.query(query, [userId, clubId]);
  return result.rows.length > 0;
}

export async function findClubsOrganizedBy(userId, client = pool) {
  const query = `
    SELECT c.id, c.name
    FROM clubs c
    JOIN club_organizers co ON c.id = co.club_id
    WHERE co.user_id = $1
    ORDER BY c.name ASC;
  `;
  const result = await client.query(query, [userId]);
  return result.rows;
}
