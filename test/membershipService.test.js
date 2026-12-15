import test, { after } from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, closePool } from './helpers.js';
import { joinClub } from '../src/services/membershipService.js';
import { InvalidJoinCode, AlreadyMember } from '../src/services/errors.js';

after(async () => { await closePool(); });

async function countClubMembers(clubId) {
  const res = await pool.query('SELECT COUNT(*)::int AS n FROM club_members WHERE club_id = $1', [clubId]);
  return res.rows[0].n;
}

test("AC-47: '  abcd1234 ' joins the club whose code is 'ABCD1234', returns { id, name }, one club_members row", async () => {
  await resetDatabase();
  const club = await createClub('Coding Club');
  await pool.query("UPDATE clubs SET join_code = 'ABCD1234' WHERE id = $1", [club.id]);
  const user = await createUser('member@example.com', 'member');

  const result = await joinClub(user.id, '  abcd1234 ');
  assert.strictEqual(result.id, club.id);
  assert.strictEqual(result.name, 'Coding Club');

  const count = await countClubMembers(club.id);
  assert.strictEqual(count, 1);
});

test("AC-47: unknown code -> InvalidJoinCode, no row; joining twice -> AlreadyMember, still one row", async () => {
  await resetDatabase();
  const club = await createClub('Coding Club');
  await pool.query("UPDATE clubs SET join_code = 'ABCD1234' WHERE id = $1", [club.id]);
  const user = await createUser('member@example.com', 'member');

  await assert.rejects(
    async () => {
      await joinClub(user.id, 'UNKNOWN99');
    },
    InvalidJoinCode
  );
  assert.strictEqual(await countClubMembers(club.id), 0);

  await joinClub(user.id, 'ABCD1234');
  assert.strictEqual(await countClubMembers(club.id), 1);

  await assert.rejects(
    async () => {
      await joinClub(user.id, 'ABCD1234');
    },
    AlreadyMember
  );
  assert.strictEqual(await countClubMembers(club.id), 1);
});
