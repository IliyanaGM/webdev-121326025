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

export async function findClubById(id, client = pool) {
  const query = `
    SELECT id, name, description FROM clubs WHERE id = $1;
  `;
  const result = await client.query(query, [id]);
  return result.rows[0] || null;
}

export async function findClubByJoinCode(code, client = pool) {
  const query = `
    SELECT id, name FROM clubs WHERE join_code = $1;
  `;
  const result = await client.query(query, [code]);
  return result.rows[0] || null;
}

export async function insertClub(name, description, client = pool) {
  const query = `
    INSERT INTO clubs (name, description) VALUES ($1, $2) RETURNING id, name, description, join_code AS "joinCode";
  `;
  const result = await client.query(query, [name, description]);
  return result.rows[0];
}

export async function updateClub(id, name, description, client = pool) {
  const query = `
    UPDATE clubs
    SET name = $1, description = $2
    WHERE id = $3
    RETURNING id, name, description, join_code AS "joinCode";
  `;
  const result = await client.query(query, [name, description, id]);
  return result.rows[0] || null;
}

export async function findAllClubsWithOrganizers(client = pool) {
  const query = `
    SELECT
      c.id,
      c.name,
      c.description,
      c.join_code AS "joinCode",
      COALESCE(
        json_agg(
          json_build_object('id', u.id, 'name', u.name, 'email', u.email)
          ORDER BY u.email
        ) FILTER (WHERE u.id IS NOT NULL),
        '[]'
      ) AS organizers
    FROM clubs c
    LEFT JOIN club_organizers co ON c.id = co.club_id
    LEFT JOIN users u ON co.user_id = u.id
    GROUP BY c.id, c.name, c.description, c.join_code
    ORDER BY c.name ASC;
  `;
  const result = await client.query(query);
  return result.rows;
}

export async function insertClubOrganizer(clubId, userId, client = pool) {
  const query = `
    INSERT INTO club_organizers (club_id, user_id) VALUES ($1, $2);
  `;
  await client.query(query, [clubId, userId]);
}

export async function deleteClubOrganizer(clubId, userId, client = pool) {
  const query = `
    DELETE FROM club_organizers WHERE club_id = $1 AND user_id = $2;
  `;
  const result = await client.query(query, [clubId, userId]);
  return result.rowCount > 0;
}

export async function insertClubMember(clubId, userId, client = pool) {
  const query = `
    INSERT INTO club_members (club_id, user_id) VALUES ($1, $2);
  `;
  await client.query(query, [clubId, userId]);
}

export async function isMemberOfClub(userId, clubId, client = pool) {
  const query = `
    SELECT 1 FROM club_members
    WHERE user_id = $1 AND club_id = $2
    UNION
    SELECT 1 FROM club_organizers
    WHERE user_id = $1 AND club_id = $2;
  `;
  const result = await client.query(query, [userId, clubId]);
  return result.rows.length > 0;
}
