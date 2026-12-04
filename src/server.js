import './checkEnv.js';
import app from './app.js';
import { runMigrations } from './data/migrate.js';
import { runSeeds } from './data/seed.js';

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await runMigrations();
    await runSeeds();
    console.log('Migrations and seeds completed successfully.');

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
