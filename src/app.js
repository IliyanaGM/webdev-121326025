import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './data/db.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import { createGoogleClient } from './services/googleClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ googleClient } = {}) {
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const PgSession = connectPgSimple(session);

  app.use(
    session({
      store: new PgSession({
        pool: pool,
        tableName: 'session'
      }),
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax'
      }
    })
  );

  app.get('/', (req, res) => {
    res.redirect('/events');
  });

  app.use(express.static(path.join(__dirname, '../public')));

  const client = googleClient || createGoogleClient({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.PUBLIC_BASE_URL ? process.env.PUBLIC_BASE_URL + '/api/auth/google/callback' : undefined
  });

  app.use('/api/auth', createAuthRoutes(client));

  app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/login.html'));
  });

  app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/register.html'));
  });

  app.use(eventRoutes);

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

export default createApp();
