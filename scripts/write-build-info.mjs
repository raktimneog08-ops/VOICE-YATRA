import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
let commit = 'working-tree';
try {
  commit = execFileSync('git', ['rev-parse', '--short=10', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
} catch {}
const builtAt = new Date().toISOString();
const buildId = `${pkg.version}-${commit}-${builtAt.replace(/[^0-9]/g, '').slice(0, 14)}`;
const info = { version: pkg.version, commit, builtAt, buildId, mode: 'production' };

await writeFile(path.join(root, 'client', 'public', 'build-info.json'), `${JSON.stringify(info, null, 2)}\n`);
const workerPath = path.join(root, 'client', 'public', 'service-worker.js');
const worker = await readFile(workerPath, 'utf8');
if (!/const BUILD_ID\s*=\s*['"][^'"]*['"]/.test(worker)) {
  throw new Error('service-worker.js is missing its BUILD_ID declaration');
}
await writeFile(workerPath, worker.replace(/const BUILD_ID\s*=\s*(['"])[^'"]*\1/, `const BUILD_ID = '${buildId}'`));
console.log(`Build identity: v${info.version} · ${info.commit} · ${info.builtAt}`);
