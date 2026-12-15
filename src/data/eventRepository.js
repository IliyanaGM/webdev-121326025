import pool from './db.js';

export async function findEventByIdForUpdate(client, eventId) {
  const query = `
    SELECT id, club_id, title, description, event_date, place, capacity
    FROM events
    WHERE id = $1
    FOR UPDATE;
  `;
  const result = await client.query(query, [eventId]);
  return result.rows[0] || null;
}

export async function findUpcomingEventsWithUserSignUps(userId, client = pool) {
  const query = `
    SELECT
      e.id,
      e.title,
      e.description,
      e.event_date,
      e.place,
      e.capacity,
      e.club_id,
      c.name AS club_name,
      COUNT(s.id) AS sign_ups_count,
      (SELECT su.id FROM sign_ups su WHERE su.event_id = e.id AND su.user_id = $1) AS my_sign_up_id,
      EXISTS (
        SELECT 1 FROM club_organizers co
        WHERE co.club_id = e.club_id AND co.user_id = $1
      ) AS is_organizer,
      EXISTS (
        SELECT 1 FROM club_members cm
        WHERE cm.club_id = e.club_id AND cm.user_id = $1
        UNION
        SELECT 1 FROM club_organizers co
        WHERE co.club_id = e.club_id AND co.user_id = $1
      ) AS is_member
    FROM events e
    JOIN clubs c ON c.id = e.club_id
    LEFT JOIN sign_ups s ON e.id = s.event_id
    WHERE e.event_date > NOW()
    GROUP BY e.id, c.id
    ORDER BY e.event_date ASC;
  `;
  const result = await client.query(query, [userId]);
  return result.rows;
}

export async function findEventWithSignUpCount(eventId, client = pool) {
  const query = `
    SELECT
      e.id,
      e.club_id,
      e.title,
      e.description,
      e.event_date,
      e.place,
      e.capacity,
      c.name AS club_name,
      c.description AS club_description,
      c.join_code AS join_code,
      COUNT(s.id)::int AS sign_up_count
    FROM events e
    JOIN clubs c ON c.id = e.club_id
    LEFT JOIN sign_ups s ON e.id = s.event_id
    WHERE e.id = $1
    GROUP BY e.id, c.id;
  `;
  const result = await client.query(query, [eventId]);
  if (result.rows.length === 0) return undefined;
  return result.rows[0];
}

export async function insertEvent({ clubId, title, description, eventDate, place, capacity }, client = pool) {
  const query = `
    INSERT INTO events (club_id, title, description, event_date, place, capacity)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, club_id, title, description, event_date, place, capacity;
  `;
  const result = await client.query(query, [clubId, title, description || null, eventDate, place, capacity]);
  return result.rows[0];
}

export async function updateEventById(eventId, { title, description, eventDate, place, capacity }, client = pool) {
  const query = `
    UPDATE events
    SET title = $1, description = $2, event_date = $3, place = $4, capacity = $5
    WHERE id = $6
    RETURNING id, club_id, title, description, event_date, place, capacity;
  `;
  const result = await client.query(query, [title, description || null, eventDate, place, capacity, eventId]);
  return result.rows[0];
}

export async function deleteEventById(eventId, client = pool) {
  await client.query('DELETE FROM events WHERE id = $1', [eventId]);
}
