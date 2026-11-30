import { withTransaction } from '../data/db.js';
import { findEventByIdForUpdate, findUpcomingEventsWithUserSignUps } from '../data/eventRepository.js';
import { insertSignUp, findSignUpByIdWithEvent, deleteSignUp, countSignUpsForEvent, findSignUp } from '../data/signUpsRepository.js';
import {
  EventNotFound,
  EventInPast,
  EventFull,
  AlreadySignedUp,
  SignUpNotFound,
  NotOwner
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

export async function signUpForEvent(userId, eventId) {
  if (!isValidPositiveInteger(eventId)) {
    throw new EventNotFound();
  }

  return await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new EventNotFound();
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

    try {
      const signUp = await insertSignUp(client, userId, eventId);
      return signUp;
    } catch (dbErr) {
      if (dbErr.code === '23505') {
        throw new AlreadySignedUp();
      }
      throw dbErr;
    }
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
      const freePlaces = row.capacity - parseInt(row.sign_ups_count || 0, 10);
      return {
        id: row.id,
        title: row.title,
        date: row.event_date,
        place: row.place,
        freePlaces: freePlaces >= 0 ? freePlaces : 0,
        mySignUpId: row.my_sign_up_id || null
      };
    });

  return upcoming;
}
