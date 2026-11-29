import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = ':memory:';
process.env.AUTH_SECRET = 'browser-baseline-test-secret-at-least-32-characters';
process.env.SARVAM_API_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.STT_PROVIDER = 'webspeech';

const { initDatabase } = await import('../server/dist/db/index.js');
const { app } = await import('../server/dist/index.js');
initDatabase();
app.use(express.static('client/dist'));
app.get('*', (_req, res) => res.sendFile(path.resolve('client/dist/index.html')));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
process.env.ALLOWED_ORIGINS = url;
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await context.addInitScript(() => {
    class FakeRecognition {
      start() {}
      stop() { this.onend?.(); }
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
    window.speechSynthesis.speak = utterance => setTimeout(() => utterance.onend?.(), 20);
  });
  const page = await context.newPage();
  await page.goto(url + '/?dev=1');
  const language = page.getByRole('combobox', { name: 'Language' });
  await language.selectOption('bn');
  await page.getByRole('heading', { name: 'বুক করতে সাইন ইন করুন' }).waitFor();
  await language.selectOption('en');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('[name=name]').fill('Baseline User');
  await page.locator('[name=email]').fill('baseline@example.test');
  await page.locator('[name=password]').fill('TestPassword123!');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('.type-fallback input').waitFor();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.getByRole('button', {name: 'Presenter mode'}).click();
  assert.equal(await page.locator('main.app').evaluate(element => element.classList.contains('presenter-mode')), true);
  await page.getByRole('button', {name: 'How it works'}).click();
  await page.getByText(/Speak or type a request/).waitFor();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.getByRole('button', {name: 'Presenter mode'}).click();
  const evidenceDir=path.resolve('docs/evidence/phase5');
  await fs.mkdir(evidenceDir,{recursive:true});
  for(const width of [360,768,1920]){
    await page.setViewportSize({width,height:width===1920?1080:900});
    await page.waitForTimeout(250);
    const contentWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
    assert.ok(contentWidth<=width,`horizontal overflow at ${width}px: document width ${contentWidth}px`);
    await page.screenshot({path:path.join(evidenceDir,`${width}-light.png`),fullPage:true});
    await page.locator('.more-content > .icon-btn').click();
    await page.waitForTimeout(250);
    await page.screenshot({path:path.join(evidenceDir,`${width}-dark.png`),fullPage:true});
    await page.locator('.more-content > .icon-btn').click();
    await page.waitForTimeout(250);
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('.mic-hero-btn').click();
  await page.locator('.mic-hero-btn.recording').waitFor();
  await page.locator('.mic-hero-btn.recording').click();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.getByRole('button', { name: /Voice:.*open settings/ }).click();
  await page.getByRole('heading', { name: 'Voice & Speech Settings' }).waitFor();
  await page.getByRole('button', { name: 'Slow (0.85x)' }).click();
  const save = page.locator('.btn-apply-voice');
  const savedSettings = page.waitForResponse(response => response.url().endsWith('/api/settings/voice') && response.request().method() === 'POST');
  await save.click();
  assert.equal((await savedSettings).status(), 200);
  await page.getByRole('dialog', { name: 'Voice & Speech Settings' }).waitFor({ state: 'hidden' });
  const input = page.locator('.type-fallback input');
  await input.fill('Book a train from Kolkata to Delhi tomorrow');
  const turn = page.waitForResponse(response => response.url().endsWith('/api/turn') && response.request().method() === 'POST');
  await input.press('Enter');
  assert.equal((await turn).status(), 200);
  await page.waitForFunction(() => sessionStorage.getItem('vy-current'));
  const sessionId = await page.evaluate(() => sessionStorage.getItem('vy-current'));
  assert.ok(sessionId);
  await page.evaluate(() => localStorage.removeItem('vy-voice-settings'));
  const restoredSession = page.waitForResponse(response => response.url().endsWith('/api/sessions/' + sessionId));
  await page.reload();
  assert.equal((await restoredSession).status(), 200);
  await page.locator('.type-fallback input').waitFor();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.getByRole('button', { name: /Voice:.*open settings/ }).click();
  await page.getByRole('heading', { name: 'Voice & Speech Settings' }).waitFor();
  await page.waitForFunction(() => document.querySelector('.speed-btn.active')?.textContent?.includes('0.85'));
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.locator('.tickets-btn').click();
  await page.locator('#tickets-modal-title').waitFor();
  await page.getByText('No reservations yet.').waitFor();
  await page.locator('.modal-overlay').click({ position: { x: 2, y: 2 } });
  for (const phrase of ['yes','1','3AC','yes','Rajdhani','yes','Test Passenger','yes','21','yes','male','yes','confirm']) {
    await input.fill(phrase);
    const response = page.waitForResponse(result => result.url().endsWith('/api/turn'));
    await input.press('Enter');
    assert.equal((await response).status(), 200);
    await page.locator('.mic-hero-btn.thinking').waitFor({state: 'hidden'});
  }
  await page.locator('[name="upi-id"]').fill('success@demo');
  await page.getByRole('button', {name: 'Submit test payment'}).click();
  await page.getByRole('button', {name: 'Approve'}).click();
  await page.locator('.ticket-card').waitFor();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.locator('.tickets-btn').click();
  await page.getByText(/Kolkata → New Delhi · /).first().waitFor();
  await page.reload();
  await page.locator('.more-menu').evaluate(el => el.open = true);
  await page.locator('.tickets-btn').click();
  await page.locator('.modal-overlay details summary').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Download simulated receipt'}).click();
  assert.match((await download).suggestedFilename(), /^VY-TEST-.*\.json$/);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', {name: 'Cancel reservation'}).click();
  await page.getByText("Simulated reservation cancelled.", {exact: true}).waitFor();
  await page.locator('.modal-overlay').click({ position: { x: 2, y: 2 } });
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Test permission denial', 'NotAllowedError');
    };
  });
  await page.locator('.mic-hero-btn').click();
  await page.locator('.mic-hero-btn.recording').waitFor({ state: 'hidden' });
  assert.ok(await input.isEnabled());
  const start = Date.now();
  await page.locator('.guided-btn').click();
  await page.getByRole('button', {name: 'परीक्षण भुगतान करें'}).waitFor({timeout: 55000});
  await page.locator('.alerts-card .alert-line').waitFor();
  const seconds = (Date.now() - start) / 1000;
  assert.ok(seconds < 60);
  await page.goto(url + '/preflight');
  await page.getByRole('heading', {name:'Demo preflight'}).waitFor();
  await page.getByText('Simulated schedule coverage').waitFor();
  console.log(`PASS: browser checkout, receipt, cancellation, microphone denial and guided Hindi flow (${seconds}s with simulated audio)`);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
