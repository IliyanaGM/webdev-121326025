import { withTransaction } from '../data/db.js';
import { findEventByIdForUpdate, findUpcomingEventsWithUserSignUps, insertEvent, updateEventById, deleteEventById, findEventWithSignUpCount } from '../data/eventRepository.js';
import { insertSignUp, findSignUpByIdWithEvent, deleteSignUp, countSignUpsForEvent, findSignUp, findSignUpNamesForEvent } from '../data/signUpsRepository.js';
import { isOrganizerOfClub, findClubsOrganizedBy, isMemberOfClub } from '../data/clubRepository.js';
import { suggestDescription } from './describe.js';
import {
  EventNotFound,
  EventInPast,
  EventFull,
  AlreadySignedUp,
  SignUpNotFound,
  NotOwner,
  InvalidEventInput,
  NotClubOrganizer,
  CapacityBelowSignUps,
  OrganizerCannotSignUp,
  NotClubMember
} from './errors.js';

function isValidPositiveInteger(id) {
  if (typeof id === 'number') {
    return Number.isInteger(id) && id > 0;
  }
  if (typeof id === 'string') {
    if (!/^\d+$/.test(id)) return false;
    const num = parseInt(id, 10);
    return Number.isInteger(num) && num > 0;
  }
  return false;
}

function isTooLong(value, max) {
  return typeof value === 'string' && value.length > max;
}

function validateEventInput(data) {
  if (!data || typeof data !== 'object') {
    throw new InvalidEventInput();
  }
  const { title, place, eventDate, capacity } = data;

  if (typeof title !== 'string' || title.trim() === '') {
    throw new InvalidEventInput();
  }
  if (typeof place !== 'string' || place.trim() === '') {
    throw new InvalidEventInput();
  }
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new InvalidEventInput();
  }
  const parsedDate = new Date(eventDate);
  if (isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
    throw new InvalidEventInput();
  }
}

export async function createEvent(userId, data) {
  if (!data || !isValidPositiveInteger(data.clubId)) {
    throw new InvalidEventInput();
  }

  return await withTransaction(async (client) => {
    const isOrg = await isOrganizerOfClub(userId, data.clubId, client);
    if (!isOrg) {
      throw new NotClubOrganizer();
    }

    validateEventInput(data);

    return await insertEvent({
      clubId: data.clubId,
      title: data.title.trim(),
      description: data.description,
      eventDate: new Date(data.eventDate),
      place: data.place.trim(),
      capacity: data.capacity
    }, client);
  });
}

export async function updateEvent(userId, eventId, data) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  return await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new EventNotFound();
    }

    const isOrg = await isOrganizerOfClub(userId, event.club_id, client);
    if (!isOrg) {
      throw new NotClubOrganizer();
    }

    validateEventInput(data);

    const now = new Date();
    if (new Date(event.event_date) <= now) {
      throw new EventInPast();
    }

    const signUpsCount = await countSignUpsForEvent(client, eventId);
    if (data.capacity < signUpsCount) {
      throw new CapacityBelowSignUps();
    }

    return await updateEventById(eventId, {
      title: data.title.trim(),
      description: data.description,
      eventDate: new Date(data.eventDate),
      place: data.place.trim(),
      capacity: data.capacity
    }, client);
  });
}

export async function deleteEvent(userId, eventId) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  return await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new EventNotFound();
    }

    const isOrg = await isOrganizerOfClub(userId, event.club_id, client);
    if (!isOrg) {
      throw new NotClubOrganizer();
    }

    const now = new Date();
    if (new Date(event.event_date) <= now) {
      throw new EventInPast();
    }

    await deleteEventById(eventId, client);
  });
}

export async function listSignUpsForEvent(userId, eventId) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  return await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new EventNotFound();
    }

    const isOrg = await isOrganizerOfClub(userId, event.club_id, client);
    if (!isOrg) {
      throw new NotClubOrganizer();
    }

    return await findSignUpNamesForEvent(eventId, client);
  });
}

export async function signUpForEvent(userId, eventId) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  return await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new EventNotFound();
    }

    const isOrg = await isOrganizerOfClub(userId, event.club_id, client);
    if (isOrg) {
      throw new OrganizerCannotSignUp();
    }

    const isMember = await isMemberOfClub(userId, event.club_id, client);
    if (!isMember) {
      throw new NotClubMember();
    }

    const now = new Date();
    if (new Date(event.event_date) <= now) {
      throw new EventInPast();
    }

    const existingSignUp = await findSignUp(client, userId, eventId);
    if (existingSignUp) {
      throw new AlreadySignedUp();
    }

    const signUpsCount = await countSignUpsForEvent(client, eventId);
    if (signUpsCount >= event.capacity) {
      throw new EventFull();
    }

    return await insertSignUp(client, userId, eventId);
  });
}

export async function cancelSignUp(userId, signUpId) {
  if (!isValidPositiveInteger(signUpId)) {
    throw new SignUpNotFound();
  }

  return await withTransaction(async (client) => {
    const signUp = await findSignUpByIdWithEvent(client, signUpId);
    if (!signUp) {
      throw new SignUpNotFound();
    }

    if (signUp.user_id !== userId) {
      throw new NotOwner();
    }

    const now = new Date();
    if (new Date(signUp.event_date) <= now) {
      throw new EventInPast();
    }

    await deleteSignUp(client, signUpId);
  });
}

export async function getUpcomingEvents(userId = null) {
  const rows = await findUpcomingEventsWithUserSignUps(userId);
  const now = new Date();

  const upcoming = rows
    .filter(row => new Date(row.event_date) > now)
    .sort((a, b) => new Date(a.event_date) - new Date(b.event_date))
    .map(row => {
      const freePlaces = row.capacity - parseInt(row.sign_ups_count, 10);
      return {
        id: row.id,
        title: row.title,
        clubName: row.club_name,
        date: row.event_date,
        place: row.place,
        freePlaces,
        mySignUpId: row.my_sign_up_id || null,
        isOrganizer: row.is_organizer,
        isMember: row.is_member
      };
    });

  return upcoming;
}

export async function getEvent(userId, eventId) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  const row = await findEventWithSignUpCount(eventId);
  if (!row) {
    throw new EventNotFound();
  }

  const canManage = await isOrganizerOfClub(userId, row.club_id);
  const signUpCount = row.sign_up_count;
  const freePlaces = row.capacity - signUpCount;

  const eventObj = {
    id: row.id,
    club_id: row.club_id,
    title: row.title,
    description: row.description,
    event_date: row.event_date,
    place: row.place,
    capacity: row.capacity,
    clubName: row.club_name,
    clubDescription: row.club_description,
    signUpCount,
    freePlaces
  };

  if (canManage) {
    eventObj.joinCode = row.join_code;
  }

  return {
    event: eventObj,
    canManage
  };
}

export async function listMyClubs(userId) {
  return await findClubsOrganizedBy(userId);
}

export async function suggestEventDescription(userId, data, options = {}) {
  if (!data || !isValidPositiveInteger(data.clubId)) {
    throw new InvalidEventInput();
  }
  const isOrg = await isOrganizerOfClub(userId, data.clubId);
  if (!isOrg) {
    throw new NotClubOrganizer();
  }
  if (isTooLong(data.title, 200) || isTooLong(data.place, 200) || isTooLong(data.notes, 1000)) {
    throw new InvalidEventInput();
  }
  const { title, eventDate, place, notes } = data;
  return await suggestDescription({ title, eventDate, place, notes }, options);
}
