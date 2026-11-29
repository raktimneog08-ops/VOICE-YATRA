import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import express from 'express';

const root = process.cwd();
const evidenceDir = path.join(root, 'docs/evidence/payments');
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = ':memory:';
process.env.AUTH_SECRET = 'payment-matrix-test-secret-at-least-32-characters';
process.env.SARVAM_API_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.GEMINI_ENABLED = 'false';
process.env.STT_PROVIDER = 'webspeech';

const { initDatabase, closeDb, getDb } = await import('../server/dist/db/index.js');
const { app } = await import('../server/dist/index.js');
const { newSession, transition } = await import('../server/dist/stateMachine.js');
const { localUnderstand } = await import('../server/dist/understanding.js');
initDatabase();
const originalConsole = { log: console.log, warn: console.warn, error: console.error };
console.log = (...args) => { if (String(args[0]).startsWith('PAYMENT_')) originalConsole.log(...args); };
console.warn = () => {};
app.use(express.static('client/dist'));
app.get('*', (_req, res) => res.sendFile(path.resolve('client/dist/index.html')));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
process.env.ALLOWED_ORIGINS = url;

const resultRows = [];
const expectedPaymentPrefix = ['Book a train from Kolkata to Delhi tomorrow', 'yes', '1', '3AC', 'yes', 'Rajdhani', 'yes', 'Matrix Passenger', 'yes', '21', 'yes', 'male', 'yes'];
let browser;
let context;
try {
  await fs.mkdir(evidenceDir, { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(url + '/?dev=1');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('en');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('[name=name]').fill('Payment Matrix User');
  await page.locator('[name=email]').fill('payment-matrix@example.test');
  await page.locator('[name=password]').fill('MatrixPassword123!');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.locator('.type-fallback input').waitFor();

  async function turn(sessionId, text, language = 'en') {
    return page.evaluate(async ({ sessionId, text, language }) => {
      const response = await fetch('/api/turn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, text, language })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(`Turn failed: ${response.status} ${payload.message ?? ''}`);
      return payload;
    }, { sessionId, text, language });
  }

  async function makeReview() {
    let state;
    for (const phrase of expectedPaymentPrefix) {
      const response = await turn(state?.sessionId, phrase);
      state = response;
    }
    assert.equal(state.session.state, 'S6', `expected review before payment, got ${state.session.state}`);
    return state.session;
  }

  async function makeCheckout() {
    const review = await makeReview();
    const confirmation = await turn(review.id, 'confirm');
    assert.equal(confirmation.session.state, 'S6_PAYMENT');
    await page.evaluate(id => sessionStorage.setItem('vy-current', id), review.id);
    await page.reload();
    await page.getByRole('heading', { name: 'Checkout' }).waitFor();
    return confirmation.session;
  }

  async function screenshot(name) {
    await page.screenshot({ path: path.join(evidenceDir, `${name}.png`), fullPage: true });
  }
  async function record(name, passed, detail) {
    resultRows.push({ scenario: name, result: passed ? 'PASS' : 'FAIL', detail });
    console.log(`PAYMENT_SCENARIO ${passed ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
    assert.ok(passed, `${name}: ${detail}`);
  }
  async function selectMethod(method) {
    await page.getByRole('combobox', { name: 'Method' }).selectOption(method);
  }
  async function processCard(cardNumber, expiry = '12/30', otp = '123456') {
    await selectMethod('card');
    await page.getByLabel('Card number').fill(cardNumber);
    await page.getByLabel('Expiry (MM/YY)').fill(expiry);
    await page.getByLabel('CVV').fill('123');
    await page.getByRole('button', { name: 'Continue to OTP' }).click();
    await page.locator('[name="3ds-otp"]').waitFor();
    await page.locator('[name="3ds-otp"]').fill(otp);
    await page.getByRole('button', { name: 'Submit test payment' }).click();
  }

  const goldenSummary = {};
  const goldenLanguages = [
    { code: 'en', name: 'English', switchPhrase: 'switch to Hindi', next: 'hi', yes: 'हाँ', delay: 'Is my train late?', start: 'Book a train from Kolkata to Delhi tomorrow', count: 'one', accept: 'yes', gender: 'male', confirm: 'confirm' },
    { code: 'hi', name: 'Hindi', switchPhrase: 'switch to Bengali', next: 'bn', yes: 'হ্যাঁ', delay: 'मेरी ट्रेन में देरी है क्या?', start: 'कोलकाता से दिल्ली कल ट्रेन बुक करो', count: 'एक', accept: 'हाँ', gender: 'पुरुष', confirm: 'हाँ' },
    { code: 'bn', name: 'Bengali', switchPhrase: 'switch to Tamil', next: 'ta', yes: 'ஆம்', delay: 'আমার ট্রেন কি দেরি করছে?', start: 'কলকাতা থেকে দিল্লি কাল ট্রেন বুক করতে চাই', count: 'একজন', accept: 'হ্যাঁ', gender: 'পুরুষ', confirm: 'হ্যাঁ' },
    { code: 'ta', name: 'Tamil', switchPhrase: 'switch to English', next: 'en', yes: 'yes', delay: 'என் ரயில் தாமதமாகிறதா?', start: 'கொல்கத்தாவிலிருந்து டெல்லிக்கு நாளை ரயில் பதிவு செய்யுங்கள்', count: 'ஒருவர்', accept: 'ஆம்', gender: 'ஆண்', confirm: 'ஆம்' }
  ];
  async function runGoldenLanguage(language) {
    const languageSession = newSession(language.code);
    languageSession.state = 'S1_DATE';
    languageSession.pendingQuestion = { slot: 'date', state: 'S1_DATE' };
    languageSession.trip.source = 'KOAA';
    languageSession.trip.destination = 'NDLS';
    languageSession.trip.date = '2027-01-02';
    const languageChanged = transition(languageSession, language.switchPhrase, localUnderstand(language.switchPhrase, language.code, 'date'));
    const languageConfirmed = languageChanged.session;
    assert.equal(languageConfirmed.pendingLanguageConfirm, false, `${language.name} explicit switch is immediate`);
    assert.equal(languageConfirmed.language, language.next);
    assert.deepEqual([languageConfirmed.trip.source, languageConfirmed.trip.destination, languageConfirmed.trip.date], ['KOAA', 'NDLS', '2027-01-02']);

    const interrupted = newSession(language.code);
    interrupted.state = 'S1_DATE';
    interrupted.pendingQuestion = { slot: 'date', state: 'S1_DATE' };
    interrupted.trip.source = 'KOAA'; interrupted.trip.destination = 'NDLS';
    const delay = transition(interrupted, language.delay, localUnderstand(language.delay, language.code, 'date')).session;
    const resumed = transition(delay, 'continue', localUnderstand('continue', language.code, 'date')).session;
    assert.equal(resumed.state, 'S1_DATE');
    assert.equal(resumed.pendingQuestion?.slot, 'date');
    assert.equal(resumed.activeTask, 'booking');
    assert.deepEqual([resumed.trip.source, resumed.trip.destination], ['KOAA', 'NDLS']);

    const rangePhrase = 'Book a train from Kolkata to Delhi between 2 to 5 January';
    const rangeResult = transition(newSession(language.code), rangePhrase, localUnderstand(rangePhrase, language.code));
    assert.equal(rangeResult.action, 'date-range-search');
    assert.deepEqual(rangeResult.session.trip.dateRange, { start: '2027-01-02', end: '2027-01-05' });

    const modeSession = newSession(language.code);
    modeSession.state = 'S5_CLASS'; modeSession.pendingQuestion = { slot: 'class', state: 'S5_CLASS' };
    modeSession.trip.kind = 'train'; modeSession.trip.source = 'KOAA'; modeSession.trip.destination = 'NDLS';
    modeSession.trip.date = '2027-01-02'; modeSession.trip.passengerCount = 1;
    modeSession.bookingState.bookingType = 'train';
    const modeSwitch = transition(modeSession, 'Book a flight', localUnderstand('Book a flight', language.code, 'class')).session;
    assert.equal(modeSwitch.trip.kind, 'flight');
    assert.deepEqual([modeSwitch.trip.source, modeSwitch.trip.destination, modeSwitch.trip.date, modeSwitch.trip.passengerCount], ['KOAA', 'NDLS', '2027-01-02', 1]);

    await page.evaluate(code => { localStorage.setItem('vy-language', code); sessionStorage.removeItem('vy-current'); }, language.code);
    await page.reload();
    await page.locator('.type-fallback input').waitFor();
    let current;
    const phrases = [language.start, language.accept, language.count, '3AC', language.accept, 'Rajdhani', language.accept,
      'Matrix Passenger', language.accept, '21', language.accept, language.gender, language.accept];
    for (const phrase of phrases) current = await turn(current?.sessionId, phrase, language.code);
    assert.equal(current.session.state, 'S6', `${language.name} path should reach review`);
    current = await turn(current.sessionId, language.confirm, language.code);
    assert.equal(current.session.state, 'S6_PAYMENT', `${language.name} confirmation should open checkout`);
    await page.evaluate(id => sessionStorage.setItem('vy-current', id), current.sessionId);
    await page.reload();
    await page.locator('[name="upi-id"]').waitFor();
    await page.locator('[name="upi-id"]').fill('success@demo');
    await page.locator('.confirm-card button.confirm-button').click();
    await page.getByRole('group', { name: 'UPI demo approval' }).locator('button').first().click();
    await page.locator('.ticket-card').waitFor();
    await screenshot(`golden-${language.code}-ticket`);
    assert.ok(await page.locator('.ticket-card').isVisible());
    goldenSummary[language.code] = {
      language: language.name,
      steps: {
        languageSwitch: { result: 'PASS', phrase: language.switchPhrase, assistantReply: languageChanged.reply },
        interruption: { result: 'PASS', phrase: language.delay, resume: 'continue' },
        dateRange: { result: 'PASS', phrase: rangePhrase, resolved: '2 January 2027–5 January 2027' },
        modeSwitch: { result: 'PASS', phrase: 'Book a flight', preserved: 'Kolkata → New Delhi, 2 January 2027, one passenger' },
        payment: { result: 'PASS', phrase: language.confirm, onScreen: 'success@demo; Approve' },
        ticket: { result: 'PASS', display: 'mock ticket with PNR' }
      }
    };
    resultRows.push({ scenario: `3-minute golden path · ${language.name}`, result: 'PASS', detail: 'language switch, interruption/resume, date range, mode switch, payment and ticket all passed' });
  }

  // UPI: approval and decline controls are simulated in the UI.
  await makeCheckout();
  await page.getByLabel('UPI ID').fill('success@demo');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.getByRole('group', { name: 'UPI demo approval' }).getByRole('button', { name: 'Approve' }).click();
  await page.locator('.ticket-card').waitFor();
  await screenshot('upi-success');
  await record('UPI success', true, 'approval created the simulated ticket');

  await makeCheckout();
  await page.getByLabel('UPI ID').fill('fail@demo');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.getByRole('group', { name: 'UPI demo approval' }).getByRole('button', { name: 'Decline' }).click();
  await page.getByText('Payment declined').waitFor();
  await screenshot('upi-decline');
  await record('UPI decline', true, 'decline stayed in checkout and exposed retry');

  await makeCheckout();
  await page.getByLabel('UPI ID').fill('timeout@demo');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.getByRole('group', { name: 'UPI demo approval' }).waitFor();
  await page.clock.runFor(30_000);
  await page.getByText('Payment pending').waitFor();
  await screenshot('upi-timeout');
  await record('UPI timeout', true, '30-second approval window ended in pending state');

  await makeCheckout();
  await processCard('4111111111111111');
  await page.locator('.ticket-card').waitFor();
  await screenshot('card-success-otp');
  await record('Card success with OTP', true, 'valid Luhn card plus 123456 OTP created ticket');

  await makeCheckout();
  await processCard('4000000000000002');
  await page.getByText('Payment declined').waitFor();
  await screenshot('card-decline');
  await record('Card decline', true, 'decline retained a retryable checkout');

  await makeCheckout();
  await selectMethod('card');
  await page.getByLabel('Card number').fill('4111111111111111');
  await page.getByLabel('Expiry (MM/YY)').fill('12/30');
  await page.getByLabel('CVV').fill('123');
  await page.getByRole('button', { name: 'Continue to OTP' }).click();
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.locator('[name="3ds-otp"]').fill('000000');
    if (attempt < 2) await page.getByRole('button', { name: 'Submit test payment' }).click();
    else await page.getByRole('button', { name: 'Submit test payment' }).click();
  }
  await page.getByText('Three incorrect OTP attempts. Choose another payment method.').waitFor();
  await screenshot('card-wrong-otp-three-times');
  await record('Card wrong OTP three times', true, 'third wrong code locked the card path');

  await makeCheckout();
  await selectMethod('card');
  await page.getByLabel('Card number').fill('4111111111111111');
  await page.getByLabel('Expiry (MM/YY)').fill('01/20');
  await page.getByLabel('CVV').fill('123');
  await page.getByRole('button', { name: 'Continue to OTP' }).click();
  await page.getByRole('alert').waitFor();
  await screenshot('card-expired');
  await record('Expired card', true, 'expiry validation blocked the payment request');

  await makeCheckout();
  await selectMethod('card');
  await page.getByLabel('Card number').fill('4111111111111112');
  await page.getByLabel('Expiry (MM/YY)').fill('12/30');
  await page.getByLabel('CVV').fill('123');
  await page.getByRole('button', { name: 'Continue to OTP' }).click();
  await page.getByRole('alert').waitFor();
  await screenshot('card-invalid-luhn');
  await record('Invalid Luhn card', true, 'Luhn validation blocked the payment request');

  await makeCheckout();
  await selectMethod('netbanking');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.locator('.ticket-card').waitFor();
  await screenshot('netbanking-approve');
  await record('Net banking approve', true, 'approved simulated bank transfer created ticket');

  await makeCheckout();
  await selectMethod('netbanking');
  await page.getByLabel('Test authorization').selectOption('cancel');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.getByText('Payment cancelled').waitFor();
  await screenshot('netbanking-cancel');
  await record('Net banking cancel', true, 'cancel outcome stayed in checkout');

  await makeCheckout();
  await page.clock.runFor(8 * 60_000 + 1_000);
  await page.getByText('Checkout expired. Start payment again.').waitFor();
  await screenshot('timer-expiry');
  await record('Timer expiry', true, 'eight-minute checkout timer disabled the payment form');
  await page.clock.setSystemTime(new Date());

  const checkoutForPrice = await makeCheckout();
  const priceDb = getDb();
  const stored = priceDb.prepare('SELECT state_json FROM booking_sessions WHERE id=?').get(checkoutForPrice.id);
  assert.ok(stored, 'review session persisted for the isolated price-change test');
  const changed = JSON.parse(stored.state_json);
  changed.trip.fare += 100;
  if (changed.trip.fareBreakdown) changed.trip.fareBreakdown.total += 100;
  priceDb.prepare('UPDATE booking_sessions SET state_json=? WHERE id=?').run(JSON.stringify(changed), checkoutForPrice.id);
  await page.getByLabel('UPI ID').fill('success@demo');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  const priceRejection = page.waitForResponse(response => response.url().includes('/api/payments/') && response.request().method() === 'POST');
  await page.getByRole('group', { name: 'UPI demo approval' }).getByRole('button', { name: 'Approve' }).click();
  assert.equal((await priceRejection).status(), 400, 'the changed fare cannot be paid at the stale amount');
  await page.getByText('Could not process payment. Check your journey and try again.').waitFor();
  await page.getByRole('button', { name: 'Cancel and return to review' }).click();
  await page.getByText('Ready to book').waitFor();
  await screenshot('price-change-review');
  await record('Price change at review', true, 'stale fare was rejected without booking and checkout returned to review');

  await makeCheckout();
  let paymentRequests = 0;
  page.on('request', request => {
    if (request.url().includes('/api/payments/') && request.method() === 'POST' && !request.url().endsWith('/review')) paymentRequests++;
  });
  await selectMethod('netbanking');
  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll('button')).find(item => item.textContent?.trim() === 'Submit test payment');
    if (!button) throw new Error('Payment submit button was not found');
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.locator('.ticket-card').waitFor();
  assert.equal(paymentRequests, 1, `double tap sent ${paymentRequests} payment requests`);
  await screenshot('double-tap-single-charge');
  await record('Double tap', true, 'two immediate clicks resulted in one payment request');

  await makeCheckout();
  await page.getByLabel('UPI ID').fill('fail@demo');
  await page.getByRole('button', { name: 'Submit test payment' }).click();
  await page.getByRole('group', { name: 'UPI demo approval' }).getByRole('button', { name: 'Decline' }).click();
  await page.getByText('Payment declined').waitFor();
  await page.getByLabel('UPI ID').fill('success@demo');
  await page.getByRole('button', { name: 'Retry payment' }).click();
  await page.getByRole('group', { name: 'UPI demo approval' }).getByRole('button', { name: 'Approve' }).click();
  await page.locator('.ticket-card').waitFor();
  await screenshot('decline-then-retry-success');
  await record('Retry after decline', true, 'declined UPI attempt retried and completed once');

  await makeCheckout();
  await page.getByRole('button', { name: 'Cancel and return to review' }).click();
  await page.getByText('Ready to book').waitFor();
  await screenshot('cancel-return-to-review');
  await record('Cancel and return to review', true, 'checkout cancellation restored the journey review state');

  for (const language of goldenLanguages) await runGoldenLanguage(language);

  await fs.writeFile(path.join(evidenceDir, 'results.json'), JSON.stringify(resultRows, null, 2));
  await fs.writeFile(path.join(root, 'docs/evidence/golden-paths.json'), JSON.stringify(goldenSummary, null, 2));
  console.log('PAYMENT_MATRIX_RESULTS', JSON.stringify(resultRows));
} finally {
  await context?.close();
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  try { closeDb(); } catch (error) { originalConsole.warn('Payment matrix database close failed:', error); }
  console.log = originalConsole.log;
  console.warn = originalConsole.warn;
  console.error = originalConsole.error;
}
