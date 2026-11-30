import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from '../middleware/requireAuth.js';
import { getUpcomingEvents, signUpForEvent, cancelSignUp } from '../services/eventService.js';
import {
  EventNotFound,
  EventInPast,
  EventFull,
  AlreadySignedUp,
  SignUpNotFound,
  NotOwner
} from '../services/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

function handleError(res, err) {
  if (err instanceof EventNotFound || err instanceof SignUpNotFound) {
    return res.status(404).json({ error: err.name, message: err.message });
  }
  if (err instanceof EventInPast || err instanceof EventFull || err instanceof AlreadySignedUp) {
    return res.status(409).json({ error: err.name, message: err.message });
  }
  if (err instanceof NotOwner) {
    return res.status(403).json({ error: err.name, message: err.message });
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

router.get('/events', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/events.html'));
});

export default router;
