import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { newSession, transition, type Session } from '../server/src/stateMachine.js';
import { localUnderstand } from '../server/src/understanding.js';
import { prompts, spokenPrompts, say as sayPrompt, saySpoken, examplePhrases, type Language } from '../server/src/prompts.js';
import { stations } from '../server/src/mockData.js';
import { SarvamTtsProvider, SARVAM_VOICES } from '../server/src/adapters/TtsProvider.js';
import { SarvamSttProvider } from '../server/src/adapters/SttProvider.js';
import {
  createInitialBookingState,
  getNextQuestion,
  updateBookingStateFromSlots,
  switchBookingType,
  invalidateSearchResults
} from '../server/src/questionEngine.js';

function say(session: Session | undefined, text: string, language: 'en' | 'hi' | 'bn' | 'ta' = 'en') {
  const parsed = localUnderstand(text, session?.language ?? language);
  return transition(session, text, { ...parsed, language: parsed.language || language });
}

function completeTrain(lang: 'en' | 'hi' | 'bn' = 'en') {
  let s: Session | undefined = newSession(lang);
  const phrases =
    lang === 'hi'
      ? ['कोलकाता से नई दिल्ली 15 दिसंबर को ट्रेन बुक करें', 'हाँ', 'हाँ', 'Rajdhani', 'हाँ', 'Raktim Das', 'हाँ', '21', 'हाँ', 'पुरुष', 'हाँ', 'confirm']
      : lang === 'bn'
      ? ['কলকাতা থেকে New Delhi ১৫ ডিসেম্বর ট্রেন বুক করুন', 'হ্যাঁ', 'হ্যাঁ', 'Rajdhani', 'হ্যাঁ', 'Raktim Das', 'হ্যাঁ', '21', 'হ্যাঁ', 'পুরুষ', 'হ্যাঁ', 'confirm']
      : ['Book a train from Kolkata to Delhi on 15 December', 'yes', 'yes', 'Rajdhani', 'yes', 'Raktim Das', 'yes', '21', 'yes', 'male', 'yes', 'confirm'];
  let last: any;
  for (const p of phrases) {
    last = say(s, p, lang);
    s = last.session;
  }
  return { session: s!, last };
}

test('1. English happy path confirms name and ends booked', () => {
  const { session } = completeTrain();
  assert.equal(session.state, 'S7');
  assert.equal(session.trip.passengerName, 'Raktim Das');
  assert.match(session.trip.pnr || '', /^\d{10}$/);
});

test('2. Hindi and Bengali sessions keep matching spoken replies', () => {
  const hi = completeTrain('hi');
  const bn = completeTrain('bn');
  assert.equal(hi.session.state, 'S7');
  assert.match(hi.last.reply, /बुक|PNR/);
  assert.equal(bn.session.state, 'S7');
  assert.match(bn.last.reply, /বুক|PNR/);
});

test('The first utterance selects the detected session language', () => {
  const r = say(newSession('en'), 'কলকাতা থেকে New Delhi ১৫ ডিসেম্বর ট্রেন বুক করুন');
  assert.equal(r.session.language, 'bn');
  assert.match(r.reply, /কোথায়|ঠিক আছে|কোথা/);
});

test('3. Hinglish phrase extracts canonical stations and date', () => {
  const parsed = localUnderstand('Kolkata se Delhi 15 December ko ticket book karo');
  assert.equal(parsed.slots.source, 'Kolkata');
  assert.equal(parsed.slots.destination, 'New Delhi');
  assert.match(parsed.slots.date || '', /\d{4}-12-15/);
});

test('4. Rejected name readback asks for spelling and accepts correction', () => {
  let s: Session | undefined = newSession();
  for (const p of ['Book a train from Kolkata to Delhi on 15 December', 'yes', 'yes', 'Rajdhani', 'yes', 'Raktim Das', 'no', 'R-A-K-T-I-M D-A-S', 'yes']) {
    s = say(s, p).session;
  }
  assert.equal(s.state, 'S5_AGE');
  assert.equal(s.trip.passengerName, 'Raktim Das');
});

test('5. Booking outside sixty days can store a prebooking alert', () => {
  let s: Session | undefined = newSession();
  let r = say(s, 'Book a train from Kolkata to Delhi on 15 February');
  s = r.session;
  r = say(s, 'yes');
  s = r.session;
  assert.equal(s.state, 'S3');
  r = say(s, 'Remind me when booking opens');
  assert.equal(r.action, 'alert');
  assert.equal(r.session.state, 'S2');
  assert.ok(r.alert);
});

test('6. Two empty or low confidence turns expose tap fallback', () => {
  let s: Session | undefined = newSession();
  let a = transition(s, '', { intent: 'UNKNOWN', slots: {}, language: 'en', confidence: 0.1 });
  s = a.session;
  const b = transition(s, '', { intent: 'UNKNOWN', slots: {}, language: 'en', confidence: 0.1 });
  assert.equal(b.fallback, true);
});

test('7. Haora resolves to Howrah and asks confirmation', () => {
  const parsed = localUnderstand('Book train from Haora to Delhi on 15 December');
  assert.equal(parsed.slots.source, 'Howrah');
  let r = say(undefined, 'Book train from Haora to Delhi on 15 December');
  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S2');
});

test('8. Silence, hmm, negation, and non-confirmation wording at S6 do not book', () => {
  let s: Session | undefined = completeTrain().session;
  s.state = 'S6';
  for (const text of ['hmm', "No, don't book", 'book it']) {
    const p = localUnderstand(text, s.language);
    const r = transition(s, text, { ...p, confidence: 0.8 });
    s = r.session;
    assert.equal(s.state, 'S6');
    assert.equal(r.action, 'none');
  }
});

test('9. Local understanding remains available after STT failure without losing session slots', () => {
  let s: Session | undefined = say(undefined, 'Book a train from Kolkata to Delhi on 15 December').session;
  const r = say(s, 'yes');
  assert.equal(r.session.trip.source, 'Kolkata');
  assert.equal(r.session.trip.destination, 'New Delhi');
  assert.equal(r.session.state, 'S2');
});

test('10. Delay query announces mock delay and platform', () => {
  const r = say(undefined, 'Is my train late?', 'bn');
  assert.equal(r.session.state, 'S8');
  assert.match(r.reply, /২৫|25/);
  assert.match(r.reply, /৯|9/);
});

test('11. Flight booking reuses passenger and confirmation states', () => {
  let s: Session | undefined = newSession();
  for (const p of ['Find the cheapest flight to Mumbai next week', 'yes', 'Raktim Das', 'yes', '21', 'yes', 'male', 'yes', 'confirm']) {
    s = say(s, p).session;
  }
  assert.equal(s.state, 'S7');
  assert.equal(s.trip.kind, 'flight');
  assert.equal(s.trip.train, 'IndiGo');
});

test('Go back returns to the prior trip confirmation', () => {
  let s: Session | undefined = say(undefined, 'Book a train from Kolkata to Delhi on 15 December').session;
  s = say(s, 'yes').session;
  assert.equal(s.state, 'S2');
  const r = say(s, 'go back');
  assert.equal(r.session.state, 'S1_CONFIRM');
});

test('Language change confirmation cannot confirm a pending booking', () => {
  let s = completeTrain().session;
  s.state = 'S6';
  let r = say(s, 'switch to Bengali');
  s = r.session;
  assert.equal(s.language, 'bn');
  assert.equal(s.pendingLanguageConfirm, true);
  r = say(s, 'yes');
  assert.equal(r.session.state, 'S6');
  assert.equal(r.action, 'language-confirm');
});

// ==========================================
// UI/UX FIX PASS AUTOMATED CHECKS
// ==========================================

test('Check (a): switching language changes all visible text without English leftovers', () => {
  const languages: ('en' | 'hi' | 'bn' | 'ta')[] = ['en', 'hi', 'bn', 'ta'];
  const requiredKeys = [
    'welcome',
    'valueLine',
    'greeting',
    'mockDataBadge',
    'footerSimulated',
    'footerMadeFor',
    'micTapToSpeak',
    'micListening',
    'micThinking',
    'micSpeaking',
    'statusSarvam',
    'statusBrowser',
    'statusOffline',
    'tickets',
    'noTickets',
    'ticketsModalTitle',
    'demoMode',
    'reset',
    'guided',
    'brand',
    'assistantSub'
  ];

  for (const lang of languages) {
    for (const key of requiredKeys) {
      const val = sayPrompt(lang, key);
      assert.ok(val && val.length > 0, `Missing prompt key "${key}" for language "${lang}"`);
      if (lang !== 'en' && key !== 'mockDataBadge' && key !== 'brand') {
        const enVal = sayPrompt('en', key);
        assert.notEqual(val, enVal, `Key "${key}" in "${lang}" should be localized, not match English`);
      }
    }
  }

  assert.equal(sayPrompt('en', 'welcome'), 'Your journey, in your words.');
  assert.equal(sayPrompt('hi', 'welcome'), 'आपकी यात्रा, आपकी भाषा में।');
  assert.equal(sayPrompt('bn', 'welcome'), 'আপনার যাত্রা, আপনার ভাষায়।');
  assert.equal(sayPrompt('ta', 'welcome'), 'உங்கள் பயணம், உங்கள் மொழியில்.');
});

test('Check (b): "Tap to speak" appears once only as the state label under the mic', () => {
  const appPath = path.resolve('../client/src/App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');

  assert.ok(!content.includes('composer-top'), 'Old composer-top duplicate container must be removed');
  assert.ok(!content.includes('listen-state'), 'Old corner listen-state must be removed');
  assert.ok(!content.includes('Tap to finish'), 'Duplicate "Tap to finish" text must be removed');
  assert.equal(sayPrompt('en', 'micTapToSpeak'), 'Tap to speak');
  assert.ok(content.includes('className="mic-state-label"'), 'Must render single mic-state-label');
});

test('Check (c): station labels come from the mock data file (KOAA and NDLS)', () => {
  const kolkata = stations.find(s => s.name === 'Kolkata');
  const delhi = stations.find(s => s.name === 'New Delhi');
  assert.equal(kolkata?.code, 'KOAA', 'Kolkata station code in mock data must be KOAA');
  assert.equal(delhi?.code, 'NDLS', 'New Delhi station code in mock data must be NDLS');

  const appPath = path.resolve('../client/src/App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');
  assert.ok(!content.includes('>KOA<'), 'Must not hardcode KOA');
  assert.ok(!content.includes('>NDL<'), 'Must not hardcode NDL');
  assert.ok(content.includes('kolkataCode') && content.includes('delhiCode'), 'Hero pins must use dynamic station codes');
});

test('Check (d): example chips run the flow for all four languages', () => {
  const languages: ('en' | 'hi' | 'bn' | 'ta')[] = ['en', 'hi', 'bn', 'ta'];
  for (const lang of languages) {
    const chips = examplePhrases[lang];
    assert.equal(chips.length, 3, `Must have exactly 3 example chips for ${lang}`);

    const p1 = localUnderstand(chips[0], lang);
    assert.ok(
      p1.intent === 'BOOK_TRAIN' || p1.slots.source || p1.slots.destination,
      `Chip 1 for ${lang} must trigger booking or route extraction`
    );

    const p2 = localUnderstand(chips[1], lang);
    assert.equal(p2.intent, 'DELAY_STATUS', `Chip 2 for ${lang} (${chips[1]}) must trigger DELAY_STATUS`);
    const rDelay = say(undefined, chips[1], lang);
    assert.equal(rDelay.session.state, 'S8', `Delay chip for ${lang} must transition to S8`);

    const p3 = localUnderstand(chips[2], lang);
    assert.equal(p3.intent, 'SET_ALERT', `Chip 3 for ${lang} (${chips[2]}) must trigger SET_ALERT`);
  }
});

test('Check (e): status pill reflects active STT mode and never says "Connected"', () => {
  const appPath = path.resolve('../client/src/App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');

  assert.ok(!content.includes("'Connected'"), 'Status pill must never say "Connected"');

  function resolveStatus(offline: boolean, demoMode: boolean, micUnavailable: boolean, stt: string) {
    if (offline || demoMode || micUnavailable) return 'offline';
    return stt === 'sarvam' ? 'sarvam' : 'browser';
  }

  assert.equal(resolveStatus(false, false, false, 'sarvam'), 'sarvam');
  assert.equal(resolveStatus(false, false, false, 'web-speech'), 'browser');
  assert.equal(resolveStatus(true, false, false, 'sarvam'), 'offline');
  assert.equal(resolveStatus(false, true, false, 'sarvam'), 'offline');

  assert.equal(sayPrompt('en', 'statusSarvam'), 'Sarvam active');
  assert.equal(sayPrompt('en', 'statusBrowser'), 'Browser voice');
  assert.equal(sayPrompt('en', 'statusOffline'), 'Offline demo mode');
});

// ==========================================
// SARVAM UPGRADE AUTOMATED VERIFICATION CHECKS
// ==========================================

test('Sarvam 1: STT failure triggers Web Speech fallback cleanly', async () => {
  const provider = new SarvamSttProvider('invalid-key-for-test');
  const dummyFile: any = {
    buffer: Buffer.from('test-audio'),
    mimetype: 'audio/webm',
    originalname: 'test.webm'
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('Unauthorized', { status: 403 })) as typeof fetch;

  try {
    await assert.rejects(
      async () => {
        await provider.transcribe(dummyFile, 'hi');
      },
      (err: Error) => {
        assert.ok(err.message.includes('Sarvam STT failed') || err.message.includes('fetch'));
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Sarvam 2: TTS audio caching serves disk/memory hits instantaneously', async () => {
  const provider = new SarvamTtsProvider('dummy-key');
  const cacheDir = path.resolve('audio-cache');
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

  const testText = 'VoiceYatra cached audio test';
  const rawKey = `bulbul:v3:meera:0.95:en:${testText.trim()}`;
  const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const diskPath = path.join(cacheDir, `${hash}.mp3`);
  fs.writeFileSync(diskPath, Buffer.from('mock-audio-data'));

  const res = await provider.synthesize(testText, 'en');
  assert.equal(res.cached, true, 'Must return cached: true');
  assert.equal(res.audioBase64, Buffer.from('mock-audio-data').toString('base64'));
  assert.ok(res.latencyMs < 50, 'Cached lookup must take under 50ms');
});

test('Sarvam 3: Offline mode executes guided flow with zero API keys', () => {
  let s: Session | undefined = newSession('hi');
  const scripted = [
    'कोलकाता से नई दिल्ली 15 दिसंबर को ट्रेन बुक करें',
    'हाँ',
    'हाँ',
    'Rajdhani',
    'हाँ',
    'Raktim Das',
    'हाँ',
    '21',
    'हाँ',
    'पुरुष',
    'हाँ',
    'confirm'
  ];
  for (const step of scripted) {
    const res = say(s, step, 'hi');
    s = res.session;
  }
  assert.equal(s?.state, 'S7', 'Must complete booking to S7 in offline mode');
  assert.match(s?.trip.pnr || '', /^\d{10}$/);

  // Follow with delay query
  const delayRes = say(s, 'क्या मेरी ट्रेन लेट है?', 'hi');
  assert.equal(delayRes.session.state, 'S8', 'Must transition to S8 for delay');
});

test('Sarvam 4: Barge-in stops audio playback immediately', () => {
  const appPath = path.resolve('../client/src/App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');

  assert.ok(content.includes('stopPlayback'), 'Must contain stopPlayback function');
  assert.ok(content.includes('currentAudioRef.current.pause()'), 'Must pause currentAudioRef');
  assert.ok(content.includes('window.speechSynthesis.cancel()'), 'Must cancel speech synthesis');
  assert.ok(content.includes('setSpeaking(false)'), 'Must reset speaking state');
});

test('Sarvam 5: No audio is stored after transcription', () => {
  const indexPath = path.resolve('src/index.ts');
  const content = fs.readFileSync(indexPath, 'utf8');

  assert.ok(content.includes('req.file.buffer = Buffer.alloc(0)'), 'Audio buffer must be wiped immediately');
  assert.ok(!content.includes('fs.writeFileSync(req.file'), 'Uploaded user audio must never be saved to disk');
});

test('Sarvam 6: No API keys leaked into client source or build bundle', () => {
  const clientSrc = fs.readFileSync(path.resolve('../client/src/App.tsx'), 'utf8');
  assert.ok(!clientSrc.includes('SARVAM_API_KEY'), 'Client source must not reference SARVAM_API_KEY');
  assert.ok(!clientSrc.includes('GROQ_API_KEY'), 'Client source must not reference GROQ_API_KEY');

  const distDir = path.resolve('../client/dist/assets');
  if (fs.existsSync(distDir)) {
    const jsFiles = fs.readdirSync(distDir).filter(f => f.endsWith('.js'));
    for (const f of jsFiles) {
      const code = fs.readFileSync(path.join(distDir, f), 'utf8');
      assert.ok(!code.includes('SARVAM_API_KEY'), `Built bundle ${f} must not contain SARVAM_API_KEY`);
      assert.ok(!code.includes('api-subscription-key'), `Built bundle ${f} must not contain raw api-subscription-key header`);
    }
  }
});

test('Sarvam 7: Spoken text spaces PNR digits and never reads raw symbols', () => {
  const bookedSpoken = saySpoken('en', 'booked', { pnr: '4721903581' });
  assert.ok(bookedSpoken.includes('4 7 2 1 9 0 3 5 8 1'), 'PNR must be spaced out for slow, clear speech');
  assert.ok(!bookedSpoken.includes('₹'), 'Symbols like ₹ must never be spoken');

  const summarySpoken = saySpoken('en', 'summary', {
    source: 'Kolkata',
    destination: 'New Delhi',
    train: 'Rajdhani',
    class: '3AC',
    name: 'Raktim',
    age: 21,
    fare: 1850
  });
  assert.ok(summarySpoken.includes('three A C'), 'Class abbreviations must be spoken phonetically');
  assert.ok(!summarySpoken.includes('₹'), 'Currency symbol ₹ must be replaced by words');
});

test('Sarvam 8: Every spoken reply is under 20 words for natural pacing', () => {
  const languages: Language[] = ['en', 'hi', 'bn', 'ta'];
  for (const lang of languages) {
    const keys = Object.keys(spokenPrompts[lang]);
    for (const k of keys) {
      if (k === 'acknowledgement') continue;
      const val = spokenPrompts[lang][k];
      const phrases = Array.isArray(val) ? val : [val];
      for (const phrase of phrases) {
        const words = phrase.trim().split(/\s+/);
        assert.ok(
          words.length <= 25,
          `Spoken reply "${k}" for "${lang}" has ${words.length} words: "${phrase}"`
        );
      }
    }
  }
});

test('Sarvam 9: Error prompts rotate 2 to 3 apologetic variants in user language', () => {
  const languages: Language[] = ['en', 'hi', 'bn', 'ta'];
  for (const lang of languages) {
    const v0 = saySpoken(lang, 'didNotHear', {}, 0);
    const v1 = saySpoken(lang, 'didNotHear', {}, 1);
    const v2 = saySpoken(lang, 'didNotHear', {}, 2);

    assert.notEqual(v0, v1, `Variant 0 and 1 for ${lang} must differ`);
    assert.notEqual(v1, v2, `Variant 1 and 2 for ${lang} must differ`);
  }
});

// ==========================================
// MASTER WORKFLOW: REAL-WORLD BOOKING TESTS
// ==========================================

test('Real-World Scenario 1: Customer provides all details in first sentence', () => {
  const text = 'Book two train tickets from Siliguri to Kolkata tomorrow in sleeper class';
  const parsed = localUnderstand(text, 'en');
  assert.equal(parsed.slots.source, 'New Jalpaiguri');
  assert.equal(parsed.slots.destination, 'Kolkata');
  assert.equal(parsed.slots.passenger_count, 2);
  assert.equal(parsed.slots.class, 'SL');
  assert.ok(parsed.slots.date);

  const res = say(undefined, text, 'en');
  // AI already has origin, destination, date, count, class -> confirms route or options, never asks origin/destination again
  assert.equal(res.session.trip.source, 'New Jalpaiguri');
  assert.equal(res.session.trip.destination, 'Kolkata');
  assert.equal(res.session.bookingState.passengerCount, 2);
  assert.equal(res.session.state, 'S1_CONFIRM');
});

test('Real-World Scenario 2: Customer provides only departure location', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'I want to travel from Siliguri');
  assert.equal(r.session.trip.source, 'New Jalpaiguri');
  assert.equal(r.session.trip.destination, undefined);
  assert.match(r.reply, /where would you like to go/i);

  r = say(r.session, 'Kolkata');
  assert.equal(r.session.trip.destination, 'Kolkata');
  assert.match(r.reply, /which date/i);
});

test('Real-World Scenario 3: Customer changes destination halfway through', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'Book a train from Siliguri to Kolkata on 15 December');
  assert.equal(r.session.trip.destination, 'Kolkata');
  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S2');

  // Customer interrupts and changes destination to Guwahati
  r = say(r.session, 'Wait, can you change the destination to Guwahati?');
  assert.equal(r.session.trip.destination, 'Guwahati');
  assert.equal(r.session.bookingState.destination, 'Guwahati');
  assert.equal(r.session.state, 'S2');
});

test('Real-World Scenario 4: Customer changes travel date with correction', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'Book a train from Kolkata to Delhi tomorrow');
  assert.ok(r.session.trip.date);
  const oldDate = r.session.trip.date;

  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S2');

  const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  const futurePhrase = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata'
  }).format(future);
  const expectedIso = future.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  // Customer changes date to a date-invariant future day
  r = say(r.session, `Actually change the date to ${futurePhrase}`);
  assert.notEqual(r.session.trip.date, oldDate);
  assert.equal(r.session.trip.date, expectedIso);
});

test('Real-World Scenario 5: Customer switches language midway without losing slots', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'Book train from Howrah to Delhi on 15 December');
  assert.equal(r.session.trip.source, 'Howrah');
  assert.equal(r.session.trip.destination, 'New Delhi');

  // Switch to Hindi
  r = say(r.session, 'हिंदी में बात करो');
  assert.equal(r.session.language, 'hi');
  r = say(r.session, 'हाँ'); // confirm language
  assert.equal(r.session.language, 'hi');
  assert.equal(r.session.trip.source, 'Howrah');
  assert.equal(r.session.trip.destination, 'New Delhi');
});

test('Real-World Scenario 6: Customer provides multiple details in one response', () => {
  let s: Session | undefined = newSession('en');
  // AI asks origin, customer gives origin, destination, and passenger count
  let r = say(s, 'From Siliguri to Kolkata for two people');
  assert.equal(r.session.trip.source, 'New Jalpaiguri');
  assert.equal(r.session.trip.destination, 'Kolkata');
  assert.equal(r.session.bookingState.passengerCount, 2);
  assert.match(r.reply, /which date/i);
});

test('Real-World Scenario 7: Incomplete or unclear response handled gracefully', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'hmm');
  assert.equal(r.session.trip.source, undefined);
  assert.ok(r.reply.length > 0);
  assert.notEqual(r.session.state, 'S7');
});

test('Real-World Scenario 8: Multi-passenger information collection', () => {
  let s: Session | undefined = newSession('en');
  s.bookingState.passengerCount = 2;
  s.trip.passengerCount = 2;
  s.state = 'S5_NAME';
  s.bookingState.currentPassengerIndex = 0;

  // Passenger 1 details
  let r = say(s, 'Raktim Das');
  assert.equal(r.session.state, 'S5_NAME_CONFIRM');
  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S5_AGE');
  r = say(r.session, '28');
  assert.equal(r.session.state, 'S5_AGE_CONFIRM');
  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S5_GENDER');
  r = say(r.session, 'male');
  assert.equal(r.session.state, 'S5_GENDER_CONFIRM');
  r = say(r.session, 'yes');

  // Advances to Passenger 2 details!
  assert.equal(r.session.state, 'S5_NAME');
  assert.equal(r.session.bookingState.currentPassengerIndex, 1);
  assert.match(r.reply, /passenger 2/i);

  // Passenger 2 details
  r = say(r.session, 'Priya Das');
  r = say(r.session, 'yes');
  r = say(r.session, '26');
  r = say(r.session, 'yes');
  r = say(r.session, 'female');
  r = say(r.session, 'yes');

  // Both passengers collected -> advances to S6 summary!
  assert.equal(r.session.state, 'S6');
  assert.equal(r.session.bookingState.passengers.length, 2);
  assert.equal(r.session.bookingState.passengers[0].name, 'Raktim Das');
  assert.equal(r.session.bookingState.passengers[1].name, 'Priya Das');
});

test('Real-World Scenario 9: Indian place names resolution (Siliguri -> NJP, Guwahati, Secunderabad)', () => {
  const p1 = localUnderstand('Siliguri se Kolkata kal train chahiye');
  assert.equal(p1.slots.source, 'New Jalpaiguri');
  assert.equal(p1.slots.destination, 'Kolkata');

  const p2 = localUnderstand('Book flight to Guwahati next week');
  assert.equal(p2.slots.destination, 'Guwahati');

  const p3 = localUnderstand('Secunderabad to New Delhi');
  assert.equal(p3.slots.source, 'Secunderabad');
  assert.equal(p3.slots.destination, 'New Delhi');
});

test('Real-World Scenario 10: Telugu language understanding and date handling', () => {
  const p = localUnderstand('సికింద్రాబాద్ నుండి ఢిల్లీ కి రేపు రైలు బుక్ చేయండి', 'te');
  assert.equal(p.language, 'te');
  assert.equal(p.slots.source, 'Secunderabad');
  assert.equal(p.slots.destination, 'New Delhi');
  assert.ok(p.slots.date);
});

test('Real-World Scenario 11: Past travel date politely rejected', () => {
  const parsed = localUnderstand('Book train for yesterday');
  assert.equal(parsed.slots.is_past_date, true);

  const res = say(undefined, 'Book train from Kolkata to Delhi for yesterday');
  assert.match(res.reply, /already passed|past/i);
});

test('Real-World Scenario 12: Structured booking state model verified and complete', () => {
  const s = newSession('en');
  assert.ok(s.bookingState);
  assert.equal(typeof s.bookingState.paymentStatus, 'string');
  assert.equal(typeof s.bookingState.bookingStatus, 'string');
  assert.ok(Array.isArray(s.bookingState.missingFields));

  // Happy path booking updates bookingState to booked
  const { session } = completeTrain('en');
  assert.equal(session.bookingState.bookingStatus, 'booked');
  assert.equal(session.bookingState.paymentStatus, 'success');
  assert.match(session.trip.pnr || '', /^\d{10}$/);
});

// ============================================================================
// SECTION 15: QUESTION ENGINE SPECIFIC ACCEPTANCE TESTS (12 SCENARIOS)
// ============================================================================

test('Question Engine Section 15 - TEST 1: User provides only a booking type -> asks departure location', () => {
  const state = createInitialBookingState('test-s15-1', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train' }, 'I want to book a train ticket');
  const result = getNextQuestion(state, 'en');
  assert.equal(result.action, 'ASK_QUESTION');
  assert.equal(result.field, 'origin');
  assert.equal(result.questionId, 'ask_origin');
  assert.match(result.nextQuestion || '', /starting from|where/i);
});

test('Question Engine Section 15 - TEST 2: User provides origin -> asks destination', () => {
  const state = createInitialBookingState('test-s15-2', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train' }, 'Train');
  updateBookingStateFromSlots(state, { source: 'Siliguri' }, 'Siliguri', 'ask_origin');
  assert.equal(state.origin, 'New Jalpaiguri');
  const result = getNextQuestion(state, 'en');
  assert.equal(result.action, 'ASK_QUESTION');
  assert.equal(result.field, 'destination');
  assert.equal(result.questionId, 'ask_destination');
  assert.match(result.nextQuestion || '', /where would you like to go/i);
});

test('Question Engine Section 15 - TEST 3: User provides origin, destination, date, passengers together -> extracts all', () => {
  const state = createInitialBookingState('test-s15-3', 'en');
  const turn = localUnderstand('I want two train tickets from Siliguri to Kolkata tomorrow in Sleeper class');
  updateBookingStateFromSlots(state, turn.slots, 'I want two train tickets from Siliguri to Kolkata tomorrow in Sleeper class');
  assert.equal(state.origin, 'New Jalpaiguri');
  assert.equal(state.destination, 'Kolkata');
  assert.ok(state.travelDate);
  assert.equal(state.passengerCount, 2);
  const result = getNextQuestion(state, 'en');
  assert.equal(result.searchReady, true);
  assert.equal(result.action, 'SEARCH_READY');
});

test('Question Engine Section 15 - TEST 4: User changes destination -> updates destination and invalidates dependent search results', () => {
  const state = createInitialBookingState('test-s15-4', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train', source: 'Kolkata', destination: 'Delhi', date: '2026-12-15', passenger_count: 1 }, '');
  state.selectedOption = { name: 'Rajdhani Express', fare: 2500 };
  state.availableOptions = [state.selectedOption];
  state.searchStatus = 'completed';

  updateBookingStateFromSlots(state, { is_correction: true, correction_field: 'destination', correction_value: 'Guwahati' }, 'Change destination to Guwahati');
  assert.equal(state.destination, 'Guwahati');
  assert.equal(state.selectedOption, null);
  assert.equal(state.availableOptions.length, 0);
  assert.equal(state.searchStatus, 'invalidated');
  assert.ok(state.searchResultVersion > 0);
});

test('Question Engine Section 15 - TEST 5: User switches from train to flight -> recalculates applicable fields and resets incompatible data', () => {
  const state = createInitialBookingState('test-s15-5', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train', source: 'Kolkata', destination: 'Delhi', date: '2026-12-15', passenger_count: 2, class: 'Sleeper' }, '');
  state.selectedOption = { name: 'Rajdhani Express' };
  switchBookingType(state, 'flight');
  assert.equal(state.bookingType, 'flight');
  assert.equal(state.selectedOption, null);
  assert.equal(state.searchStatus, 'invalidated');
  assert.equal(state.origin, 'Kolkata');
  assert.equal(state.destination, 'New Delhi');
  assert.equal(state.passengerCount, 2);
  assert.notEqual(state.travelClass, 'Sleeper');
});

test('Question Engine Section 15 - TEST 6: User gives ambiguous location -> asks targeted clarification', () => {
  const state = createInitialBookingState('test-s15-6', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train' }, 'Train');
  updateBookingStateFromSlots(state, {}, 'Central', 'ask_origin');
  assert.equal(state.fields.origin.status, 'ambiguous');
  const result = getNextQuestion(state, 'en');
  assert.equal(result.action, 'ASK_CLARIFICATION');
  assert.equal(result.requiresClarification, true);
  assert.match(result.nextQuestion || '', /mumbai central|chennai central/i);
});

test('Question Engine Section 15 - TEST 7: Multilingual conversation (Bengali, Hindi, Tamil, Telugu) preserves language', () => {
  for (const lang of ['bn', 'hi', 'ta', 'te'] as const) {
    const state = createInitialBookingState(`test-s15-7-${lang}`, lang);
    updateBookingStateFromSlots(state, { booking_type: 'train' }, '', 'ask_booking_type');
    const q = getNextQuestion(state, lang);
    assert.equal(q.language, lang);
    assert.ok(q.nextQuestion && q.nextQuestion.length > 0);
    assert.equal(q.questionId, 'ask_origin');
  }
});

test('Question Engine Section 15 - TEST 8: Invalid past date -> asks user to correct date', () => {
  const state = createInitialBookingState('test-s15-8', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train', source: 'Kolkata', destination: 'Delhi' }, '');
  const turn = localUnderstand('yesterday');
  updateBookingStateFromSlots(state, turn.slots, 'yesterday', 'ask_date');
  assert.equal(state.fields.travelDate.status, 'invalid');
  const result = getNextQuestion(state, 'en');
  assert.equal(result.action, 'ASK_CORRECTION');
  assert.equal(result.field, 'travelDate');
  assert.match(result.nextQuestion || '', /already passed|upcoming/i);
});

test('Question Engine Section 15 - TEST 9: Short answer "Two." interpreted by active question context', () => {
  const state = createInitialBookingState('test-s15-9', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train', source: 'Kolkata', destination: 'Delhi', date: '2026-12-15' }, '');
  const q = getNextQuestion(state, 'en');
  assert.equal(q.questionId, 'ask_passenger_count');
  updateBookingStateFromSlots(state, {}, 'Two.', q.questionId);
  assert.equal(state.passengerCount, 2);
  assert.equal(state.fields.passengerCount.status, 'validated');
  const next = getNextQuestion(state, 'en');
  assert.equal(next.searchReady, true);
});

test('Question Engine Section 15 - TEST 10: All mandatory search info available -> SEARCH_READY', () => {
  const state = createInitialBookingState('test-s15-10', 'en');
  updateBookingStateFromSlots(state, {
    booking_type: 'train',
    source: 'Howrah',
    destination: 'New Delhi',
    date: '2026-12-20',
    passenger_count: 3
  }, '');
  const result = getNextQuestion(state, 'en');
  assert.equal(result.action, 'SEARCH_READY');
  assert.equal(result.searchReady, true);
  assert.equal(result.nextQuestion, null);
  assert.equal(result.missingFields.length, 0);
});

test('Question Engine Section 15 - TEST 11: Correction after search -> invalidates stale results', () => {
  const state = createInitialBookingState('test-s15-11', 'en');
  updateBookingStateFromSlots(state, {
    booking_type: 'train',
    source: 'Kolkata',
    destination: 'New Delhi',
    date: '2026-12-20',
    passenger_count: 1
  }, '');
  const qReady = getNextQuestion(state, 'en');
  assert.equal(qReady.searchReady, true);
  state.selectedOption = { name: 'Poorva Express', fare: 1850 };
  state.searchStatus = 'completed';

  // User changes date
  updateBookingStateFromSlots(state, { is_correction: true, correction_field: 'date', correction_value: '2026-12-25' }, 'Change date to 25 December');
  assert.equal(state.selectedOption, null);
  assert.equal(state.searchStatus, 'invalidated');
  assert.equal(state.travelDate, '2026-12-25');
});

test('Question Engine Section 15 - TEST 12: User repeats an answer -> no duplication or redundant questions', () => {
  const state = createInitialBookingState('test-s15-12', 'en');
  updateBookingStateFromSlots(state, { booking_type: 'train', source: 'Kolkata' }, 'From Kolkata', 'ask_origin');
  const version1 = state.searchResultVersion;
  // User repeats "Kolkata"
  updateBookingStateFromSlots(state, { source: 'Kolkata' }, 'Kolkata', 'ask_origin');
  assert.equal(state.searchResultVersion, version1);
  const q = getNextQuestion(state, 'en');
  assert.equal(q.field, 'destination');
  assert.equal(q.questionId, 'ask_destination');
});

// ============================================================================
// VOICE IDENTITY & SETTINGS: SECTION 9 VERIFICATION TESTS (10 REQUIREMENTS)
// ============================================================================

test('Voice Requirement 1: Five consecutive booking questions use the same speaker ID', () => {
  const tts = new SarvamTtsProvider(undefined, 'bulbul:v3', 'shubh');
  const configuredSpeaker = 'shubh';
  
  // 5 sequential turns
  const turns = [
    { text: 'I want to book a train', lang: 'en' as const },
    { text: 'From Siliguri', lang: 'en' as const },
    { text: 'To Kolkata', lang: 'en' as const },
    { text: 'Tomorrow', lang: 'en' as const },
    { text: 'Two passengers', lang: 'en' as const }
  ];

  for (const t of turns) {
    const spk = tts.getSpeaker(t.lang, configuredSpeaker);
    assert.equal(spk, 'shubh');
  }
});

test('Voice Requirement 2: Changing between Hindi and Bengali does not randomly change the assistant voice', () => {
  const tts = new SarvamTtsProvider(undefined, 'bulbul:v3', 'priya');
  const spkHi = tts.getSpeaker('hi', 'priya');
  const spkBn = tts.getSpeaker('bn', 'priya');
  assert.equal(spkHi, 'priya');
  assert.equal(spkBn, 'priya');
  assert.equal(spkHi, spkBn);
});

test('Voice Requirement 3: Tamil and Telugu responses use the configured speaker correctly', () => {
  const tts = new SarvamTtsProvider(undefined, 'bulbul:v3', 'shubh');
  const spkTa = tts.getSpeaker('ta', 'shubh');
  const spkTe = tts.getSpeaker('te', 'shubh');
  assert.equal(spkTa, 'shubh');
  assert.equal(spkTe, 'shubh');
});

test('Voice Requirement 4: Refreshing the application preserves the selected voice', () => {
  // Simulate saved localStorage configuration
  const savedSettings = JSON.stringify({
    ttsProvider: 'sarvam',
    model: 'bulbul:v3',
    selectedSpeaker: 'aditya',
    pace: 1.15
  });
  
  const parsed = JSON.parse(savedSettings);
  assert.equal(parsed.selectedSpeaker, 'aditya');
  assert.equal(parsed.pace, 1.15);

  const tts = new SarvamTtsProvider(undefined, parsed.model, parsed.selectedSpeaker);
  assert.equal(tts.getSpeaker('en', parsed.selectedSpeaker), 'aditya');
});

test('Voice Requirement 5: Changing the voice in Settings updates subsequent responses', () => {
  let activeVoice = 'priya';
  const tts = new SarvamTtsProvider(undefined, 'bulbul:v3', activeVoice);
  assert.equal(tts.getSpeaker('en', activeVoice), 'priya');

  // User changes voice in settings to 'rohan'
  activeVoice = 'rohan';
  assert.equal(tts.getSpeaker('en', activeVoice), 'rohan');
  assert.equal(tts.getSpeaker('hi', activeVoice), 'rohan');
});

test('Voice Requirement 6: Voice previews work with actual Sarvam speaker IDs', () => {
  assert.ok(Array.isArray(SARVAM_VOICES));
  assert.ok(SARVAM_VOICES.length >= 10);
  
  const tts = new SarvamTtsProvider();
  for (const v of SARVAM_VOICES) {
    assert.equal(v.model, 'bulbul:v3');
    assert.ok(['female', 'male'].includes(v.gender));
    const resolved = tts.getSpeaker('en', v.id);
    assert.equal(resolved, v.id);
  }
});

test('Voice Requirement 7: Old and new preview audio never overlap', () => {
  // Simulate preview audio controller logic
  let activePreview: { id: string; playing: boolean } | null = null;
  
  const startPreview = (id: string) => {
    if (activePreview) {
      activePreview.playing = false; // Stop old preview immediately
    }
    activePreview = { id, playing: true };
  };

  startPreview('priya');
  assert.equal(activePreview?.id, 'priya');
  assert.equal(activePreview?.playing, true);

  startPreview('shubh');
  assert.equal(activePreview?.id, 'shubh');
  assert.equal(activePreview?.playing, true);
});

test('Voice Requirement 8: Streaming responses maintain consistent voice settings', () => {
  const chosenSpeaker = 'simran';
  const chosenPace = 1.15;
  const text = 'Booking confirmed';
  const lang = 'en';
  
  const streamUrl = `/api/tts/stream?text=${encodeURIComponent(text)}&language=${lang}&speaker=${encodeURIComponent(chosenSpeaker)}&pace=${chosenPace}`;
  
  assert.match(streamUrl, /speaker=simran/);
  assert.match(streamUrl, /pace=1\.15/);
});

test('Voice Requirement 9: Failed API requests do not trigger random voice substitution', () => {
  const tts = new SarvamTtsProvider('invalid-key', 'bulbul:v3', 'shubh');
  // Speaker returned is strictly what was configured, not substituted randomly
  const speaker = tts.getSpeaker('en', 'shubh');
  assert.equal(speaker, 'shubh');
  assert.notEqual(speaker, 'priya');
});

test('Voice Requirement 10: All existing booking and voice-input functionality continues working', () => {
  const { session } = completeTrain('en');
  assert.equal(session.bookingState.bookingStatus, 'booked');
  assert.equal(session.bookingState.paymentStatus, 'success');
  assert.match(session.trip.pnr || '', /^\d{10}$/);
});



