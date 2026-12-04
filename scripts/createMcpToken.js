import { createMcpToken } from '../src/services/mcpTokenService.js';
import pool from '../src/data/db.js';

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: npm run mcp:token -- <e-mail>');
    process.exit(1);
  }

  try {
    const token = await createMcpToken(email);
    console.log(token);
    console.log('Store it as the MCP_TOKEN Codespaces secret. It is not stored anywhere in readable form and will not be shown again.');
  } catch (err) {
    if (err.name === 'UserNotFound') {
      console.error(err.message);
      process.exit(1);
    } else {
      console.error(err);
      process.exit(1);
    }
  } finally {
    await pool.end();
  }
}

main();
