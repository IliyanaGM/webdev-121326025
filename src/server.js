import './checkEnv.js';
import app from './app.js';
import { runMigrations } from './data/migrate.js';
import { runSeeds } from './data/seed.js';
import pool from './data/db.js';

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await runMigrations();
    await runSeeds();
    console.log('Migrations and seeds completed successfully.');

    const server = app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });

    let isShuttingDown = false;
    const shutdown = (signal) => {
      if (isShuttingDown) return;
      isShuttingDown = true;
      console.log(`Received ${signal}, starting graceful shutdown.`);

      const timer = setTimeout(() => {
        console.error('Graceful shutdown timed out, forcing exit.');
        process.exit(1);
      }, 10000);
      timer.unref();

      server.close(async () => {
        try {
          await pool.end();
          process.exit(0);
        } catch (err) {
          console.error('Error closing database pool during shutdown:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
