import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = 'http://localhost:4173';
const evidence = path.join(root, 'docs', 'evidence', 'final');
const database = path.join(os.tmpdir(), `voiceyatra-production-proof-${process.pid}.sqlite`);
const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
if (build.status !== 0) process.exit(build.status ?? 1);

await fs.mkdir(evidence, { recursive: true });
const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: '4173',
  DATABASE_PATH: database,
  AUTH_SECRET: 'voiceyatra-production-proof-secret-32-chars-minimum',
  ALLOWED_ORIGINS: `${url},http://127.0.0.1:4173`,
  GEMINI_ENABLED: 'false',
  SARVAM_API_KEY: '',
  STT_PROVIDER: 'webspeech',
  TTS_PROVIDER: 'browser'
};
const server = spawn(process.execPath, [path.join(root, 'server', 'dist', 'index.js')], {
  cwd: root, env, stdio: ['ignore', 'pipe', 'pipe']
});
let serverOutput = '';
server.stdout.on('data', chunk => { serverOutput += chunk.toString(); process.stdout.write(chunk); });
server.stderr.on('data', chunk => { serverOutput += chunk.toString(); process.stderr.write(chunk); });
let browser;

async function waitForProduction() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Production server exited early.\n${serverOutput}`);
    try {
      const response = await fetch(`${url}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Production server did not become ready.\n${serverOutput}`);
}

async function postTurn(page, input) {
  const assistantCount = await page.locator('.assistant-bubble').count();
  const field = page.locator('.type-fallback input');
  await field.waitFor({ state: 'visible' });
  await field.fill(input);
  const responsePromise = page.waitForResponse(response => response.url().endsWith('/api/turn') && response.request().method() === 'POST');
  await field.press('Enter');
  const response = await responsePromise;
  assert.equal(response.status(), 200, `turn failed for ${JSON.stringify(input)}: ${await response.text()}`);
  const result = await response.json();
  await page.waitForFunction(count => document.querySelectorAll('.assistant-bubble').length > count, assistantCount);
  await page.locator('.mic-hero-btn.thinking').waitFor({ state: 'hidden' });
  return result;
}

async function resetDemo(page) {
  await page.evaluate(() => sessionStorage.removeItem('vy-current'));
  await page.goto(url + '/?dev=1', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => navigator.serviceWorker?.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const appCaches = await page.evaluate(() => caches.keys());
  assert.ok(appCaches.some(name => name.startsWith('voiceyatra-app-')));
  await page.locator('.type-fallback input').waitFor({ state: 'visible' });
}

async function replay(page, title, turns) {
  await resetDemo(page);
  const lines = [{ role: 'assistant', text: await page.locator('.assistant-bubble .bubble-content').first().innerText() }];
  const turnResults = [];
  let finalResult;
  for (const input of turns) {
    const result = await postTurn(page, input);
    finalResult = result;
    turnResults.push(result);
    lines.push({ role: 'user', text: input }, { role: 'assistant', text: result.reply });
  }
  return { title, lines, turnResults, finalResult };
}

try {
  await waitForProduction();
  const versionResponse = await fetch(`${url}/api/version`, { cache: 'no-store' });
  assert.equal(versionResponse.status, 200);
  const buildInfo = await versionResponse.json();
  assert.equal(buildInfo.mode, 'production');
  assert.ok(buildInfo.version && buildInfo.commit && buildInfo.builtAt);
  const workerScript = await fs.readFile(path.join(root, 'client', 'dist', 'service-worker.js'), 'utf8');
  assert.match(workerScript, /voiceyatra-app-/);
  assert.match(workerScript, /self\.skipWaiting\(\)/);
  assert.match(workerScript, /self\.clients\.claim\(\)/);

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  });
  // A new BrowserContext is an empty, isolated browser profile: no old cache, cookies or local storage.
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['microphone'] });
  await context.addInitScript(() => {
    class FakeRecognition { start() {} stop() { this.onend?.(); } }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
    window.speechSynthesis.speak = utterance => setTimeout(() => utterance.onend?.(), 5);
  });
  const page = await context.newPage();
  await page.goto(url + '/?dev=1', { waitUntil: 'domcontentloaded' });
  const offeredLanguages = await page.getByRole('combobox', { name: 'Language' }).locator('option').allTextContents();
  assert.equal(offeredLanguages.length, 4);
  assert.ok(!offeredLanguages.some(option => /telugu|తెలుగు/i.test(option)));
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('[name=name]').fill('Production Proof');
  await page.locator('[name=email]').fill('production-proof@example.test');
  await page.locator('[name=password]').fill('ProofPassword123!');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('.type-fallback input').waitFor({ state: 'visible' });
  await page.evaluate(() => localStorage.setItem('vy-language', 'te'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.type-fallback input').waitFor({ state: 'visible' });
  const shownLanguages = await page.locator('.language-chip-btn').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
  assert.equal(shownLanguages.length, 4);
  assert.ok(!shownLanguages.some(name => /telugu|తెలుగు/i.test(name ?? '')));
  assert.ok(await page.locator('.language-chip-btn.active[aria-label="English"]').count(), 'legacy Telugu selection falls back to an enabled language');
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.locator('.footer [data-testid="build-stamp"]').waitFor();
  const homeStamp = await page.locator('.footer [data-testid="build-stamp"]').innerText();
  assert.match(homeStamp, /production/);
  assert.ok(homeStamp.includes(buildInfo.commit));
  assert.ok((await page.locator('.controls-bar .build-stamp').innerText()).includes(buildInfo.commit));
  await page.screenshot({ path: path.join(evidence, 'home-build-stamp.png'), fullPage: true });

  // Search the production flight inventory and capture the actual result cards.
  for (const input of ['Book a flight', 'Kolkata to Mumbai', '15 December 2026', 'one way', '1 adult', 'Economy']) {
    await postTurn(page, input);
  }
  await page.locator('.option-card').first().waitFor({ state: 'visible', timeout: 15000 });
  const flightCard = await page.locator('.option-card').first().innerText();
  assert.match(flightCard, /\d{1,2}:\d{2}\s*→\s*\d{1,2}:\d{2}/, 'flight card must show departure and arrival');
  assert.match(flightCard, /\d+h/, 'flight card must show duration');
  await page.screenshot({ path: path.join(evidence, 'flight-results.png'), fullPage: true });

  await page.locator('.option-card').first().click();
  for (const input of ['Aarav Demo', 'yes', '28', 'yes', 'male', 'yes', 'confirm']) await postTurn(page, input);
  await page.getByRole('heading', { name: 'Checkout' }).waitFor({ state: 'visible', timeout: 15000 });
  const paymentSelect = page.locator('.confirm-card select').first();
  const paymentChoices = await paymentSelect.locator('option').allTextContents();
  assert.ok(paymentChoices.some(choice => /UPI/i.test(choice)));
  assert.ok(paymentChoices.some(choice => /card/i.test(choice)));
  assert.ok(paymentChoices.some(choice => /bank/i.test(choice)));
  await page.getByRole('timer').waitFor();
  await page.getByText('Payment methods: UPI · Card · Net Banking').waitFor();
  await page.screenshot({ path: path.join(evidence, 'payment-window.png'), fullPage: true });

  const replays = [];
  const kalReplay = await replay(page, 'Bengali booking, Hindi language switch, and short date answer', [
    'কলকাতা থেকে ট্রেনে যেতে চাই', 'দিল্লি', 'switch to Hindi', 'kal'
  ]);
  const sameRouteReplay = await replay(page, 'Delhi to Delhi asks for a different origin', ['take me to delhi', 'flight', 'delhi']);
  assert.match(sameRouteReplay.turnResults[0].reply, /^Got it, New Delhi\./i, 'production display text acknowledges a captured destination before asking for mode');
  const modeSwitchReplay = await replay(page, 'Book a flight at the train class question', [
    'Book a train from Kolkata to Delhi on 1 January', 'yes', '1', 'Book a flight'
  ]);
  const dateRangeReplay = await replay(page, 'Original between 2 to 5 January transcript', [
    'take me to delhi', 'flight', 'delhi', '2 January', 'one way', '1 adult', 'business',
    'book a train ticket than', 'sleeper', 'ac', '3 jan', 'yes', 'tell me available services in between 2 to 5 January'
  ]);
  assert.match(dateRangeReplay.turnResults[0].reply, /^Got it, New Delhi\./i, 'production prompt variants must retain the destination acknowledgement');
  const validDateRangeReplay = await replay(page, 'Valid Kolkata to Delhi date-range availability', [
    'Book a train from Kolkata to Delhi between 2 to 5 January'
  ]);
  const lateOriginReplay = await replay(page, 'Date range waits for origin, then searches as soon as it arrives', [
    'take me to Delhi', 'train', 'between 2 to 5 January', 'Kolkata'
  ]);
  assert.equal(kalReplay.finalResult.session.language, 'hi');
  assert.equal(kalReplay.finalResult.session.trip.source, 'KOAA');
  assert.equal(kalReplay.finalResult.session.trip.destination, 'NDLS');
  assert.ok(kalReplay.finalResult.session.trip.date, 'kal resolves while the pending date question survives language switching');
  assert.equal(sameRouteReplay.finalResult.action, 'route-conflict');
  assert.deepEqual(sameRouteReplay.finalResult.options, undefined, 'Delhi to Delhi never starts an inventory search');
  assert.equal(modeSwitchReplay.turnResults[2].session.state, 'S5_CLASS', 'production replay reaches the train class question before the mode switch');
  assert.equal(modeSwitchReplay.finalResult.session.trip.kind, 'flight');
  assert.deepEqual([modeSwitchReplay.finalResult.session.trip.source, modeSwitchReplay.finalResult.session.trip.destination, modeSwitchReplay.finalResult.session.trip.date, modeSwitchReplay.finalResult.session.trip.passengerCount], ['KOAA', 'NDLS', '2027-01-01', 1]);
  assert.deepEqual(dateRangeReplay.finalResult.session.trip.dateRange, { start: '2027-01-02', end: '2027-01-05' });
  assert.equal(dateRangeReplay.finalResult.action, 'date-range-search', 'the explicit yes accepts the loop-breaker origin default before the date-range request');
  assert.equal(dateRangeReplay.finalResult.session.trip.source, 'PNBE');
  assert.equal(dateRangeReplay.finalResult.dateAvailability.length, 4, 'the accepted default allows the four-day search');
  assert.equal(lateOriginReplay.turnResults[2].debug.controllerDecision.promptKey, 'originRange');
  assert.equal(lateOriginReplay.turnResults[2].session.trip.source, undefined, 'date range is retained while origin is still missing');
  assert.match(lateOriginReplay.turnResults[2].reply, /I’ll check 2 January 2027 to 5 January 2027 once I know where you’re leaving from/i);
  assert.ok(lateOriginReplay.turnResults[2].recoveryChoices?.length >= 6, 'missing-origin date range shows the origin chips');
  assert.equal(lateOriginReplay.finalResult.action, 'date-range-search', 'supplying origin runs the search on that turn');
  assert.equal(lateOriginReplay.finalResult.session.trip.source, 'KOAA');
  assert.deepEqual(lateOriginReplay.finalResult.dateAvailability.map(day => day.date), ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  const incompleteRouteReplies = dateRangeReplay.lines.filter(line => line.role === 'assistant').map(line => line.text);
  for (let index = 1; index < incompleteRouteReplies.length; index += 1) {
    assert.notEqual(incompleteRouteReplies[index], incompleteRouteReplies[index - 1], `incomplete-route prompt repeated on adjacent turns: ${incompleteRouteReplies[index]}`);
  }
  assert.equal(validDateRangeReplay.finalResult.action, 'date-range-search');
  assert.equal(validDateRangeReplay.finalResult.dateAvailability.length, 4);
  replays.push(kalReplay, sameRouteReplay, modeSwitchReplay, dateRangeReplay, validDateRangeReplay, lateOriginReplay);
  const transcriptFile = path.join(evidence, 'production-transcripts.md');
  const transcriptText = [
    '# Earlier conversation replays against the production build',
    '',
    `Production URL: ${url}`,
    `Build: v${buildInfo.version} · ${buildInfo.commit} · ${buildInfo.builtAt}`,
    'Interpreter: deterministic local mode (Gemini disabled for reproducible replay); server and client are the production build.',
    'Five requested conversations plus the late-origin regression use the production `/api/turn` route. Local parser only; live Gemini was unavailable at HTTP 429.',
    '',
    '## Regression outcomes', '',
    `- PASS — Bengali booking switched to Hindi; “kal” filled the pending date: ${kalReplay.finalResult.session.trip.date}.`,
    `- PASS — Delhi to Delhi returned ${sameRouteReplay.finalResult.action} with no options/search.`,
    `- PASS — “Book a flight” at the class question preserved KOAA → NDLS, date ${modeSwitchReplay.finalResult.session.trip.date}, and ${modeSwitchReplay.finalResult.session.trip.passengerCount} passenger.`,
    `- PASS — Original long date-range conversation retained the frame, explicitly accepted the nearest-origin default (${dateRangeReplay.finalResult.session.trip.source}), and returned ${dateRangeReplay.finalResult.dateAvailability.length} day cards.`,
    `- PASS — Valid Kolkata → Delhi date range returned ${validDateRangeReplay.finalResult.dateAvailability.length} day cards.`,
    `- PASS — A range entered before the origin displayed ${lateOriginReplay.turnResults[2].recoveryChoices.length} origin chips; Kolkata then triggered four day cards immediately.`,
    '',
    '',
    ...replays.flatMap(({ title, lines }) => [
      `## ${title}`, '',
      ...lines.map(line => `${line.role === 'assistant' ? 'A' : 'U'}: ${line.text}`), ''
    ])
  ].join('\n');
  await fs.writeFile(transcriptFile, transcriptText);

  // A mobile connection can remain open without ever returning a response.
  await resetDemo(page);
  await page.clock.install();
  let stalledRequests = 0;
  await page.route('**/api/turn', () => { stalledRequests++; });
  await page.locator('.type-fallback input').fill('take me to Delhi');
  await page.locator('.type-fallback input').press('Enter');
  await page.clock.runFor(16000);
  await page.getByText('The connection stopped responding. Please reconnect before continuing.', { exact: true }).waitFor();
  await page.locator('.mic-hero-btn.thinking').waitFor({ state: 'hidden' });
  assert.equal(stalledRequests, 1, 'a stalled turn is not automatically replayed');
  await page.unroute('**/api/turn');
  await page.clock.resume();
  console.log('PASS: stalled turn releases busy controls after deadline and shows reconnect guidance');

  await page.goto(`${url}/preflight`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Demo preflight' }).waitFor();
  const preflightResponse = await fetch(`${url}/api/preflight`, { cache: 'no-store' });
  assert.equal(preflightResponse.status, 200);
  const preflightApi = await preflightResponse.json();
  assert.equal(preflightApi.cacheManifestAvailable, true, 'production preflight sees the packaged PWA audio manifest');
  assert.ok(preflightApi.cachedClipCount >= 400, 'production preflight sees the packaged prompt clips');
  await page.waitForFunction(commit => document.querySelector('[data-testid="build-stamp"]')?.textContent?.includes(commit), buildInfo.commit);
  const preflightStamp = await page.locator('[data-testid="build-stamp"]').innerText();
  assert.match(preflightStamp, /production/);
  assert.ok(preflightStamp.includes(buildInfo.commit));
  await page.screenshot({ path: path.join(evidence, 'preflight.png'), fullPage: true });

  // Simulate an already-installed worker with a waiting replacement and verify the visible update handoff.
  const updatePage = await context.newPage();
  await updatePage.addInitScript(() => {
    const registration = {
      waiting: { postMessage: message => { window.__proofWorkerMessage = message; } },
      installing: null,
      addEventListener() {},
      update: async () => {}
    };
    const serviceWorker = { controller: {}, addEventListener() {}, removeEventListener() {}, register: async () => registration };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
  });
  await updatePage.goto(url + '/?dev=1', { waitUntil: 'domcontentloaded' });
  await updatePage.locator('.type-fallback input').waitFor({ state: 'visible' });
  await updatePage.locator('.more-menu').evaluate(el => el.open = true);
  const updateButton = updatePage.getByRole('button', { name: 'New version available, reload' });
  await updateButton.waitFor();
  await updateButton.click();
  assert.deepEqual(await updatePage.evaluate(() => window.__proofWorkerMessage), { type: 'SKIP_WAITING' });
  await updatePage.close();

  await page.goto(url + '/?dev=1', { waitUntil: 'domcontentloaded' });
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.getByRole('button', { name: 'Clear cache and reload' }).click();
  await page.waitForURL(target => target.pathname === '/' && target.searchParams.has('cacheReset'));
  await page.locator('.type-fallback input').waitFor({ state: 'visible' });

  console.log(`PASS: production URL ${url}; fresh browser context; build ${buildInfo.version}/${buildInfo.commit}; screenshots plus five requested replays and a late-origin range regression saved in docs/evidence/final/`);
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    server.kill();
    await new Promise(resolve => server.once('exit', resolve));
  }
  for (const suffix of ['', '-shm', '-wal']) await fs.rm(database + suffix, { force: true }).catch(() => {});
}
