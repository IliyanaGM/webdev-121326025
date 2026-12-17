import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import pool, { pingDatabase } from './data/db.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { createGoogleClient } from './services/googleClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ googleClient, pingDatabase: customPingDatabase, secureCookies = process.env.NODE_ENV === 'production' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false }));

  if (secureCookies) {
    app.set('trust proxy', 1);
  }

  const checkDb = customPingDatabase || pingDatabase;

  app.get('/health', async (req, res) => {
    try {
      await checkDb();
      res.json({ status: 'ok', db: 'ok' });
    } catch (err) {
      res.status(503).json({ status: 'error', db: 'down' });
    }
  });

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
      rolling: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookies,
        maxAge: 2 * 60 * 60 * 1000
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
  app.use(adminRoutes);

  app.use((req, res, next) => {
    res.status(404).json({ error: 'NotFound', message: 'This page does not exist.' });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    const status = err.status || err.statusCode;
    if (status && status >= 400 && status < 500) {
      console.error(`Request error ${status} ${err.type ?? err.name}`);
      return res.status(status).json({ error: 'BadRequest', message: 'The request could not be read.' });
    }
    console.error(err);
    res.status(500).json({ error: 'ServerError', message: 'Something went wrong on our side, please try again.' });
  });

  return app;
}

export default createApp();
