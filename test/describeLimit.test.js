import test from 'node:test';
import assert from 'node:assert';
import { resetDatabase, createUser, createClub, makeOrganizer, startServer, signIn, closePool } from './helpers.js';
import { createApp } from '../src/app.js';

test.after(async () => {
  await closePool();
});

test('R4: after 10 model suggestions in 15 minutes the same organizer gets 429', async () => {
  await resetDatabase();
  const server = await startServer(createApp());
  const baseUrl = server.baseUrl;

  const club = await createClub('Club One');
  const org = await createUser('org@example.com', 'organizer', 'Password123!');
  await makeOrganizer(org.id, club.id);
  const cookie = await signIn(baseUrl, 'org@example.com', 'Password123!');

  const eventData = {
    clubId: club.id,
    title: 'New Event',
    eventDate: new Date(Date.now() + 5 * 86400000).toISOString(),
    place: 'Main Hall'
  };

  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    for (let i = 0; i < 10; i++) {
      const res = await fetch(`${baseUrl}/api/events/describe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(eventData),
        signal: AbortSignal.timeout(5000)
      });
      assert.strictEqual(res.status, 200);
    }

    const res11 = await fetch(`${baseUrl}/api/events/describe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(eventData),
      signal: AbortSignal.timeout(5000)
    });
    assert.strictEqual(res11.status, 429);
    const data11 = await res11.json();
    assert.strictEqual(data11.error, 'TooManyRequests');
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
    await server.close();
  }
});
