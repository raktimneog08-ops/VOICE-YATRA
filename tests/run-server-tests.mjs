import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tests = [
  'dialogs.test.ts', 'm1-db-auth.test.ts', 'playback.test.ts', 'payment.test.ts',
  'data-generator.test.ts', 'voice-cache.test.ts', 'language-config.test.ts', 'prompt-audio-cache.test.ts',
  'master-features.test.ts'
].map(name => path.join(root, 'tests', name));
const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...tests], {
  cwd: root,
  env: { ...process.env, GEMINI_ENABLED: 'false' },
  stdio: 'inherit'
});
process.exitCode = result.status ?? 1;
