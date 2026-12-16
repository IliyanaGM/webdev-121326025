import test from 'node:test';
import assert from 'node:assert';
import { resetDatabase, createUser, createClub, makeOrganizer, closePool } from './helpers.js';
import { suggestEventDescription } from '../src/services/eventService.js';
import { InvalidEventInput } from '../src/services/errors.js';

test.after(async () => {
  await closePool();
});

test('R5: too long title, place or notes give InvalidEventInput and the model is never called', async () => {
  await resetDatabase();
  const club = await createClub('Club One');
  const org = await createUser('org@example.com', 'organizer');
  await makeOrganizer(org.id, club.id);

  let calls = 0;
  const fakeClient = {
    async generate() {
      calls++;
      return 'Nice event.';
    }
  };

  const eventDate = new Date(Date.now() + 5 * 86400000).toISOString();
  const base = {
    clubId: club.id,
    title: 'Chess night',
    eventDate,
    place: 'Room 1',
    notes: 'Bring boards'
  };

  await assert.rejects(
    () => suggestEventDescription(org.id, { ...base, title: 'a'.repeat(201) }, { client: fakeClient }),
    InvalidEventInput
  );

  await assert.rejects(
    () => suggestEventDescription(org.id, { ...base, place: 'a'.repeat(201) }, { client: fakeClient }),
    InvalidEventInput
  );

  await assert.rejects(
    () => suggestEventDescription(org.id, { ...base, notes: 'a'.repeat(1001) }, { client: fakeClient }),
    InvalidEventInput
  );

  assert.strictEqual(calls, 0);

  const res = await suggestEventDescription(org.id, {
    ...base,
    title: 'a'.repeat(200),
    place: 'a'.repeat(200),
    notes: 'a'.repeat(1000)
  }, { client: fakeClient });

  assert.deepStrictEqual(res, { suggestion: 'Nice event.' });
  assert.strictEqual(calls, 1);
});
