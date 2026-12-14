import test from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, createEvent, closePool, makeOrganizer } from './helpers.js';
import * as eventService from '../src/services/eventService.js';
import {
  EventNotFound,
  EventInPast,
  EventFull,
  AlreadySignedUp,
  SignUpNotFound,
  NotOwner,
  InvalidEventInput
} from '../src/services/errors.js';

test.before(async () => {
  await resetDatabase();
});

test.after(async () => {
  await closePool();
});

test('AC-2: sign-up adds one row and increments count', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('member@example.com', 'member');

  const beforeEvents = await eventService.getUpcomingEvents(user.id);
  const beforeFree = beforeEvents.find(e => e.id === event.id).freePlaces;

  const signUp = await eventService.signUpForEvent(user.id, event.id);
  assert.ok(signUp);

  const afterEvents = await eventService.getUpcomingEvents(user.id);
  const afterFree = afterEvents.find(e => e.id === event.id).freePlaces;

  assert.strictEqual(afterFree, beforeFree - 1);

  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, user.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('AC-3: full event throws EventFull and adds no row', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 1 });
  const user1 = await createUser('user1@example.com', 'member');
  const user2 = await createUser('user2@example.com', 'member');

  await eventService.signUpForEvent(user1.id, event.id);

  await assert.rejects(
    async () => {
      await eventService.signUpForEvent(user2.id, event.id);
    },
    EventFull
  );

  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('AC-4 and AC-22: a second sign-up throws AlreadySignedUp and leaves one row', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member');

  await eventService.signUpForEvent(user.id, event.id);

  await assert.rejects(
    async () => {
      await eventService.signUpForEvent(user.id, event.id);
    },
    AlreadySignedUp
  );

  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, user.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('AC-5: cancelling my own sign-up removes the row', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member');

  const signUp = await eventService.signUpForEvent(user.id, event.id);
  await eventService.cancelSignUp(user.id, signUp.id);

  const res = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(res.rows.length, 0);
});

test('AC-11: two signUpForEvent calls at the same time for the last place', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 1 });
  const user1 = await createUser('user1@example.com', 'member');
  const user2 = await createUser('user2@example.com', 'member');

  const results = await Promise.allSettled([
    eventService.signUpForEvent(user1.id, event.id),
    eventService.signUpForEvent(user2.id, event.id)
  ]);

  const fulfilled = results.filter(r => r.status === 'fulfilled');
  const rejected = results.filter(r => r.status === 'rejected');

  assert.strictEqual(fulfilled.length, 1);
  assert.strictEqual(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof EventFull);

  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('AC-20: an event id that does not exist and the id "abc" throw EventNotFound', async () => {
  await resetDatabase();
  const user = await createUser('user@example.com', 'member');

  await assert.rejects(
    async () => {
      await eventService.signUpForEvent(user.id, 999999);
    },
    EventNotFound
  );

  await assert.rejects(
    async () => {
      await eventService.signUpForEvent(user.id, 'abc');
    },
    EventNotFound
  );
});

test('AC-21: a past event throws EventInPast', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: -1, capacity: 5 });
  const user = await createUser('user@example.com', 'member');

  await assert.rejects(
    async () => {
      await eventService.signUpForEvent(user.id, event.id);
    },
    EventInPast
  );

  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(res.rows.length, 0);
});

test('AC-23: cancelling another user sign-up throws NotOwner and the row stays', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user1 = await createUser('user1@example.com', 'member');
  const user2 = await createUser('user2@example.com', 'member');

  const signUp = await eventService.signUpForEvent(user1.id, event.id);

  await assert.rejects(
    async () => {
      await eventService.cancelSignUp(user2.id, signUp.id);
    },
    NotOwner
  );

  const res = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('AC-25: a sign-up id that does not exist throws SignUpNotFound', async () => {
  await resetDatabase();
  const user = await createUser('user@example.com', 'member');

  await assert.rejects(
    async () => {
      await eventService.cancelSignUp(user.id, 999999);
    },
    SignUpNotFound
  );

  await assert.rejects(
    async () => {
      await eventService.cancelSignUp(user.id, 'abc');
    },
    SignUpNotFound
  );
});

test('AC-26: cancelling after the event date throws EventInPast and the row stays', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 2, capacity: 5 });
  const user = await createUser('user@example.com', 'member');

  const signUp = await eventService.signUpForEvent(user.id, event.id);

  await pool.query("UPDATE events SET event_date = NOW() - INTERVAL '1 day' WHERE id = $1", [event.id]);

  await assert.rejects(
    async () => {
      await eventService.cancelSignUp(user.id, signUp.id);
    },
    EventInPast
  );

  const res = await pool.query('SELECT * FROM sign_ups WHERE id = $1', [signUp.id]);
  assert.strictEqual(res.rows.length, 1);
});

test('getUpcomingEvents(userId) returns mySignUpId for an event I am signed up for and null otherwise', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const user = await createUser('user@example.com', 'member');

  let events = await eventService.getUpcomingEvents(user.id);
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].mySignUpId, null);

  const signUp = await eventService.signUpForEvent(user.id, event.id);

  events = await eventService.getUpcomingEvents(user.id);
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].mySignUpId, signUp.id);
});

test('updateEvent with null data rejects InvalidEventInput and does not change row', async () => {
  await resetDatabase();
  const club = await createClub();
  const org = await createUser('org@example.com', 'organizer');
  await makeOrganizer(org.id, club.id);
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });

  await assert.rejects(
    async () => {
      await eventService.updateEvent(org.id, event.id, null);
    },
    InvalidEventInput
  );

  const dbRes = await pool.query('SELECT title FROM events WHERE id = $1', [event.id]);
  assert.strictEqual(dbRes.rows[0].title, event.title);
});

test('getUpcomingEvents returns isOrganizer true for organizer and false for member', async () => {
  await resetDatabase();
  const club = await createClub();
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 5 });
  const organizer = await createUser('organizer@example.com', 'organizer');
  const member = await createUser('member@example.com', 'member');
  await makeOrganizer(organizer.id, club.id);

  const orgEvents = await eventService.getUpcomingEvents(organizer.id);
  const memberEvents = await eventService.getUpcomingEvents(member.id);

  const orgEv = orgEvents.find(e => e.id === event.id);
  const memEv = memberEvents.find(e => e.id === event.id);

  assert.strictEqual(orgEv.isOrganizer, true);
  assert.strictEqual(memEv.isOrganizer, false);
});
