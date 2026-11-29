import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, 'server', '.env') });

if (!process.env.GEMINI_API_KEY) {
  console.error('LIVE_GEMINI_FAIL: GEMINI_API_KEY is missing from server/.env');
  process.exit(2);
}
process.env.GEMINI_ENABLED = 'true';

const [{ newSession }, { planTurn }] = await Promise.all([
  import('../server/src/stateMachine.ts'),
  import('../server/src/agent.ts')
]);

const session = newSession('en');
const result = await planTurn(session, 'Please interpret this travel sentence: I want something convenient for my journey.');
const report = {
  interpreter: result.telemetry.interpreter,
  model: result.telemetry.model ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash-lite',
  latencyMs: result.telemetry.latencyMs,
  schemaValidated: result.telemetry.schemaValidated,
  quotaLimit: result.telemetry.quotaLimit ?? false,
  fallbackReason: result.telemetry.fallbackReason
};
console.log('LIVE_GEMINI_RESULT', JSON.stringify(report));
if (result.telemetry.interpreter !== 'gemini' || !result.telemetry.schemaValidated) {
  console.error('LIVE_GEMINI_FAIL: provider did not return a schema-validated response');
  process.exitCode = 1;
} else {
  console.log('LIVE_GEMINI_PASS');
}
