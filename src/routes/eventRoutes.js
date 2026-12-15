import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  getUpcomingEvents,
  signUpForEvent,
  cancelSignUp,
  createEvent,
  updateEvent,
  deleteEvent,
  listSignUpsForEvent,
  getEvent,
  listMyClubs,
  suggestEventDescription
} from '../services/eventService.js';
import { joinClub } from '../services/membershipService.js';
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
  InvalidJoinCode,
  AlreadyMember,
  NotClubMember
} from '../services/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

const describeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.session.userId),
  handler: (req, res) => res.status(429).json({ error: 'TooManyRequests', message: 'Too many suggestion requests, please try again in 15 minutes.' })
});

function handleError(res, err) {
  if (err instanceof EventNotFound || err instanceof SignUpNotFound || err instanceof InvalidJoinCode) {
    return res.status(404).json({ error: err.name, message: err.message });
  }
  if (err instanceof EventInPast || err instanceof EventFull || err instanceof AlreadySignedUp || err instanceof CapacityBelowSignUps || err instanceof AlreadyMember) {
    return res.status(409).json({ error: err.name, message: err.message });
  }
  if (err instanceof NotOwner || err instanceof NotClubOrganizer || err instanceof OrganizerCannotSignUp || err instanceof NotClubMember) {
    return res.status(403).json({ error: err.name, message: err.message });
  }
  if (err instanceof InvalidEventInput) {
    return res.status(422).json({ error: err.name, message: err.message });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'ServerError', message: 'Server error, please try again' });
}

router.get('/api/events', requireAuth, async (req, res) => {
  try {
    const events = await getUpcomingEvents(req.session.userId);
    res.json({ events });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/api/events', requireAuth, async (req, res) => {
  try {
    const event = await createEvent(req.session.userId, req.body);
    res.status(201).json({ event });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/api/events/describe', requireAuth, describeLimiter, async (req, res) => {
  try {
    const result = await suggestEventDescription(req.session.userId, req.body);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/api/events/:id', requireAuth, async (req, res) => {
  try {
    const event = await updateEvent(req.session.userId, req.params.id, req.body);
    res.json({ event });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/api/events/:id', requireAuth, async (req, res) => {
  try {
    await deleteEvent(req.session.userId, req.params.id);
    res.status(204).send();
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/api/events/:id/sign-ups', requireAuth, async (req, res) => {
  try {
    const signUps = await listSignUpsForEvent(req.session.userId, req.params.id);
    res.json({ signUps });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/api/events/:id/sign-ups', requireAuth, async (req, res) => {
  try {
    const signUp = await signUpForEvent(req.session.userId, req.params.id);
    res.status(201).json({ signUp });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/api/sign-ups/:id', requireAuth, async (req, res) => {
  try {
    await cancelSignUp(req.session.userId, req.params.id);
    res.status(204).send();
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/api/events/:id', requireAuth, async (req, res) => {
  try {
    const result = await getEvent(req.session.userId, req.params.id);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/api/me/clubs', requireAuth, async (req, res) => {
  try {
    const clubs = await listMyClubs(req.session.userId);
    res.json({ clubs });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/api/clubs/join', requireAuth, async (req, res) => {
  try {
    const club = await joinClub(req.session.userId, req.body.code);
    res.status(201).json(club);
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/events', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/events.html'));
});

router.get('/events/new', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/event-form.html'));
});

router.get('/events/:id/edit', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/event-form.html'));
});

router.get('/events/:id', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/event.html'));
});

export default router;
