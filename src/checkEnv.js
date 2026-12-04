const requiredEnv = ['DATABASE_URL', 'SESSION_SECRET'];
const missing = requiredEnv.filter(v => !process.env[v] || process.env[v].trim() === '');
if (missing.length > 0) {
  console.error(`missing ${missing.join(', ')}: see .env.example`);
  process.exit(1);
}
