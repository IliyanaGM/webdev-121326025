import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { closePool } from './helpers.js';

test.after(async () => {
  await closePool();
});

test('Server shuts down gracefully on SIGTERM and exits 0', async () => {
  await new Promise((resolve, reject) => {
    const child = spawn('node', ['src/server.js'], {
      env: { ...process.env, NODE_ENV: 'test', PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let listening = false;
    let exited = false;

    const startupTimeout = setTimeout(() => {
      if (!listening) {
        child.kill('SIGKILL');
        reject(new Error(`Server failed to start listening within 30s. stdout: ${stdout}, stderr: ${stderr}`));
      }
    }, 30000);

    let shutdownTimeout;

    child.on('exit', (code, signal) => {
      exited = true;
      clearTimeout(startupTimeout);
      if (shutdownTimeout) clearTimeout(shutdownTimeout);
      if (!listening) {
        reject(new Error(`Server exited with code ${code} before starting. stderr: ${stderr}, stdout: ${stdout}`));
        return;
      }
      try {
        assert.strictEqual(code, 0, `Expected exit code 0, got ${code}. stderr: ${stderr}, stdout: ${stdout}`);
        resolve();
      } catch (err) {
        reject(err);
      }
    });

    child.stdout.on('data', (data) => {
      stdout += data.toString();
      if (stdout.includes('Server listening') && !listening) {
        listening = true;
        clearTimeout(startupTimeout);

        // Send SIGTERM
        child.kill('SIGTERM');

        shutdownTimeout = setTimeout(() => {
          if (!exited) {
            child.kill('SIGKILL');
            reject(new Error(`Server did not exit within 10s of SIGTERM. stdout: ${stdout}, stderr: ${stderr}`));
          }
        }, 10000);
      }
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });
  });
});
