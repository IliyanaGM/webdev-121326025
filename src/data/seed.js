import bcrypt from 'bcryptjs';
import pool from './db.js';

export async function runSeeds({ demoUsers = process.env.NODE_ENV !== 'production', organizerEmail = process.env.ORGANIZER_EMAIL, adminEmail = process.env.ADMIN_EMAIL } = {}) {
  const client = await pool.connect();
  try {
    // Seed club
    await client.query(`
      INSERT INTO clubs (name) VALUES ('Coding Club')
      ON CONFLICT (name) DO NOTHING;
    `);

    const clubRes = await client.query('SELECT id FROM clubs WHERE name = $1', ['Coding Club']);
    const clubId = clubRes.rows[0].id;

    if (demoUsers) {
      // Seed users (admin, organizer, and member) with password "Password123!"
      const passwordHash = await bcrypt.hash('Password123!', 10);

      await client.query(`
        INSERT INTO users (email, password_hash, name, role)
        VALUES 
          ('admin@example.com', $1, 'Admin User', 'admin'),
          ('organizer@example.com', $1, 'Alice Organizer', 'organizer'),
          ('member@example.com', $1, 'Bob Member', 'member')
        ON CONFLICT (email) DO NOTHING;
      `, [passwordHash]);

      // Seed Chess Club and Book Club with descriptions
      await client.query(`
        INSERT INTO clubs (name, description)
        VALUES 
          ('Chess Club', 'Tactical training, friendly matches, and tournament preparation for players of all skill levels, from absolute beginners to grandmasters.'),
          ('Book Club', 'Monthly gatherings to discuss contemporary fiction, non-fiction, sci-fi, and thought-provoking literature over coffee and snacks.')
        ON CONFLICT (name) DO NOTHING;
      `);

      const chessRes = await client.query('SELECT id FROM clubs WHERE name = $1', ['Chess Club']);
      const chessClubId = chessRes.rows[0].id;

      const bookRes = await client.query('SELECT id FROM clubs WHERE name = $1', ['Book Club']);
      const bookClubId = bookRes.rows[0].id;

      // Update Coding Club description in dev seed
      await client.query(`
        UPDATE clubs SET description = 'A community for software developers and programming enthusiasts to collaborate on projects, share knowledge, and build cool apps together.'
        WHERE name = 'Coding Club' AND (description = '' OR description IS NULL);
      `);

      // Rights come only from club_organizers, never from users.role
      await client.query(`
        INSERT INTO club_organizers (club_id, user_id)
        SELECT $1, id FROM users WHERE email = 'organizer@example.com'
        ON CONFLICT (club_id, user_id) DO NOTHING;
      `, [clubId]);

      await client.query(`
        INSERT INTO club_members (club_id, user_id)
        SELECT $1, id FROM users WHERE email = 'member@example.com'
        ON CONFLICT (club_id, user_id) DO NOTHING;
      `, [clubId]);

      // Seed 4 demo future events across Chess Club and Book Club (idempotent per event)
      const makeDate = (daysAhead) => {
        const d = new Date();
        d.setUTCDate(d.getUTCDate() + daysAhead);
        d.setUTCHours(16, 30, 0, 0);
        return d;
      };

      const demoEvents = [
        { clubId: chessClubId, title: 'Opening Traps and Tactical Motifs', description: 'Master tactical combinations and aggressive opening lines to surprise your opponents.', date: makeDate(17), place: 'Student Union Lounge', capacity: 16 },
        { clubId: chessClubId, title: 'Rapid Chess Tournament Kickoff', description: 'Swiss-system rapid chess tournament with prizes for the top three finishers.', date: makeDate(24), place: 'Main Hall Room 3', capacity: 32 },
        { clubId: bookClubId, title: 'Sci-Fi Book Discussion: Dune', description: 'Discussion on Frank Herbert\'s masterwork of science fiction and politics.', date: makeDate(31), place: 'Library Conference Room B', capacity: 15 },
        { clubId: bookClubId, title: 'Poetry Reading and Open Mic Night', description: 'Share original poetry or favorite verses in a cozy, welcoming atmosphere with tea.', date: makeDate(38), place: 'Campus Cafe Stage', capacity: 5 }
      ];

      for (const ev of demoEvents) {
        const existing = await client.query('SELECT id FROM events WHERE club_id = $1 AND title = $2', [ev.clubId, ev.title]);
        if (existing.rows.length === 0) {
          await client.query(`
            INSERT INTO events (club_id, title, description, event_date, place, capacity)
            VALUES ($1, $2, $3, $4, $5, $6);
          `, [ev.clubId, ev.title, ev.description, ev.date, ev.place, ev.capacity]);
        }
      }
    }

    if (organizerEmail) {
      const normalizedEmail = organizerEmail.trim().toLowerCase();
      const userRes = await client.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
      if (userRes.rows.length > 0) {
        const userId = userRes.rows[0].id;
        await client.query(`
          INSERT INTO club_organizers (club_id, user_id)
          VALUES ($1, $2)
          ON CONFLICT (club_id, user_id) DO NOTHING;
        `, [clubId, userId]);
      } else {
        console.log(`Organizer email not found in users: ${organizerEmail}`);
      }
    }

    if (adminEmail) {
      const normalizedEmail = adminEmail.trim().toLowerCase();
      const userRes = await client.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
      if (userRes.rows.length > 0) {
        const userId = userRes.rows[0].id;
        await client.query(`
          UPDATE users SET role = 'admin' WHERE id = $1;
        `, [userId]);
      } else {
        console.log(`Admin email not found in users: ${adminEmail}`);
      }
    }

    // Seed events: 3 future events (30, 45, 60 days), 1 past event
    const now = new Date();
    const future1 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const future2 = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);
    const future3 = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const past1 = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);

    const eventsCount = await client.query('SELECT COUNT(*) FROM events WHERE club_id = $1', [clubId]);
    if (parseInt(eventsCount.rows[0].count, 10) === 0) {
      await client.query(`
        INSERT INTO events (club_id, title, description, event_date, place, capacity)
        VALUES 
          ($1, 'Node.js Intro Workshop', 'Learn the basics of Node.js and Express.', $2, 'Room 101', 20),
          ($1, 'Advanced Database Design', 'Deep dive into PostgreSQL indexing and schemas.', $3, 'Lab 3', 15),
          ($1, 'Hackathon Kickoff', 'Build amazing apps in 24 hours.', $4, 'Auditorium', 50),
          ($1, 'Past Meetup: Git Basics', 'Introduction to Git and GitHub.', $5, 'Room 102', 30);
      `, [clubId, future1, future2, future3, past1]);
      console.log('Seeded events successfully.');
    }
  } catch (err) {
    console.error('Seeding failed:', err);
    throw err;
  } finally {
    client.release();
  }
}
