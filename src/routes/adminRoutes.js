import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  listClubs,
  createClub,
  updateClub,
  addOrganizer,
  removeOrganizer
} from '../services/adminService.js';
import {
  NotAdmin,
  InvalidClubInput,
  ClubNameTaken,
  ClubNotFound,
  AlreadyOrganizer,
  OrganizerNotFound,
  UserNotFound
} from '../services/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

function handleError(res, err, next) {
  if (err instanceof ClubNotFound || err instanceof OrganizerNotFound || err instanceof UserNotFound) {
    return res.status(404).json({ error: err.name, message: err.message });
  }
  if (err instanceof ClubNameTaken || err instanceof AlreadyOrganizer) {
    return res.status(409).json({ error: err.name, message: err.message });
  }
  if (err instanceof NotAdmin) {
    return res.status(403).json({ error: err.name, message: err.message });
  }
  if (err instanceof InvalidClubInput) {
    return res.status(422).json({ error: err.name, message: err.message });
  }
  return next(err);
}

router.get('/admin', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/admin.html'));
});

router.get('/api/admin/clubs', requireAuth, async (req, res, next) => {
  try {
    const clubs = await listClubs(req.session.userId);
    res.json({ clubs });
  } catch (err) {
    handleError(res, err, next);
  }
});

router.post('/api/admin/clubs', requireAuth, async (req, res, next) => {
  try {
    const club = await createClub(req.session.userId, req.body);
    res.status(201).json(club);
  } catch (err) {
    handleError(res, err, next);
  }
});

router.patch('/api/admin/clubs/:id', requireAuth, async (req, res, next) => {
  try {
    const club = await updateClub(req.session.userId, req.params.id, req.body);
    res.json(club);
  } catch (err) {
    handleError(res, err, next);
  }
});

router.post('/api/admin/clubs/:id/organizers', requireAuth, async (req, res, next) => {
  try {
    await addOrganizer(req.session.userId, req.params.id, req.body.email);
    res.status(201).send();
  } catch (err) {
    handleError(res, err, next);
  }
});

router.delete('/api/admin/clubs/:id/organizers/:userId', requireAuth, async (req, res, next) => {
  try {
    await removeOrganizer(req.session.userId, req.params.id, req.params.userId);
    res.status(204).send();
  } catch (err) {
    handleError(res, err, next);
  }
});

export default router;
