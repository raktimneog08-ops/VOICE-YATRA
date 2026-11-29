import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import express from 'express';

const root = process.cwd();
const evidenceDir = path.join(root, 'docs/evidence/quality');
process.env.NODE_ENV = 'production';
process.env.DATABASE_PATH = ':memory:';
process.env.AUTH_SECRET = 'accessibility-audit-test-secret-at-least-32-characters';
process.env.SARVAM_API_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.GEMINI_ENABLED = 'false';
process.env.STT_PROVIDER = 'webspeech';
process.env.TTS_PROVIDER = 'browser';

const { initDatabase, closeDb } = await import('../server/dist/db/index.js');
const { app } = await import('../server/dist/index.js');
initDatabase();
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
process.env.ALLOWED_ORIGINS = url;

const report = { generatedAt: new Date().toISOString(), url, axe: [], fontSize: [], lighthouse: null };
let browser;
let context;
try {
  await fs.mkdir(evidenceDir, { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', forcedColors: 'none', colorScheme: 'light' });
  const page = await context.newPage();
  await page.goto(url);
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('[name=name]').fill('A11y Audit User');
  await page.locator('[name=email]').fill('a11y-audit@example.test');
  await page.locator('[name=password]').fill('A11yAuditPassword123!');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('.type-fallback input').waitFor();

  async function postTurn(sessionId, text) {
    const result = await page.evaluate(async ({ sessionId, text }) => {
      const response = await fetch('/api/turn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, text, language: 'en' })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(`turn ${response.status}: ${body.message ?? ''}`);
      return body;
    }, { sessionId, text });
    return result;
  }

  async function inputTurn(text) {
    const assistantCount = await page.locator('.assistant-bubble').count();
    const field = page.locator('.type-fallback input');
    await field.waitFor({ state: 'visible' });
    await field.fill(text);
    await field.press('Enter');
    await page.waitForFunction(count => document.querySelectorAll('.assistant-bubble').length > count, assistantCount);
    await page.locator('.mic-hero-btn.thinking').waitFor({ state: 'hidden' });
  }

  async function scan(name, themes = ['light', 'dark']) {
    for (const theme of themes) {
      await page.locator('main.app').evaluate((node, dark) => node.classList.toggle('dark', dark), theme === 'dark');
      await page.waitForTimeout(250);
      await page.addScriptTag({ path: path.join(root, 'node_modules/axe-core/axe.min.js') });
      const axe = await page.evaluate(async () => {
        const results = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
        });
        return {
          violations: results.violations.map(item => ({
            id: item.id, impact: item.impact, help: item.help,
            nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary?.slice(0, 280) }))
          })),
          incomplete: results.incomplete.map(item => ({
            id: item.id, impact: item.impact,
            nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary?.slice(0, 280), any: node.any?.map(check => check.message).slice(0, 3) }))
          })),
          passes: results.passes.length
        };
      });
      const smallText = await page.evaluate(() => Array.from(document.querySelectorAll('body *'))
        .filter(element => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return (element.textContent ?? '').trim() && rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && Number.parseFloat(style.fontSize) < 16;
        })
        .map(element => ({
          tag: element.tagName.toLowerCase(), className: typeof element.className === 'string' ? element.className.slice(0, 80) : '',
          text: (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 80),
          fontSize: getComputedStyle(element).fontSize
        }))
        .slice(0, 100));
      report.axe.push({ page: name, theme, ...axe });
      report.fontSize.push({ page: name, theme, violations: smallText });
      await fs.writeFile(path.join(evidenceDir, `axe-${name}-${theme}.json`), JSON.stringify({ axe, smallText }, null, 2));
      await page.screenshot({ path: path.join(evidenceDir, `axe-${name}-${theme}.png`), fullPage: true });
    }
  }

  await scan('home');

  for (const phrase of ['Book a flight', 'Kolkata to Mumbai', '15 December 2026', 'one way', '1 adult', 'Economy']) {
    await inputTurn(phrase);
  }
  await page.locator('.option-card').first().waitFor({ state: 'visible', timeout: 15000 });
  await scan('flight-results');

  let booking;
  for (const phrase of ['Book a train from Kolkata to Delhi tomorrow', 'yes', '1', '3AC', 'yes', 'Rajdhani', 'yes', 'Aarav Audit', 'yes', '21', 'yes', 'male', 'yes', 'confirm']) {
    booking = await postTurn(booking?.sessionId, phrase);
  }
  assert.equal(booking.session.state, 'S6_PAYMENT');
  await page.evaluate(id => sessionStorage.setItem('vy-current', id), booking.sessionId);
  await page.reload();
  await page.getByRole('heading', { name: 'Checkout' }).waitFor();
  await scan('payment');

  await page.getByRole('button', { name: 'Cancel and return to review' }).click();
  await page.locator('.type-fallback input').waitFor();
  await page.goto(`${url}/preflight`);
  await page.getByRole('heading', { name: 'Demo preflight' }).waitFor();
  const preflightData = await page.evaluate(async () => (await fetch('/api/preflight')).json());
  assert.equal(preflightData.cacheManifestAvailable, true);
  assert.ok(preflightData.cachedClipCount >= 400);
  await scan('preflight', ['light']);

  const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const lighthousePath = path.join(root, 'node_modules/lighthouse/cli/index.js');
  const lighthouseBase = path.join(evidenceDir, 'lighthouse-mobile');
  const lighthouseProcess = spawn(process.execPath, [
    lighthousePath, url,
    '--output=json', '--output=html', `--output-path=${lighthouseBase}`,
    '--form-factor=mobile', '--only-categories=performance,accessibility,best-practices,seo',
    `--chrome-path=${chromePath}`, '--chrome-flags=--headless --no-sandbox', '--quiet'
  ], { cwd: root, windowsHide: true });
  let lighthouseStderr = '';
  lighthouseProcess.stderr.on('data', chunk => { lighthouseStderr += chunk.toString(); });
  const lighthouseStatus = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { lighthouseProcess.kill(); reject(new Error('Lighthouse timed out after 180 seconds')); }, 180_000);
    lighthouseProcess.on('error', reject);
    lighthouseProcess.on('close', status => { clearTimeout(timeout); resolve(status); });
  });
  if (lighthouseStatus !== 0) throw new Error(`Lighthouse failed (${lighthouseStatus}): ${lighthouseStderr.slice(-3000)}`);
  const lhr = JSON.parse(await fs.readFile(`${lighthouseBase}.report.json`, 'utf8'));
  report.lighthouse = {
    scores: Object.fromEntries(Object.entries(lhr.categories).map(([name, category]) => [name, Math.round(category.score * 100)])),
    metrics: Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map(id => [id, lhr.audits[id]?.displayValue ?? 'n/a'])),
    opportunities: lhr.audits['font-size']?.scoreDisplayMode === 'notApplicable' ? [] : (lhr.audits['font-size']?.details?.items ?? []).map(item => item.node?.snippet).slice(0, 20)
  };

  await fs.writeFile(path.join(evidenceDir, 'accessibility-report.json'), JSON.stringify(report, null, 2));
  const contrastIssues = report.axe.flatMap(item => item.violations.filter(violation => violation.id === 'color-contrast').map(violation => ({ page: item.page, theme: item.theme, id: violation.id, nodes: violation.nodes })));
  const allViolations = report.axe.flatMap(item => item.violations.map(violation => ({ page: item.page, theme: item.theme, id: violation.id, impact: violation.impact, nodes: violation.nodes })));
  const smallTextCount = report.fontSize.reduce((count, item) => count + item.violations.length, 0);
  console.log('QUALITY_AUDIT', JSON.stringify({ axeRuns: report.axe.map(item => ({ page: item.page, theme: item.theme, violations: item.violations.length, passes: item.passes })), contrastIssues, otherViolations: allViolations.filter(item => item.id !== 'color-contrast'), smallTextCount, lighthouse: report.lighthouse }));
  assert.equal(contrastIssues.length, 0, 'WCAG AA color contrast violations remain');
  assert.equal(smallTextCount, 0, 'visible text below 16px remains');
  assert.equal(allViolations.length, 0, 'axe-core violations remain');
} finally {
  await context?.close();
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  closeDb();
}
