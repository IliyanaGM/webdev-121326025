import express from 'express';
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { authenticateUser, getUserById, registerUser, signInWithGoogle } from '../services/authService.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { InvalidEmail, WeakPassword, EmailAlreadyExists, UnverifiedEmailTaken } from '../services/errors.js';

function startSession(req, user, callback) {
  req.session.regenerate((err) => {
    if (err) return callback(err);
    req.session.userId = user.id;
    req.session.save(callback);
  });
}

export function createAuthRoutes(googleClient) {
  const router = express.Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: 'TooManyAttempts', message: 'Too many sign-in attempts, please try again in 15 minutes.' })
  });

  router.post('/login', loginLimiter, async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await authenticateUser(email, password);
      startSession(req, user, (err) => {
        if (err) {
          console.error('Login session start failed:', err);
          return res.status(500).json({ error: 'Server error, please try again' });
        }
        res.json({ user });
      });
    } catch (err) {
      if (err.message === 'Wrong e-mail or password') {
        return res.status(401).json({ error: 'Wrong e-mail or password' });
      }
      console.error('Login failed:', err);
      return res.status(500).json({ error: 'Server error, please try again' });
    }
  });

  router.post('/register', async (req, res) => {
    try {
      const { email, password, name } = req.body;
      const user = await registerUser({ email, password, name });
      startSession(req, user, (err) => {
        if (err) {
          console.error('Registration session start failed:', err);
          return res.status(500).json({ error: 'ServerError', message: 'Server error, please try again' });
        }
        res.status(201).json({ user });
      });
    } catch (err) {
      if (err instanceof InvalidEmail || err instanceof WeakPassword) {
        return res.status(422).json({ error: err.name, message: err.message });
      }
      if (err instanceof EmailAlreadyExists) {
        return res.status(409).json({ error: err.name, message: err.message });
      }
      console.error('Registration failed:', err);
      return res.status(500).json({ error: 'ServerError', message: 'Server error, please try again' });
    }
  });

  router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: 'Logout failed' });
      }
      res.clearCookie('connect.sid');
      res.json({ status: 'logged_out' });
    });
  });

  router.get('/me', requireAuth, async (req, res) => {
    try {
      const user = await getUserById(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      res.json({ user });
    } catch (err) {
      res.status(500).json({ error: 'Server error, please try again' });
    }
  });

  router.get('/google', (req, res, next) => {
    if (googleClient.isConfigured === false) {
      return res.redirect('/login?error=google_unavailable');
    }
    const state = crypto.randomBytes(16).toString('hex');
    req.session.oauthState = state;
    req.session.save((err) => {
      if (err) {
        console.error('Failed to save session for Google OAuth state:', err);
        return res.redirect('/login?error=google');
      }
      try {
        res.redirect(googleClient.buildAuthUrl(state));
      } catch (e) {
        next(e);
      }
    });
  });

  router.get('/google/callback', async (req, res) => {
    const { code, state, error } = req.query;
    const sessionState = req.session.oauthState;
    delete req.session.oauthState;

    if (error || !state || state !== sessionState) {
      return res.redirect('/login?error=state');
    }

    try {
      const user = await signInWithGoogle(code, googleClient);
      startSession(req, user, (err) => {
        if (err) {
          console.error('Google callback session start failed:', err);
          return res.redirect('/login?error=google');
        }
        res.redirect('/events');
      });
    } catch (err) {
      if (err instanceof UnverifiedEmailTaken) {
        return res.redirect('/login?error=use_password');
      }
      console.error('Google sign-in failed:', err);
      res.redirect('/login?error=google');
    }
  });

  return router;
}
