import { runMigrations } from './migrate.js';
import pool from './db.js';

async function run() {
  try {
    await runMigrations();
    console.log('Migrations completed successfully.');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    await pool.end();
    process.exit(1);
  }
}

run();
