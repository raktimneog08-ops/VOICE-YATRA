import { spawn } from 'node:child_process';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = '4173';
const envFile = path.join(root, 'server', '.env');
dotenv.config({ path: envFile, quiet: true });
const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
if (build.status !== 0) process.exit(build.status ?? 1);

const url = `http://localhost:${port}`;
console.log(`Production demo ready at ${url}`);
console.log('This command does not stop or replace any running process. Stop this server with Ctrl+C.');
const server = spawn(process.execPath, [path.join(root, 'server', 'dist', 'index.js')], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    DOTENV_CONFIG_PATH: envFile,
    AUTH_SECRET: process.env.AUTH_SECRET || randomBytes(32).toString('hex'),
    NODE_ENV: 'production',
    PORT: port
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (server.exitCode === null) server.kill(signal);
  });
}
server.on('error', error => {
  console.error(`Could not start the production demo server: ${error.message}`);
  process.exitCode = 1;
});
server.on('exit', code => { process.exitCode = code ?? 0; });
