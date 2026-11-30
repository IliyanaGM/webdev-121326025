import pool from './db.js';

export async function findAllEventsWithSignUps(client = pool) {
  const query = `
    SELECT 
      e.id, 
      e.title, 
      e.description,
      e.event_date, 
      e.place, 
      e.capacity,
      e.club_id,
      COUNT(s.id) AS sign_ups_count
    FROM events e
    LEFT JOIN sign_ups s ON e.id = s.event_id
    GROUP BY e.id
    ORDER BY e.event_date ASC;
  `;
  const result = await client.query(query);
  return result.rows;
}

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
      COUNT(s.id) AS sign_ups_count,
      (SELECT su.id FROM sign_ups su WHERE su.event_id = e.id AND su.user_id = $1) AS my_sign_up_id
    FROM events e
    LEFT JOIN sign_ups s ON e.id = s.event_id
    WHERE e.event_date > NOW()
    GROUP BY e.id
    ORDER BY e.event_date ASC;
  `;
  const result = await client.query(query, [userId]);
  return result.rows;
}
