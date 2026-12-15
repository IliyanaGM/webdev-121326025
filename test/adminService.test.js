import test, { after, beforeEach, mock } from 'node:test';
import assert from 'node:assert';
import pool from '../src/data/db.js';
import { resetDatabase, createUser, createClub, makeOrganizer, closePool } from './helpers.js';
import { listClubs, createClub as serviceCreateClub, updateClub, addOrganizer, removeOrganizer } from '../src/services/adminService.js';
import { createEvent as serviceCreateEvent } from '../src/services/eventService.js';

after(async () => { await closePool(); });

async function countClubs() {
  const res = await pool.query('SELECT COUNT(*)::int AS n FROM clubs');
  return res.rows[0].n;
}

async function countClubOrganizers() {
  const res = await pool.query('SELECT COUNT(*)::int AS n FROM club_organizers');
  return res.rows[0].n;
}

async function rejectsWith(fn, name) {
  await assert.rejects(fn, (err) => {
    assert.strictEqual(err.name, name);
    return true;
  });
}

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

test("AC-37: createClub by admin returns the club and listClubs has it", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'New Club' });
  assert.ok(club.id);
  assert.strictEqual(club.name, 'New Club');

  const clubs = await listClubs(admin.id);
  assert.strictEqual(clubs.length, 1);
  assert.strictEqual(clubs[0].id, club.id);
  assert.strictEqual(clubs[0].name, 'New Club');
  assert.deepStrictEqual(clubs[0].organizers, []);
});

test("AC-38: empty name -> InvalidClubInput, existing name -> ClubNameTaken; clubs row count unchanged in both", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  await serviceCreateClub(admin.id, { name: 'Existing Club' });
  const countBefore = await countClubs();

  await rejectsWith(async () => {
    await serviceCreateClub(admin.id, { name: '' });
  }, 'InvalidClubInput');

  await rejectsWith(async () => {
    await serviceCreateClub(admin.id, { name: '   ' });
  }, 'InvalidClubInput');

  await rejectsWith(async () => {
    await serviceCreateClub(admin.id, { name: 'Existing Club' });
  }, 'ClubNameTaken');

  const countAfter = await countClubs();
  assert.strictEqual(countAfter, countBefore);
});

test("AC-39: addOrganizer by e-mail (upper case + spaces in the input still works) -> row in club_organizers, listClubs shows the user, and createEvent for that club by that user now succeeds", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });

  await addOrganizer(admin.id, club.id, '  MEMBER@EXAMPLE.COM  ');

  const clubs = await listClubs(admin.id);
  assert.strictEqual(clubs[0].organizers.length, 1);
  assert.strictEqual(clubs[0].organizers[0].id, member.id);
  assert.strictEqual(clubs[0].organizers[0].email, 'member@example.com');

  const eventData = {
    clubId: club.id,
    title: 'Workshop',
    description: 'Testing',
    eventDate: inDays(5),
    place: 'Room 1',
    capacity: 10
  };
  const event = await serviceCreateEvent(member.id, eventData);
  assert.ok(event.id);
});

test("AC-40: unknown e-mail -> UserNotFound, same person twice -> AlreadyOrganizer, club id 999999 and 'abc' -> ClubNotFound; club_organizers count unchanged", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });
  await addOrganizer(admin.id, club.id, 'member@example.com');

  const countBefore = await countClubOrganizers();

  await rejectsWith(async () => {
    await addOrganizer(admin.id, club.id, 'unknown@example.com');
  }, 'UserNotFound');

  await rejectsWith(async () => {
    await addOrganizer(admin.id, club.id, 'member@example.com');
  }, 'AlreadyOrganizer');

  await rejectsWith(async () => {
    await addOrganizer(admin.id, 999999, 'member@example.com');
  }, 'ClubNotFound');

  await rejectsWith(async () => {
    await addOrganizer(admin.id, 'abc', 'member@example.com');
  }, 'ClubNotFound');

  const countAfter = await countClubOrganizers();
  assert.strictEqual(countAfter, countBefore);
});

test("AC-41: removeOrganizer -> row gone, not listed, and createEvent by that user now throws NotClubOrganizer; removing someone who is not an organizer -> OrganizerNotFound", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });
  await addOrganizer(admin.id, club.id, 'member@example.com');

  await removeOrganizer(admin.id, club.id, member.id);

  const clubs = await listClubs(admin.id);
  assert.strictEqual(clubs[0].organizers.length, 0);

  const eventData = {
    clubId: club.id,
    title: 'Workshop',
    description: 'Testing',
    eventDate: inDays(5),
    place: 'Room 1',
    capacity: 10
  };
  await rejectsWith(async () => {
    await serviceCreateEvent(member.id, eventData);
  }, 'NotClubOrganizer');

  await rejectsWith(async () => {
    await removeOrganizer(admin.id, club.id, member.id);
  }, 'OrganizerNotFound');

  await rejectsWith(async () => {
    await removeOrganizer(admin.id, club.id, 'abc');
  }, 'OrganizerNotFound');

  await rejectsWith(async () => {
    await removeOrganizer(admin.id, 999999, member.id);
  }, 'ClubNotFound');
});

test("AC-42: a member and an organizer calling each of the four functions -> NotAdmin; nothing changes", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const organizer = await createUser('organizer@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });
  await makeOrganizer(organizer.id, club.id);

  const clubsBefore = await countClubs();
  const orgsBefore = await countClubOrganizers();

  for (const user of [member, organizer]) {
    await rejectsWith(async () => {
      await listClubs(user.id);
    }, 'NotAdmin');

    await rejectsWith(async () => {
      await serviceCreateClub(user.id, { name: 'Unauthorized Club' });
    }, 'NotAdmin');

    await rejectsWith(async () => {
      await addOrganizer(user.id, club.id, 'member@example.com');
    }, 'NotAdmin');

    await rejectsWith(async () => {
      await removeOrganizer(user.id, club.id, member.id);
    }, 'NotAdmin');
  }

  const clubsAfter = await countClubs();
  const orgsAfter = await countClubOrganizers();
  assert.strictEqual(clubsAfter, clubsBefore);
  assert.strictEqual(orgsAfter, orgsBefore);
});

test("AC-38: createClub without a name is refused", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  await rejectsWith(async () => {
    await serviceCreateClub(admin.id, {});
  }, 'InvalidClubInput');
});

test("AC-40: addOrganizer without an e-mail is refused", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });
  await rejectsWith(async () => {
    await addOrganizer(admin.id, club.id, undefined);
  }, 'UserNotFound');
});

test("createClub rethrows database errors other than 23505", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const originalQuery = pool.query;
  mock.method(pool, 'query', async (sql, params) => {
    if (typeof sql === 'string' && sql.includes('INSERT INTO clubs')) {
      const err = new Error('Database error');
      err.code = 'XX000';
      throw err;
    }
    return originalQuery.call(pool, sql, params);
  });
  try {
    await assert.rejects(
      async () => {
        await serviceCreateClub(admin.id, { name: 'Test Club' });
      },
      (err) => err.code === 'XX000'
    );
  } finally {
    mock.restoreAll();
  }
});

test("addOrganizer rethrows database errors other than 23505", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Coding Club' });
  const originalQuery = pool.query;
  mock.method(pool, 'query', async (sql, params) => {
    if (typeof sql === 'string' && sql.includes('INSERT INTO club_organizers')) {
      const err = new Error('Database error');
      err.code = 'XX000';
      throw err;
    }
    return originalQuery.call(pool, sql, params);
  });
  try {
    await assert.rejects(
      async () => {
        await addOrganizer(admin.id, club.id, member.email);
      },
      (err) => err.code === 'XX000'
    );
  } finally {
    mock.restoreAll();
  }
});

test("AC-44: createClub(admin.id, { name: 'Chess Club', description: '  Weekly games  ' }) returns description 'Weekly games'; listClubs shows it", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Chess Club', description: '  Weekly games  ' });
  assert.strictEqual(club.description, 'Weekly games');

  const clubs = await listClubs(admin.id);
  assert.strictEqual(clubs[0].description, 'Weekly games');
});

test("AC-44: createClub without description -> description ''", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Chess Club' });
  assert.strictEqual(club.description, '');
});

test("AC-44: description of 501 characters -> InvalidClubInput, clubs count unchanged", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const countBefore = await countClubs();

  await rejectsWith(async () => {
    await serviceCreateClub(admin.id, { name: 'Chess Club', description: 'a'.repeat(501) });
  }, 'InvalidClubInput');

  const countAfter = await countClubs();
  assert.strictEqual(countAfter, countBefore);
});

test("AC-46: new clubs get different 8-character join codes and listClubs shows joinCode", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club1 = await serviceCreateClub(admin.id, { name: 'Club One' });
  const club2 = await serviceCreateClub(admin.id, { name: 'Club Two' });

  assert.match(club1.joinCode, /^[A-Z0-9]{8}$/);
  assert.match(club2.joinCode, /^[A-Z0-9]{8}$/);
  assert.notStrictEqual(club1.joinCode, club2.joinCode);

  const clubs = await listClubs(admin.id);
  const found1 = clubs.find(c => c.id === club1.id);
  const found2 = clubs.find(c => c.id === club2.id);
  assert.strictEqual(found1.joinCode, club1.joinCode);
  assert.strictEqual(found2.joinCode, club2.joinCode);
});

test("AC-50: updateClub by admin updates name and description successfully", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Old Name', description: 'Old Desc' });
  const updated = await updateClub(admin.id, club.id, { name: 'New Name', description: 'New Desc' });
  assert.strictEqual(updated.id, club.id);
  assert.strictEqual(updated.name, 'New Name');
  assert.strictEqual(updated.description, 'New Desc');
});

test("AC-50: keeping the same name and changing only the description works", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Chess Club', description: 'Old Desc' });
  const updated = await updateClub(admin.id, club.id, { name: 'Chess Club', description: 'Updated Desc' });
  assert.strictEqual(updated.name, 'Chess Club');
  assert.strictEqual(updated.description, 'Updated Desc');
});

test("AC-50: updateClub keeps the join code", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  const originalJoinCode = club.joinCode;
  const updated = await updateClub(admin.id, club.id, { name: 'Club Two', description: 'New Desc' });
  assert.strictEqual(updated.joinCode, originalJoinCode);
});

test("AC-50: updateClub trims name and description", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  const updated = await updateClub(admin.id, club.id, { name: '  Trimmed Name  ', description: '  Trimmed Desc  ' });
  assert.strictEqual(updated.name, 'Trimmed Name');
  assert.strictEqual(updated.description, 'Trimmed Desc');
});

test("AC-50: updateClub with empty name throws InvalidClubInput", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: '', description: 'Desc' });
  }, 'InvalidClubInput');
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: '   ', description: 'Desc' });
  }, 'InvalidClubInput');
});

test("AC-50: updateClub with description over 500 characters throws InvalidClubInput", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: 'Club One', description: 'a'.repeat(501) });
  }, 'InvalidClubInput');
});

test("AC-50: updateClub with duplicate name throws ClubNameTaken", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  await serviceCreateClub(admin.id, { name: 'Club A' });
  const clubB = await serviceCreateClub(admin.id, { name: 'Club B' });
  await rejectsWith(async () => {
    await updateClub(admin.id, clubB.id, { name: 'Club A', description: 'Desc' });
  }, 'ClubNameTaken');
});

test("AC-50: updateClub with unknown or invalid club id throws ClubNotFound", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  await rejectsWith(async () => {
    await updateClub(admin.id, 999999, { name: 'Name', description: 'Desc' });
  }, 'ClubNotFound');
  await rejectsWith(async () => {
    await updateClub(admin.id, 'abc', { name: 'Name', description: 'Desc' });
  }, 'ClubNotFound');
});

test("AC-50: updateClub by non-admin throws NotAdmin", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const member = await createUser('member@example.com', 'member');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  await rejectsWith(async () => {
    await updateClub(member.id, club.id, { name: 'New Name', description: 'Desc' });
  }, 'NotAdmin');
});

test("AC-50: updateClub rethrows non-23505 database errors", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  const originalQuery = pool.query;
  mock.method(pool, 'query', async (sql, params) => {
    if (typeof sql === 'string' && sql.includes('UPDATE clubs')) {
      const err = new Error('Database error');
      err.code = 'XX000';
      throw err;
    }
    return originalQuery.call(pool, sql, params);
  });
  try {
    await assert.rejects(
      async () => {
        await updateClub(admin.id, club.id, { name: 'New Name', description: 'Desc' });
      },
      (err) => err.code === 'XX000'
    );
  } finally {
    mock.restoreAll();
  }
});

test("AC-50: updateClub without a description keeps the current one", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One', description: 'Original Desc' });
  const updated = await updateClub(admin.id, club.id, { name: 'New Name' });
  assert.strictEqual(updated.name, 'New Name');
  assert.strictEqual(updated.description, 'Original Desc');
});

test("AC-50: updateClub with a name that is not a string throws InvalidClubInput", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: 123, description: 'Desc' });
  }, 'InvalidClubInput');
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: null, description: 'Desc' });
  }, 'InvalidClubInput');
});

test("AC-50: updateClub with a description that is not a string throws InvalidClubInput", async () => {
  await resetDatabase();
  const admin = await createUser('admin@example.com', 'admin');
  const club = await serviceCreateClub(admin.id, { name: 'Club One' });
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: 'New Name', description: 123 });
  }, 'InvalidClubInput');
  await rejectsWith(async () => {
    await updateClub(admin.id, club.id, { name: 'New Name', description: {} });
  }, 'InvalidClubInput');
});
