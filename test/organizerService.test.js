import test, { after } from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, createEvent, makeOrganizer, makeMember, closePool } from './helpers.js';
import { createEvent as serviceCreateEvent, updateEvent, listSignUpsForEvent, deleteEvent } from '../src/services/eventService.js';

after(async () => { await closePool(); });

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

async function countEvents() {
  const res = await pool.query('SELECT COUNT(*)::int AS n FROM events');
  return res.rows[0].n;
}

async function readEvent(id) {
  const res = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
  return res.rows[0];
}

async function signUp(eventId, userId) {
  await pool.query('INSERT INTO sign_ups (event_id, user_id) VALUES ($1, $2)', [eventId, userId]);
}

async function rejectsWith(fn, name) {
  await assert.rejects(fn, (err) => {
    assert.strictEqual(err.name, name);
    return true;
  });
}

// Two clubs: org1 organizes club1, org2 organizes club2, member organizes nothing.
async function setup() {
  await resetDatabase();
  const club1 = await createClub('Club One');
  const club2 = await createClub('Club Two');
  const org1 = await createUser('org1@example.com', 'organizer');
  const org2 = await createUser('org2@example.com', 'organizer');
  const member = await createUser('member@example.com', 'member');
  await makeOrganizer(org1.id, club1.id);
  await makeOrganizer(org2.id, club2.id);
  return { club1, club2, org1, org2, member };
}

const validEvent = (clubId) => ({
  clubId, title: 'Workshop', description: 'Bring a laptop', eventDate: inDays(5), place: 'Room 101', capacity: 10
});

test('AC-6: an organizer creates an event for their club and one row appears', async () => {
  const { club1, org1 } = await setup();
  const before = await countEvents();
  const event = await serviceCreateEvent(org1.id, validEvent(club1.id));
  assert.ok(event.id);
  assert.strictEqual(event.club_id, club1.id);
  assert.strictEqual(event.title, 'Workshop');
  assert.strictEqual(await countEvents(), before + 1);
});

test('AC-8: a member who creates an event gets NotClubOrganizer and no row appears', async () => {
  const { club1, member } = await setup();
  const before = await countEvents();
  await rejectsWith(() => serviceCreateEvent(member.id, validEvent(club1.id)), 'NotClubOrganizer');
  assert.strictEqual(await countEvents(), before);
});

test('AC-8: a member with bad data still gets NotClubOrganizer, not InvalidEventInput', async () => {
  const { club1, member } = await setup();
  await rejectsWith(() => serviceCreateEvent(member.id, { ...validEvent(club1.id), title: '' }), 'NotClubOrganizer');
});

test('AC-31: an organizer of another club cannot create, edit or list sign-ups, and nothing changes', async () => {
  const { club1, org2 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const before = await countEvents();
  await rejectsWith(() => serviceCreateEvent(org2.id, validEvent(club1.id)), 'NotClubOrganizer');
  await rejectsWith(() => updateEvent(org2.id, event.id, { ...validEvent(club1.id), place: 'Elsewhere' }), 'NotClubOrganizer');
  await rejectsWith(() => listSignUpsForEvent(org2.id, event.id), 'NotClubOrganizer');
  assert.strictEqual(await countEvents(), before);
  assert.strictEqual((await readEvent(event.id)).place, event.place);
});

test('AC-31: a club that does not exist gives NotClubOrganizer', async () => {
  const { org1 } = await setup();
  await rejectsWith(() => serviceCreateEvent(org1.id, validEvent(999999)), 'NotClubOrganizer');
});

test('AC-30: empty title or place, a date not in the future, bad places or no clubId give InvalidEventInput', async () => {
  const { club1, org1 } = await setup();
  const before = await countEvents();
  const bad = [
    { title: '' },
    { title: '   ' },
    { place: '' },
    { eventDate: inDays(-1) },
    { eventDate: 'not a date' },
    { capacity: 0 },
    { capacity: 2.5 },
    { capacity: 'ten' },
    { clubId: undefined },
    { clubId: 'abc' }
  ];
  for (const change of bad) {
    await rejectsWith(() => serviceCreateEvent(org1.id, { ...validEvent(club1.id), ...change }), 'InvalidEventInput');
  }
  assert.strictEqual(await countEvents(), before);
});

test('AC-30: updateEvent with an empty place gives InvalidEventInput and the row does not change', async () => {
  const { club1, org1 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  await rejectsWith(() => updateEvent(org1.id, event.id, { ...validEvent(club1.id), place: '' }), 'InvalidEventInput');
  assert.strictEqual((await readEvent(event.id)).place, event.place);
});

test('AC-7: an organizer changes the place and the row shows the new place', async () => {
  const { club1, org1 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const updated = await updateEvent(org1.id, event.id, { ...validEvent(club1.id), place: 'New Room 202', capacity: 15 });
  assert.strictEqual(updated.place, 'New Room 202');
  const row = await readEvent(event.id);
  assert.strictEqual(row.place, 'New Room 202');
  assert.strictEqual(row.capacity, 15);
});

test('AC-32: an event id that does not exist or "abc" gives EventNotFound', async () => {
  const { club1, org1 } = await setup();
  for (const id of [999999, 'abc']) {
    await rejectsWith(() => updateEvent(org1.id, id, validEvent(club1.id)), 'EventNotFound');
    await rejectsWith(() => listSignUpsForEvent(org1.id, id), 'EventNotFound');
  }
});

test('AC-33: places below the members already signed up give CapacityBelowSignUps and the row keeps its places', async () => {
  const { club1, org1, member } = await setup();
  const other = await createUser('other@example.com', 'member');
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  await signUp(event.id, member.id);
  await signUp(event.id, other.id);
  await rejectsWith(() => updateEvent(org1.id, event.id, { ...validEvent(club1.id), capacity: 1 }), 'CapacityBelowSignUps');
  assert.strictEqual((await readEvent(event.id)).capacity, 5);
  const ok = await updateEvent(org1.id, event.id, { ...validEvent(club1.id), capacity: 2 });
  assert.strictEqual(ok.capacity, 2);
});

test('AC-34: editing an event whose date has passed gives EventInPast and the row does not change', async () => {
  const { club1, org1 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: -2, capacity: 5 });
  await rejectsWith(() => updateEvent(org1.id, event.id, { ...validEvent(club1.id), place: 'Moved' }), 'EventInPast');
  assert.strictEqual((await readEvent(event.id)).place, event.place);
});

test('AC-9: the organizer sees the names of signed-up members; a member gets NotClubOrganizer', async () => {
  const { club1, org1, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  await signUp(event.id, member.id);
  const list = await listSignUpsForEvent(org1.id, event.id);
  assert.strictEqual(list.length, 1);
  assert.strictEqual(typeof list[0].name, 'string');
  assert.ok(list[0].name.length > 0);
  await rejectsWith(() => listSignUpsForEvent(member.id, event.id), 'NotClubOrganizer');
});

import { getEvent, listMyClubs } from '../src/services/eventService.js';

test('AC-9: getEvent for an organizer returns canManage true and event details with signUpCount and freePlaces', async () => {
  const { club1, org1, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  await signUp(event.id, member.id);
  const result = await getEvent(org1.id, event.id);
  assert.strictEqual(result.canManage, true);
  assert.strictEqual(result.event.id, event.id);
  assert.strictEqual(result.event.title, event.title);
  assert.strictEqual(result.event.description, event.description);
  assert.ok(result.event.event_date);
  assert.strictEqual(result.event.place, event.place);
  assert.strictEqual(result.event.capacity, event.capacity);
  assert.strictEqual(result.event.signUpCount, 1);
  assert.strictEqual(result.event.freePlaces, 9);
});

test('AC-9: getEvent for a member returns canManage false and event details', async () => {
  const { club1, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  const result = await getEvent(member.id, event.id);
  assert.strictEqual(result.canManage, false);
  assert.strictEqual(result.event.id, event.id);
  assert.strictEqual(typeof result.event.signUpCount, 'number');
  assert.strictEqual(typeof result.event.freePlaces, 'number');
});

test('AC-9: getEvent for id 999999 and "abc" throws EventNotFound', async () => {
  const { org1 } = await setup();
  for (const id of [999999, 'abc']) {
    await rejectsWith(() => getEvent(org1.id, id), 'EventNotFound');
  }
});

test('AC-44: getEvent returns the club name and description', async () => {
  await resetDatabase();
  const clubRes = await pool.query("INSERT INTO clubs (name, description) VALUES ('Chess Club', 'Weekly games') RETURNING id, name, description");
  const club = clubRes.rows[0];
  const event = await createEvent(club.id, { daysFromNow: 5, capacity: 10 });
  const user = await createUser('user@example.com', 'member');
  const result = await getEvent(user.id, event.id);
  assert.strictEqual(result.event.clubName, 'Chess Club');
  assert.strictEqual(result.event.clubDescription, 'Weekly games');
});

test('AC-9: listMyClubs returns organizing clubs for organizer and empty array for member', async () => {
  const { club1, org1, member } = await setup();
  const orgClubs = await listMyClubs(org1.id);
  assert.deepStrictEqual(orgClubs, [{ id: club1.id, name: club1.name }]);

  const memberClubs = await listMyClubs(member.id);
  assert.deepStrictEqual(memberClubs, []);
});

import { signUpForEvent } from '../src/services/eventService.js';

test('AC-36: org1 calling signUpForEvent for an event of club1 throws OrganizerCannotSignUp, and sign_ups has no row for org1 and that event', async () => {
  const { club1, org1 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  await rejectsWith(() => signUpForEvent(org1.id, event.id), 'OrganizerCannotSignUp');
  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, org1.id]);
  assert.strictEqual(res.rows.length, 0);
});

test('AC-36: org2 (organizer of club2) calling signUpForEvent for the same club1 event succeeds, and sign_ups has one row for org2 and that event', async () => {
  const { club1, org2 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });
  await makeMember(org2.id, club1.id);
  await signUpForEvent(org2.id, event.id);
  const res = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1 AND user_id = $2', [event.id, org2.id]);
  assert.strictEqual(res.rows.length, 1);
});

import { suggestEventDescription } from '../src/services/eventService.js';

test('AC-12: suggestEventDescription by a member throws NotClubOrganizer and the fake client is never called', async () => {
  const { club1, member } = await setup();
  let callCount = 0;
  const fakeClient = {
    async generate() {
      callCount++;
      return 'suggestion';
    }
  };
  await rejectsWith(
    () => suggestEventDescription(member.id, {
      clubId: club1.id,
      title: 'Event',
      eventDate: inDays(5),
      place: 'Place',
      notes: 'Notes'
    }, { client: fakeClient }),
    'NotClubOrganizer'
  );
  assert.strictEqual(callCount, 0);
});

test('AC-12: suggestEventDescription by the organizer, with a fake client, returns the fake\'s text', async () => {
  const { club1, org1 } = await setup();
  const fakeClient = {
    async generate() {
      return 'Organized event suggestion text.';
    }
  };
  const result = await suggestEventDescription(org1.id, {
    clubId: club1.id,
    title: 'Event',
    eventDate: inDays(5),
    place: 'Place',
    notes: 'Notes'
  }, { client: fakeClient });
  assert.deepStrictEqual(result, { suggestion: 'Organized event suggestion text.' });
});

test('AC-45: organizer deletes an upcoming event, event row and sign-up rows are gone', async () => {
  const { club1, org1, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  await signUp(event.id, member.id);
  await deleteEvent(org1.id, event.id);
  assert.strictEqual(await readEvent(event.id), undefined);
  const signUps = await pool.query('SELECT * FROM sign_ups WHERE event_id = $1', [event.id]);
  assert.strictEqual(signUps.rows.length, 0);
});

test('AC-45: member or organizer of another club cannot delete an event, throws NotClubOrganizer and event row stays', async () => {
  const { club1, org1, org2, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 5 });
  await rejectsWith(() => deleteEvent(member.id, event.id), 'NotClubOrganizer');
  await rejectsWith(() => deleteEvent(org2.id, event.id), 'NotClubOrganizer');
  assert.ok(await readEvent(event.id));
});

test('AC-45: non-existent id 999999 or "abc" gives EventNotFound', async () => {
  const { org1 } = await setup();
  for (const id of [999999, 'abc']) {
    await rejectsWith(() => deleteEvent(org1.id, id), 'EventNotFound');
  }
});

test('AC-45: deleting a past event gives EventInPast and event row stays', async () => {
  const { club1, org1 } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: -2, capacity: 5 });
  await rejectsWith(() => deleteEvent(org1.id, event.id), 'EventInPast');
  assert.ok(await readEvent(event.id));
});

test("AC-46: getEvent gives joinCode to an organizer of the club and not to a member", async () => {
  const { club1, org1, member } = await setup();
  const event = await createEvent(club1.id, { daysFromNow: 5, capacity: 10 });

  const orgEventResult = await getEvent(org1.id, event.id);
  assert.match(orgEventResult.event.joinCode, /^[A-Z0-9]{8}$/);

  const memberEventResult = await getEvent(member.id, event.id);
  assert.strictEqual(memberEventResult.event.joinCode, undefined);
});