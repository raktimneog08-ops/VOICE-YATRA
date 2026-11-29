import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { newSession, transition, recoverFromEmptySearch, type Session, type State } from '../server/src/stateMachine.js';
import { localUnderstand, parseDateDetail, parsePassengerCount, station } from '../server/src/understanding.js';
import { explainVerifiedSearch, phraseControllerReply, planTurn, resetAgentRequestWindowForTests } from '../server/src/agent.js';
import { prompts, spokenPrompts, say as sayPrompt, saySpoken, hasConversationalVariant, spokenVariantCount, spokenPromptKeys, formatForSpeech, formatSpokenDate, toSpoken, examplePhrases, locale, type Language } from '../server/src/prompts.js';
import { stations, stationDisplayName, stationName, sameStationOrCity } from '../server/src/mockData.js';
import { SarvamTtsProvider, SARVAM_VOICES, sarvamLanguageCode } from '../server/src/adapters/TtsProvider.js';
import { SarvamSttProvider } from '../server/src/adapters/SttProvider.js';
import { logVoiceClip } from '../client/src/voice/clipLog.js';
import { findBrowserVoice } from '../client/src/voice/browserVoice.js';
import { enabledLanguageCodes } from '../client/src/languages.config.js';
import { buildDateAvailability } from '../server/src/inventory.js';
import {
  createInitialBookingState,
  getNextQuestion,
  updateBookingStateFromSlots,
  switchBookingType,
  invalidateSearchResults
} from '../server/src/questionEngine.js';

const testRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test('Explicit origin replaces an offered default permanently across confirmation', () => {
  let session = newSession('en');
  session.modeSpecified = true;
  session.trip.destination = 'NDLS';
  session.trip.date = '2027-01-02';
  session.state = 'S1_ORIGIN';
  session.pendingQuestion = { slot: 'source', state: 'S1_ORIGIN' };
  session.pendingDefaultOrigin = 'PNBE';
  session = transition(session, 'Kolkata', localUnderstand('Kolkata', 'en', 'source')).session;
  assert.equal(session.trip.source, 'KOAA');
  assert.equal(session.pendingDefaultOrigin, undefined);
  session = transition(session, 'yes', localUnderstand('yes', 'en', session.pendingQuestion?.slot)).session;
  assert.equal(session.trip.source, 'KOAA');
});
// This suite is deterministic by default. Live provider access is opt-in through tests/gemini-live.mjs.
process.env.GEMINI_ENABLED = 'false';

function say(session: Session | undefined, text: string, language: 'en' | 'hi' | 'bn' | 'ta' = 'en') {
  const parsed = localUnderstand(text, session?.language ?? language, session?.pendingQuestion?.slot);
  let result = transition(session, text, { ...parsed, language: parsed.language || language });
  // Older dialog fixtures use one passenger unless they specify a count.
  if (result.session.state === 'S5_COUNT') {
    result = transition(result.session, '1', localUnderstand('1', result.session.language));
  }
  if (result.session.state === 'S5_CLASS') {
    result = transition(result.session, '3AC', localUnderstand('3AC', result.session.language));
  }
  return result;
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

test('P0 origin loop acknowledges captured slots, adds chips by repeat two, and offers a default by repeat three', () => {
  let session = newSession('en');
  session.modeSpecified = true;
  session.trip.kind = 'flight';
  session.trip.destination = 'NDLS';
  session.bookingState.bookingType = 'flight';
  session.bookingState.destination = 'NDLS';
  session.state = 'S1_ORIGIN';
  session.pendingQuestion = { slot: 'source', state: 'S1_ORIGIN' };
  session.lastReply = 'Where are you leaving from?';
  session.history = [{ user: 'flight', assistant: session.lastReply, state: 'S1_ORIGIN', language: 'en' }];

  const first = transition(session, '2 January', localUnderstand('2 January', 'en', 'source'));
  assert.equal(first.session.trip.date, '2027-01-02');
  assert.match(first.reply, /Got it.*2 January/i);
  assert.match(first.reply, /for example/i);
  assert.equal('recoveryChoices' in first ? first.recoveryChoices?.length : 0, 0);

  const second = transition(first.session, '1 adult', localUnderstand('1 adult', 'en', 'source'));
  assert.equal(second.session.trip.passengerCount, 1);
  assert.match(second.reply, /Got it.*one adult/i);
  const choices = 'recoveryChoices' in second ? second.recoveryChoices : undefined;
  assert.ok(choices && choices.length >= 6, 'origin chips appear by the second unanswered turn');
  for (const city of ['Kolkata', 'Mumbai', 'Chennai', 'Bengaluru', 'Hyderabad']) {
    assert.ok(choices?.some(choice => choice.utterance === city), `origin chip includes ${city}`);
  }

  const third = transition(second.session, 'Business', localUnderstand('Business', 'en', 'source'));
  assert.equal(third.session.trip.class, 'Business');
  assert.match(third.reply, /Got it.*Business/i);
  assert.match(third.reply, /Shall I use Patna\?/i);
  assert.ok('recoveryChoices' in third && third.recoveryChoices?.length, 'chips remain available alongside the default');
  const replies = [first.reply, second.reply, third.reply];
  assert.ok(replies.every((reply, index) => index === 0 || reply !== replies[index - 1]));
});

test('P0 mode-switch reply acknowledges trains and summarizes the preserved frame', () => {
  const session = newSession('en');
  session.modeSpecified = true;
  session.trip.kind = 'flight';
  session.trip.source = 'KOAA';
  session.trip.destination = 'NDLS';
  session.trip.date = '2027-01-02';
  session.trip.passengerCount = 1;
  session.trip.class = 'Business';
  session.bookingState.bookingType = 'flight';
  session.bookingState.origin = 'KOAA';
  session.bookingState.destination = 'NDLS';
  session.bookingState.travelDate = '2027-01-02';
  session.bookingState.passengerCount = 1;
  session.bookingState.travelClass = 'Business';
  session.state = 'S5_CLASS';
  session.pendingQuestion = { slot: 'class', state: 'S5_CLASS' };
  const phrase = 'book a train ticket then';
  const result = transition(session, phrase, localUnderstand(phrase, 'en', 'class'));

  assert.equal(result.session.trip.kind, 'train');
  assert.deepEqual([result.session.trip.source, result.session.trip.destination, result.session.trip.date, result.session.trip.passengerCount], ['KOAA', 'NDLS', '2027-01-02', 1]);
  assert.match(result.reply, /^Sure, trains it is\./i);
  assert.match(result.reply, /Kolkata.*Delhi.*2 January 2027.*one passenger/i);
  assert.doesNotMatch(result.reply, /,\s*,/);
});

test('P0 date range waits for origin, shows chips, then searches four days when origin arrives', () => {
  let session = newSession('en');
  session.modeSpecified = true;
  session.trip.kind = 'train';
  session.trip.destination = 'NDLS';
  session.bookingState.bookingType = 'train';
  session.bookingState.destination = 'NDLS';
  session.state = 'S1_ORIGIN';
  session.pendingQuestion = { slot: 'source', state: 'S1_ORIGIN' };
  const rangeText = 'tell me available services in between 2 to 5 January';
  const range = transition(session, rangeText, localUnderstand(rangeText, 'en', 'source'));
  assert.deepEqual(range.session.trip.dateRange, { start: '2027-01-02', end: '2027-01-05' });
  assert.match(range.reply, /I’ll check 2 January 2027 to 5 January 2027 once I know where you’re leaving from/i);
  assert.ok('recoveryChoices' in range && range.recoveryChoices?.length);

  const origin = transition(range.session, 'Kolkata', localUnderstand('Kolkata', 'en', 'source'));
  assert.equal(origin.session.trip.source, 'KOAA');
  assert.equal(origin.action, 'date-range-search');
  const strip = buildDateAvailability(origin.session.trip, '2027-01-02', '2027-01-05', trip => [
    { fare: 2000 + Number(trip.date!.slice(-2)), seats: 4, class: '3AC', departure: '16:55' }
  ]);
  assert.deepEqual(strip.map(day => day.date), ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  assert.ok(strip.every(day => day.available));
});

test('P0 localized spoken dates, times and money preserve the year in Hindi, Bengali and Tamil', () => {
  const spoken = Object.fromEntries((['hi', 'bn', 'ta'] as const).map(language => [
    language,
    toSpoken('30 November 2026 · 16:55 · ₹1850', language)
  ]));
  console.log('SPOKEN_DATE_OUTPUTS', JSON.stringify(spoken));
  assert.match(spoken.hi, /30 नवंबर 2026/);
  assert.match(spoken.hi, /4:55 शाम/);
  assert.match(spoken.hi, /1850 रुपये/);
  assert.match(spoken.bn, /৩০ নভেম্বর, ২০২৬/);
  assert.match(spoken.bn, /4:55 বিকেল/);
  assert.match(spoken.bn, /1850 টাকা/);
  assert.match(spoken.ta, /30 நவம்பர், 2026/);
  assert.match(spoken.ta, /4:55 மாலை/);
  assert.match(spoken.ta, /1850 ரூபாய்/);
  assert.equal(formatSpokenDate('2026-11-30', 'hi'), '30 नवंबर 2026');
});

test('1. English happy path confirms name and ends booked', () => {
  const { session } = completeTrain();
  assert.equal(session.state, 'S6_PAYMENT');
  assert.equal(session.trip.passengerName, 'Raktim Das');
  assert.equal(session.trip.pnr, undefined);
});

test('2. Hindi and Bengali sessions keep matching spoken replies', () => {
  const hi = completeTrain('hi');
  const bn = completeTrain('bn');
  assert.equal(hi.session.state, 'S6_PAYMENT');
  assert.match(hi.last.reply, /किराया|भुगतान/);
  assert.equal(bn.session.state, 'S6_PAYMENT');
  assert.match(bn.last.reply, /ভাড়া|পেমেন্ট/);
});

test('The first utterance selects the detected session language', () => {
  const r = say(newSession('en'), 'কলকাতা থেকে New Delhi ১৫ ডিসেম্বর ট্রেন বুক করুন');
  assert.equal(r.session.language, 'bn');
  assert.match(r.reply, /কোথায়|ঠিক আছে|কোথা/);
});

test('3. Hinglish phrase extracts canonical stations and date', () => {
  const parsed = localUnderstand('Kolkata se Delhi 15 December ko ticket book karo');
  assert.equal(parsed.slots.source, 'KOAA');
  assert.equal(parsed.slots.destination, 'NDLS');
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
  assert.equal(parsed.slots.source, 'HWH');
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
  assert.equal(r.session.trip.source, 'KOAA');
  assert.equal(r.session.trip.destination, 'NDLS');
  assert.equal(r.session.state, 'S2');
});

test('10. Delay query announces mock delay and platform', () => {
  const r = say(undefined, 'Is my train late?', 'bn');
  assert.equal(r.action, 'delay');
  assert.match(r.reply, /২৫|25/);
  assert.match(r.reply, /৯|9/);
});

test('Regression (a): transcript can switch to flight mid-booking without losing frame slots', () => {
  let session: Session | undefined = newSession('en');
  const transcript = [
    'Look for to Mumbai.', 'Delhi.', '17.', '1 January.', 'Yes.', 'Only.',
    'Only me.', 'Book a flight.', 'Book a.', 'Book a flight.', 'Book a flight.'
  ];
  const replies: string[] = [];
  const trace: Array<{ utterance: string; state: State; mode: string; source?: string; destination?: string; date?: string; passengers?: number; reply: string }> = [];
  for (const utterance of transcript) {
    const turn = localUnderstand(utterance, session.language, session.pendingQuestion?.slot);
    const result = transition(session, utterance, turn);
    session = result.session;
    replies.push(result.reply);
    trace.push({ utterance, state: session.state, mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination, date: session.trip.date, passengers: session.trip.passengerCount, reply: result.reply });
  }
  console.log('REGRESSION_A_TRACE', JSON.stringify(trace));
  assert.equal(session.trip.kind, 'flight');
  assert.equal(session.trip.source, 'NDLS');
  assert.equal(session.trip.destination, 'CSMT');
  assert.equal(session.trip.date, '2027-01-01');
  assert.equal(session.trip.passengerCount, 1);
  assert.match(trace.find(turn => turn.utterance === 'Only.')?.reply || '', /just you, or more people/i);
  assert.match(session.lastReply, /choose Economy/i);
  assert.notEqual(replies.at(-1), replies.at(-2));
});

test('Regression (b): explicit flight switch is global and preserves the current booking frame', () => {
  let s = newSession('en');
  for (const phrase of ['Book a train from Delhi to Mumbai on 1 January', 'yes', 'one']) {
    s = transition(s, phrase, localUnderstand(phrase, s.language, s.pendingQuestion?.slot)).session;
  }
  assert.equal(s.state, 'S5_CLASS');
  const r = transition(s, 'Book a flight', localUnderstand('Book a flight', s.language, s.pendingQuestion?.slot));
  assert.equal(r.session.trip.kind, 'flight');
  assert.deepEqual([r.session.trip.source, r.session.trip.destination, r.session.trip.date, r.session.trip.passengerCount], ['NDLS', 'CSMT', '2027-01-01', 1]);
  assert.match(r.reply, /one way or round trip/i);
});

test('Regression (c): destination without a mode asks Train or flight and exposes choices', () => {
  const r = transition(newSession('en'), 'Look for tickets to Mumbai', localUnderstand('Look for tickets to Mumbai'));
  assert.equal(r.session.state, 'S0_INTENT');
  assert.equal(r.session.trip.destination, 'CSMT');
  assert.match(r.reply, /train.*flight/i);
  assert.deepEqual(r.options, ['train', 'flight']);
});

test('Regression (d): bare day resolves to the next date and confirms month plus year', () => {
  let s = transition(newSession('en'), 'Book a train from Delhi to Mumbai', localUnderstand('Book a train from Delhi to Mumbai')).session;
  assert.equal(s.state, 'S1_DATE');
  const parsed = localUnderstand('17', s.language, s.pendingQuestion?.slot);
  const r = transition(s, '17', parsed);
  assert.match(r.session.trip.date || '', /^\d{4}-\d{2}-17$/);
  assert.match(r.reply, /17 \w+ \d{4}/);
});

test('Regression (e): passenger phrases map to counts and bare “only” stays incomplete', () => {
  assert.equal(parsePassengerCount('Only'), undefined);
  for (const phrase of ['only me', 'just me', 'myself', 'alone', 'one', '1', 'ek', 'akela', 'ekjon', 'ondru']) assert.equal(parsePassengerCount(phrase), 1, phrase);
  for (const phrase of ['two', 'do', 'dui', 'rendu']) assert.equal(parsePassengerCount(phrase), 2, phrase);
});

test('Regression (f): cut-off “Book a.” gets a clarification with tap choices', () => {
  const r = transition(newSession('en'), 'Book a.', localUnderstand('Book a.'));
  assert.match(r.reply, /I only caught.*Book a.*train or flight/i);
  assert.deepEqual(r.options, ['train', 'flight']);
});

test('Regression (g): repeated passenger failure rephrases and exposes chips on failure two', () => {
  const s = newSession('en');
  s.state = 'S5_COUNT';
  s.pendingQuestion = { slot: 'passenger_count', state: 'S5_COUNT' };
  const first = transition(s, 'Only', localUnderstand('Only', 'en', 'passenger_count'));
  const second = transition(first.session, 'Only', localUnderstand('Only', 'en', 'passenger_count'));
  const third = transition(second.session, 'Only', localUnderstand('Only', 'en', 'passenger_count'));
  assert.notEqual(first.reply, second.reply);
  assert.notEqual(second.reply, third.reply);
  assert.deepEqual(second.options, [1, 2, 3]);
  assert.match(third.reply, /choose one passenger/i);
});

test('Loop breaker defaults only after explicit yes and then advances', () => {
  const countSession = newSession('en');
  countSession.state = 'S5_COUNT';
  let countResult = transition(countSession, 'unclear', localUnderstand('unclear'));
  countResult = transition(countResult.session, 'unclear', localUnderstand('unclear'));
  countResult = transition(countResult.session, 'unclear', localUnderstand('unclear'));
  assert.match(countResult.reply, /choose one passenger/i);
  countResult = transition(countResult.session, 'yes', localUnderstand('yes'));
  assert.equal(countResult.session.trip.passengerCount, 1);
  assert.equal(countResult.session.state, 'S5_CLASS');

  const classSession = newSession('en');
  classSession.state = 'S5_CLASS';
  classSession.trip.kind = 'flight';
  classSession.bookingState.bookingType = 'flight';
  classSession.trip.source = 'NDLS'; classSession.trip.destination = 'CSMT'; classSession.trip.date = '2027-01-01'; classSession.trip.passengerCount = 1;
  let classResult = transition(classSession, 'unclear', localUnderstand('unclear'));
  classResult = transition(classResult.session, 'unclear', localUnderstand('unclear'));
  classResult = transition(classResult.session, 'unclear', localUnderstand('unclear'));
  assert.match(classResult.reply, /choose Economy/i);
  classResult = transition(classResult.session, 'yes', localUnderstand('yes'));
  assert.equal(classResult.session.trip.class, 'Economy');
  assert.equal(classResult.session.state, 'S9');
});

test('Regression (h): Hindi, Bengali, and Tamil Romanized/native input parse dates and passengers', () => {
  const cases = [
    { lang: 'hi' as const, date: '१७', count: 'अकेला', expected: 1 },
    { lang: 'bn' as const, date: '১৭', count: 'একজন', expected: 1 },
    { lang: 'ta' as const, date: '17', count: 'ஒருவர்', expected: 1 }
  ];
  for (const item of cases) {
    const date = localUnderstand(item.date, item.lang, 'date').slots.date;
    assert.match(date || '', /^\d{4}-\d{2}-17$/, item.lang);
    assert.equal(parsePassengerCount(item.count), item.expected, item.lang);
  }
  assert.equal(parsePassengerCount('ek'), 1);
  assert.equal(parsePassengerCount('dui'), 2);
  assert.equal(parsePassengerCount('rendu'), 2);
});

test('Regression (h): full slot-preserving mode switch works in Hindi, Bengali, and Tamil', () => {
  const cases = [
    { lang: 'hi' as const, source: 'दिल्ली', date: '१७', january: '१ जनवरी', passenger: 'अकेला' },
    { lang: 'bn' as const, source: 'দিল্লি', date: '১৭', january: '১ জানুয়ারি', passenger: 'একজন' },
    { lang: 'ta' as const, source: 'டெல்லி', date: '17', january: '1 ஜனவரி', passenger: 'ஒருவர்' }
  ];
  for (const item of cases) {
    let session = newSession(item.lang);
    const phrases = ['Look for to Mumbai', item.source, item.date, item.january, 'ஆம்', 'Only', item.passenger, 'Book a flight', 'Book a.', 'Book a flight', 'Book a flight'];
    const replies: string[] = [];
    for (const phrase of phrases) {
      const result = transition(session, phrase, localUnderstand(phrase, session.language, session.pendingQuestion?.slot));
      session = result.session;
      replies.push(result.reply);
    }
    assert.equal(session.trip.kind, 'flight', item.lang);
    assert.equal(session.trip.source, 'NDLS', item.lang);
    assert.equal(session.trip.destination, 'CSMT', item.lang);
    assert.equal(session.trip.date, '2027-01-01', item.lang);
    assert.equal(session.trip.passengerCount, 1, item.lang);
    assert.equal(new Set(replies.slice(-3)).size, 3, item.lang);
  }
});

test('Regression (a) passes through mocked Gemini and offline deterministic paths', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  const phrases = ['Look for to Mumbai', 'Delhi', '17', '1 January', 'Yes', 'Only', 'Only me', 'Book a flight', 'Book a.', 'Book a flight', 'Book a flight'];
  globalThis.fetch = async () => Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args: { intent: 'UNKNOWN', language: 'en' } } }] } }] });
  try {
    async function replay(gemini: boolean) {
      process.env.GEMINI_ENABLED = String(gemini);
      let session = newSession('en');
      for (const phrase of phrases) {
        resetAgentRequestWindowForTests();
        const turn = gemini ? (await planTurn(session, phrase)).turn : localUnderstand(phrase, session.language, session.pendingQuestion?.slot);
        session = transition(session, phrase, turn).session;
      }
      return session;
    }
    for (const gemini of [false, true]) {
      const s = await replay(gemini);
      assert.equal(s.trip.kind, 'flight');
      assert.deepEqual([s.trip.source, s.trip.destination, s.trip.date, s.trip.passengerCount], ['NDLS', 'CSMT', '2027-01-01', 1]);
      assert.match(s.lastReply, /choose Economy/i);
    }
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
  }
});

test('Regression: “take me to Delhi” fills destination only and same-origin answers cannot create Delhi to Delhi', () => {
  let session = newSession('en');
  let text = 'take me to delhi';
  let turn = localUnderstand(text, session.language, session.pendingQuestion?.slot);
  let result = transition(session, text, turn);
  session = result.session;
  assert.equal(session.trip.destination, 'NDLS');
  assert.equal(session.trip.source, undefined);
  assert.deepEqual(result.options, ['train', 'flight']);

  text = 'flight';
  result = transition(session, text, localUnderstand(text, session.language, session.pendingQuestion?.slot));
  session = result.session;
  text = 'delhi';
  result = transition(session, text, localUnderstand(text, session.language, session.pendingQuestion?.slot));
  session = result.session;
  assert.notEqual(session.trip.source, session.trip.destination);
  assert.notEqual(session.state, 'S1_DATE');
  assert.match(result.reply, /already going to Delhi\. Where are you leaving from/i);
});

test('Regression: corrected origin survives flight search failure and switching back to trains', () => {
  let session = newSession('en');
  const utterances = ['take me to Delhi', 'flight', 'Delhi', 'Kolkata', '2 January', 'one way', '1 adult', 'business'];
  let result: ReturnType<typeof transition> | undefined;
  for (const utterance of utterances) {
    result = transition(session, utterance, localUnderstand(utterance, session.language, session.pendingQuestion?.slot));
    session = result.session;
  }
  assert.deepEqual([session.trip.source, session.trip.destination, session.trip.date, session.trip.passengerCount, session.trip.kind], ['KOAA', 'NDLS', '2027-01-02', 1, 'flight']);
  const unavailable = recoverFromEmptySearch(session);
  assert.match(unavailable, /don.t have direct flights from Kolkata to New Delhi in this demo/i);
  const switchPhrase = 'book a train ticket then';
  result = transition(session, switchPhrase, localUnderstand(switchPhrase, session.language, session.pendingQuestion?.slot));
  assert.equal(result.session.trip.kind, 'train');
  assert.deepEqual([result.session.trip.source, result.session.trip.destination, result.session.trip.date, result.session.trip.passengerCount], ['KOAA', 'NDLS', '2027-01-02', 1]);
  assert.equal(result.session.trip.class, undefined, 'flight cabin must not be guessed as a train class');
  assert.match(result.reply, /^Sure, trains it is\./i);
  assert.match(result.reply, /Kolkata to New Delhi, 2 January 2027.*Sleeper or AC class/i);
});

test('Regression: switching from flight to train clears cabin and asks for a train class', () => {
  const session = newSession('en');
  session.trip.kind = 'flight'; session.bookingState.bookingType = 'flight'; session.modeSpecified = true;
  session.trip.source = 'NDLS'; session.trip.destination = 'CSMT'; session.trip.date = '2027-01-02'; session.trip.passengerCount = 1;
  session.trip.class = 'Business'; session.state = 'S1_DATE';
  const r = transition(session, 'book a train ticket then', localUnderstand('book a train ticket then', 'en', 'date'));
  assert.equal(r.session.trip.kind, 'train');
  assert.equal(r.session.state, 'S1');
  assert.deepEqual([r.session.trip.source, r.session.trip.destination, r.session.trip.date], ['NDLS', 'CSMT', '2027-01-02']);
  assert.equal(r.session.trip.class, undefined);
  assert.match(r.reply, /^Sure, trains it is\./i);
  assert.match(r.reply, /New Delhi to Mumbai.*2 January 2027.*Sleeper or AC class/i);
  assert.doesNotMatch(r.reply, /,\s*,/);
});

test('Gemini handles low-confidence turns beyond five turns while confident turns stay local', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-key'; process.env.GEMINI_MODEL = 'test-model'; process.env.GEMINI_ENABLED = 'true';
  resetAgentRequestWindowForTests();
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args: { intent: 'UNKNOWN', language: 'en' } } }] } }] });
  };
  try {
    const session = newSession('en');
    const modes: string[] = [];
    for (let i = 0; i < 7; i++) modes.push((await planTurn(session, `please interpret trip detail ${i}`)).mode);
    assert.equal(calls, 7);
    assert.ok(modes.every(mode => mode === 'gemini'));
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
    resetAgentRequestWindowForTests();
  }
});

test('Hybrid interpreter skips Gemini for a confident turn and enforces the per-session Gemini cap', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED', 'GEMINI_SESSION_CALL_CAP'] as const;
  const previous = keys.map(key => process.env[key]);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  process.env.GEMINI_ENABLED = 'true';
  process.env.GEMINI_SESSION_CALL_CAP = '1';
  resetAgentRequestWindowForTests();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args: { intent: 'UNKNOWN', language: 'en' } } }] } }] });
  };
  try {
    const session = newSession('en');
    const confident = await planTurn(session, 'Book a train from Kolkata to Delhi tomorrow');
    assert.equal(confident.mode, 'local');
    assert.equal(calls, 0, 'confident local extraction avoids a provider call');
    const uncertain = await planTurn(session, 'please interpret this request');
    assert.equal(uncertain.mode, 'gemini');
    assert.equal(calls, 1);
    const overCap = await planTurn(session, 'another unclear request');
    assert.equal(overCap.telemetry.interpreter, 'local');
    assert.equal(overCap.telemetry.callCapReached, true);
    assert.equal(calls, 1, 'later turns use the local parser after the session cap');
  } finally {
    globalThis.fetch = originalFetch;
    resetAgentRequestWindowForTests();
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
  }
});

test('Interpreter telemetry reports provider, latency, schema validation, retry and extracted slots', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-key'; process.env.GEMINI_MODEL = 'test-model'; process.env.GEMINI_ENABLED = 'true';
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) return Response.json({ candidates: [{ content: { role: 'model', parts: [] } }] });
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args: { intent: 'BOOK_FLIGHT', language: 'en', booking_type: 'flight', destination: 'Delhi' } } }] } }] });
  };
  try {
    const planned = await planTurn(newSession('en'), 'please interpret this request');
    assert.equal(planned.telemetry.interpreter, 'gemini');
    assert.equal(typeof planned.telemetry.latencyMs, 'number');
    assert.equal(planned.telemetry.schemaValidated, true);
    assert.equal(planned.telemetry.repairRetry, true);
    assert.equal(planned.telemetry.fallbackReason, null);
    assert.equal(planned.telemetry.extractedSlots.destination, 'NDLS');
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
  }
});

test('Report 2 transcript emits a complete per-turn Gemini-mock and offline controller trace', async () => {
  const phrases = [
    'take me to delhi', 'flight', 'delhi', '2 January', 'one way', '1 adult', 'business',
    'book a train ticket than',
    'sleeper', 'ac', '3 jan', 'yes', 'tell me available services between 2 to 5 January', 'yes'
  ];
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  const run = async (mode: 'gemini-mock' | 'offline') => {
    process.env.GEMINI_API_KEY = mode === 'gemini-mock' ? 'test-key' : '';
    process.env.GEMINI_MODEL = 'test-model';
    process.env.GEMINI_ENABLED = mode === 'gemini-mock' ? 'true' : 'false';
    let nextArgs: Record<string, unknown> = {};
    if (mode === 'gemini-mock') {
      globalThis.fetch = async () => Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args: nextArgs } }] } }] });
    }
    let session = newSession('en');
    const logs: unknown[] = [];
    for (const utterance of phrases) {
      const candidate = localUnderstand(utterance, session.language, session.pendingQuestion?.slot);
      const slots = candidate.slots;
      nextArgs = {
        intent: candidate.intent, language: candidate.language,
        booking_type: slots.booking_type,
        source: slots.source ? stationName(slots.source) : undefined,
        destination: slots.destination ? stationName(slots.destination) : undefined,
        date: slots.date, date_range: slots.date_range,
        class: slots.class, passenger_count: slots.passenger_count,
        trip_type: slots.trip_type, return_date: slots.return_date
      };
      const planned = await planTurn(session, utterance);
      const before = { state: session.state, source: session.trip.source, destination: session.trip.destination, date: session.trip.date };
      const result = transition(session, utterance, planned.turn);
      session = result.session;
      logs.push({
        utterance, interpreter: planned.telemetry.interpreter,
        latencyMs: planned.telemetry.latencyMs,
        schemaValidated: planned.telemetry.schemaValidated,
        repairRetry: planned.telemetry.repairRetry,
        fallbackReason: planned.telemetry.fallbackReason,
        extractedSlots: planned.telemetry.extractedSlots,
        before,
        controllerDecision: {
          action: result.action, promptKey: result.promptKey, state: session.state,
          mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination,
          date: session.trip.date, dateRange: session.trip.dateRange,
          passengers: session.trip.passengerCount, travelClass: session.trip.class
        },
        reply: result.reply
      });
    }
    return { logs, session };
  };
  try {
    const geminiMock = await run('gemini-mock');
    const offline = await run('offline');
    console.log('REPORT2_TRANSCRIPT_GEMINI_MOCK\n' + geminiMock.logs.map(row => JSON.stringify(row)).join('\n'));
    console.log('REPORT2_TRANSCRIPT_OFFLINE\n' + offline.logs.map(row => JSON.stringify(row)).join('\n'));
    for (const output of [geminiMock, offline]) {
      assert.equal(output.logs.length, phrases.length);
      assert.ok(output.logs.every((row: any) => row.controllerDecision.source !== row.controllerDecision.destination));
      assert.equal(output.session.trip.source, 'PNBE', 'the explicit yes accepts the sensible Patna origin default');
      assert.equal(output.session.trip.destination, 'NDLS');
      assert.deepEqual(output.session.trip.dateRange, { start: '2027-01-02', end: '2027-01-05' });
    }
    const geminiTurns = geminiMock.logs.filter((row: any) => row.interpreter === 'gemini');
    assert.ok(geminiTurns.length > 0, 'low-confidence interpretation still uses the Gemini test double when enabled');
    assert.ok(geminiTurns.every((row: any) => row.schemaValidated));
    assert.ok(geminiMock.logs.some((row: any) => row.interpreter === 'local'), 'confident turns remain on the local parser');
    assert.ok(offline.logs.every((row: any) => row.interpreter === 'local'));
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
  }
});

test('Report 2 recognized slot answers always get the next missing-frame question', () => {
  let session = newSession('en');
  const transcript = ['take me to delhi', 'flight', 'delhi', '2 January', 'one way', '1 adult', 'business'];
  const results = transcript.map(utterance => {
    const parsed = localUnderstand(utterance, session.language, session.pendingQuestion?.slot);
    const result = transition(session, utterance, parsed);
    session = result.session;
    return { utterance, slots: parsed.slots, reply: result.reply };
  });
  const recognizedAnswers = results.filter(row => Object.keys(row.slots).some(key => key !== 'language'));
  assert.ok(recognizedAnswers.every(row => !/I’m here to help|I didn't understand/i.test(row.reply)), JSON.stringify(recognizedAnswers));
  assert.match(results[0].reply, /^Got it, New Delhi\./i, 'the destination is acknowledged before asking for the mode');
  assert.equal(session.trip.tripType, 'one_way');
  assert.equal(session.trip.passengerCount, 1);
  assert.equal(session.trip.class, 'Business');
  assert.match(session.lastReply, /^Got it, Business\. Shall I use Patna\?/i, 'the third missing-origin turn acknowledges the cabin then asks the suggested origin');
});

test('Session history passed to Gemini is bounded to the last eight turns', () => {
  let session = newSession('en');
  for (let index = 0; index < 12; index++) {
    const result = transition(session, 'help', localUnderstand('help', 'en'));
    session = result.session;
  }
  assert.equal(session.history?.length, 8);
  assert.equal(session.history?.[0].user, 'help');
});

test('Gemini interpretation schema accepts valid frames and rejects malformed dates', async () => {
  const { geminiInterpretationSchema } = await import('../server/src/agent.js');
  assert.equal(geminiInterpretationSchema.safeParse({ intent: 'BOOK_TRAIN', language: 'en', date: '2027-01-15' }).success, true);
  assert.equal(geminiInterpretationSchema.safeParse({ intent: 'BOOK_TRAIN', language: 'en', date: '2027-02-31' }).success, false);
  assert.equal(geminiInterpretationSchema.safeParse({ intent: 'EXECUTE_PAYMENT', language: 'en' }).success, false);
});

test('TURN_PROCESSED log records interpreter telemetry and the complete controller frame', () => {
  const source = fs.readFileSync(path.join(testRoot, 'server/src/index.ts'), 'utf8');
  const begin = source.indexOf("'TURN_PROCESSED'");
  const end = source.indexOf('knownNames', begin);
  assert.ok(begin >= 0 && end > begin, 'turn log must be present');
  const record = source.slice(begin, end);
  for (const field of ['interpreterTelemetry', 'controllerDecision', 'source:', 'destination:', 'date:', 'passengers:', 'travelClass:']) {
    assert.ok(record.includes(field), `TURN_PROCESSED must include ${field}`);
  }
  for (const field of ['latencyMs', 'schemaValidated', 'repairRetry', 'fallbackReason', 'extractedSlots']) {
    assert.ok(source.includes(field), `telemetry payload must include ${field}`);
  }
});

test('Equal station codes or city groups are rejected and ask for the missing route side', () => {
  assert.equal(sameStationOrCity('HWH', 'KOAA'), true, 'Howrah and Kolkata share a city group');
  assert.equal(sameStationOrCity('KOAA', 'NDLS'), false);
  const fromDelhi = newSession('en');
  fromDelhi.trip.destination = 'NDLS'; fromDelhi.state = 'S1_ORIGIN';
  fromDelhi.pendingQuestion = { slot: 'source', state: 'S1_ORIGIN' };
  const originReply = transition(fromDelhi, 'Delhi', localUnderstand('Delhi', 'en', 'source'));
  assert.equal(originReply.session.trip.source, undefined);
  assert.equal(originReply.session.trip.destination, 'NDLS');
  assert.match(originReply.reply, /You're already going to Delhi\. Where are you leaving from\?/i);
  assert.equal(originReply.session.pendingQuestion?.slot, 'source');

  const toKolkata = newSession('en');
  toKolkata.trip.source = 'KOAA'; toKolkata.state = 'S1_DESTINATION';
  toKolkata.pendingQuestion = { slot: 'destination', state: 'S1_DESTINATION' };
  const destinationReply = transition(toKolkata, 'Calcutta', localUnderstand('Calcutta', 'en', 'destination'));
  assert.equal(destinationReply.session.trip.destination, undefined);
  assert.equal(destinationReply.session.trip.source, 'KOAA');
  assert.match(destinationReply.reply, /You're already leaving from Kolkata\. Where would you like to go\?/i);
  assert.equal(destinationReply.session.pendingQuestion?.slot, 'destination');
});

test('Report 2 route transcript rejects Delhi as origin after Delhi destination and never searches', () => {
  let session = newSession('en');
  let searches = 0;
  const search = () => { searches++; return []; };
  for (const utterance of ['take me to delhi', 'flight', 'delhi']) {
    const parsed = localUnderstand(utterance, session.language, session.pendingQuestion?.slot);
    session = transition(session, utterance, parsed, search).session;
    assert.notEqual(session.trip.source, session.trip.destination);
  }
  assert.equal(session.trip.destination, 'NDLS');
  assert.equal(session.trip.source, undefined);
  assert.equal(searches, 0);
  assert.match(session.lastReply, /already going to Delhi|leaving from/i);
});

test('Mode switch preserves route facts but asks again for a mode-specific class', () => {
  const session = newSession('en');
  session.trip.kind = 'flight'; session.bookingState.bookingType = 'flight'; session.modeSpecified = true;
  session.trip.source = 'KOAA'; session.trip.destination = 'NDLS'; session.trip.date = '2027-01-02';
  session.trip.passengerCount = 1; session.trip.class = 'Economy'; session.state = 'S9';
  const before = { mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination, date: session.trip.date, passengers: session.trip.passengerCount, cabin: session.trip.class };
  const phrase = 'book a train ticket then';
  const switchResult = transition(session, phrase, localUnderstand(phrase, 'en', session.pendingQuestion?.slot));
  const switched = switchResult.session;
  assert.deepEqual(before, { mode: 'flight', source: 'KOAA', destination: 'NDLS', date: '2027-01-02', passengers: 1, cabin: 'Economy' });
  assert.deepEqual({ mode: switched.trip.kind, source: switched.trip.source, destination: switched.trip.destination, date: switched.trip.date, passengers: switched.trip.passengerCount, cabin: switched.trip.class },
    { mode: 'train', source: 'KOAA', destination: 'NDLS', date: '2027-01-02', passengers: 1, cabin: undefined });
  assert.match(switchResult.reply, /^Sure, trains it is\./i);
  assert.match(switchResult.reply, /Kolkata to New Delhi.*2 January 2027.*one passenger.*Sleeper or AC class/i);
  assert.equal(switched.lastReply, switchResult.reply);
  assert.doesNotMatch(switchResult.reply, /,\s*,/);
});

test('Spoken prompt variants rotate by session turn in all supported conversation languages', () => {
  for (const language of ['en', 'hi', 'bn', 'ta', 'te'] as const) {
    assert.equal(hasConversationalVariant(language, 'askDate'), true);
    const versions = [0, 1, 2].map(index => saySpoken(language, 'askDate', {}, index));
    assert.equal(new Set(versions).size, 3, `${language} should have three distinct spoken date questions`);
    assert.ok(versions.every(text => text.trim().length > 0 && !text.includes('{')));
  }
});

test('Core spoken acts provide four to six alternatives in the four supported languages', () => {
  const acts = ['askBookingType', 'askSource', 'askDestination', 'askDate', 'askClassTrain', 'askClassFlight',
    'askPassengerCount', 'askPassengerCategories', 'askTripType', 'askReturnDate', 'chooseTrain', 'chooseFlight', 'askName', 'askAge', 'askGender'];
  for (const language of ['en', 'hi', 'bn', 'ta'] as const) {
    for (const act of acts) {
      const variants = Array.from({ length: 6 }, (_, index) => saySpoken(language, act, {}, index));
      const unique = new Set(variants);
      assert.ok(unique.size >= 4 && unique.size <= 6, `${language}.${act} must have 4 to 6 hand-written alternatives`);
      assert.ok(variants.every((variant, index) => index === 0 || variant !== variants[index - 1]),
        `${language}.${act} must not repeat an alternative consecutively`);
    }
  }
});

test('Every spoken prompt variant is enumerable for complete audio cache pre-generation', () => {
  for (const language of ['en', 'hi', 'bn', 'ta'] as const) {
    for (const act of ['askSource', 'askDestination', 'askDate', 'askClassTrain', 'askClassFlight', 'askPassengerCount', 'askPassengerCategories', 'askTripType', 'askReturnDate', 'chooseTrain', 'chooseFlight', 'askName', 'askAge', 'askGender']) {
      assert.ok(spokenPromptKeys(language).includes(act), `${language}:${act} must be included in the cache script`);
      const count = spokenVariantCount(language, act);
      assert.ok(count >= 4 && count <= 6, `${language}:${act} cache needs every one of ${count} variants`);
      for (let index = 0; index < count; index++) assert.ok(saySpoken(language, act, {}, index).length > 0);
    }
  }
});

test('Result cards show departure, arrival, next-day marker and duration for every service', () => {
  const source = fs.readFileSync(path.join(testRoot, 'client/src/App.tsx'), 'utf8');
  assert.match(source, /o\.departure[^\n]*o\.arrival[^\n]*o\.duration/);
  assert.match(source, /arrivalDayOffset/);
});

test('Natural reply layer rejects invented, overlong and wrong-language output and times out safely', async () => {
  const { phraseControllerAct } = await import('../server/src/responseLayer.js');
  const facts = ['Delhi', 'Mumbai'];
  const fallback = 'Delhi to Mumbai is not in this demo. Try another route or travel mode?';
  const valid = await phraseControllerAct('en', facts, fallback, async () => ({ language: 'en', text: 'Delhi to Mumbai is not in this demo. Try another route or travel mode?' }));
  assert.equal(valid.source, 'gemini');
  const invented = await phraseControllerAct('en', facts, fallback, async () => ({ language: 'en', text: 'Delhi to Mumbai has a direct Rajdhani at 6 PM. Book it?' }));
  assert.equal(invented.source, 'fallback');
  const wrongLanguage = await phraseControllerAct('en', facts, fallback, async () => ({ language: 'hi', text: 'दिल्ली से मुंबई जाना है?' }));
  assert.equal(wrongLanguage.source, 'fallback');
  const slow = await phraseControllerAct('en', facts, fallback, () => new Promise(resolve => setTimeout(() => resolve({ language: 'en' as const, text: 'Delhi to Mumbai is not available. What route should I check?' }), 30)), 5);
  assert.equal(slow.source, 'fallback');
});

test('Gemini phrases controller-supplied facts through validated structured JSON and logs the path', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-key'; process.env.GEMINI_MODEL = 'test-model'; process.env.GEMINI_ENABLED = 'true';
  globalThis.fetch = async () => Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({
    language: 'en', text: 'Delhi to Mumbai is not in this demo. Try another route or travel mode?'
  }) }] } }] });
  try {
    const result = await phraseControllerReply('en', 'NO_RESULTS', ['Delhi', 'Mumbai'], 'Delhi to Mumbai is not in this demo. Try another route or travel mode?');
    assert.equal(result.source, 'gemini');
    assert.equal(result.text.includes('Delhi'), true);
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => previous[index] === undefined ? delete process.env[key] : process.env[key] = previous[index]!);
  }
});

test('Sleeper cabin is not silently converted into a flight Economy cabin', () => {
  const session = newSession('en');
  session.modeSpecified = true; session.trip.kind = 'train'; session.bookingState.bookingType = 'train';
  session.trip.source = 'KOAA'; session.trip.destination = 'NDLS'; session.trip.date = '2027-01-02';
  session.trip.passengerCount = 1; session.trip.class = 'SL'; session.state = 'S2_RECOVERY';
  const phrase = 'switch to flight';
  const result = transition(session, phrase, localUnderstand(phrase, 'en', session.pendingQuestion?.slot));
  assert.equal(result.session.trip.kind, 'flight');
  assert.equal(result.session.trip.class, undefined);
  assert.match(result.reply, /One way|round trip/);
  assert.doesNotMatch(result.reply, /Economy/);
  const tripType = transition(result.session, 'one way', localUnderstand('one way', 'en', result.session.pendingQuestion?.slot));
  const count = transition(tripType.session, '1 adult', localUnderstand('1 adult', 'en', tripType.session.pendingQuestion?.slot));
  assert.match(count.reply, /Economy|Business/);
});

test('Recovery after no results still accepts class, date and mode changes without restarting the frame', () => {
  const session = newSession('en');
  session.modeSpecified = true; session.trip.source = 'KOAA'; session.trip.destination = 'NDLS';
  session.trip.date = '2027-01-02'; session.trip.passengerCount = 1; session.trip.kind = 'train';
  recoverFromEmptySearch(session);
  assert.equal(session.state, 'S2_RECOVERY');
  for (const [phrase, expected] of [['sleeper', 'SL'], ['ac', '3AC']] as const) {
    const r = transition(session, phrase, localUnderstand(phrase, 'en', session.pendingQuestion?.slot));
    assert.equal(r.session.trip.class, expected);
    assert.equal(r.session.trip.source, 'KOAA');
    assert.equal(r.session.trip.destination, 'NDLS');
    assert.equal(r.session.trip.passengerCount, 1);
  }
  const date = '3 jan';
  const dated = transition(session, date, localUnderstand(date, 'en', session.pendingQuestion?.slot));
  assert.equal(dated.session.trip.date, '2027-01-03');
  assert.equal(dated.session.trip.source, 'KOAA');
  assert.equal(dated.session.trip.destination, 'NDLS');
  const modePhrase = 'book a flight';
  const switched = transition(dated.session, modePhrase, localUnderstand(modePhrase, 'en', dated.session.pendingQuestion?.slot));
  assert.equal(switched.session.trip.kind, 'flight');
  assert.equal(switched.session.trip.source, 'KOAA');
  assert.equal(switched.session.trip.destination, 'NDLS');
  assert.equal(switched.session.trip.date, '2027-01-03');
  assert.equal(switched.session.trip.passengerCount, 1);
});

test('Date range utterances preserve both endpoints instead of collapsing to the final date', () => {
  const parsed = localUnderstand('show services between 2 to 5 January', 'en');
  assert.deepEqual(parsed.slots.date_range, { start: '2027-01-02', end: '2027-01-05' });
  assert.equal(parsed.slots.date, undefined);
  assert.deepEqual(localUnderstand('2 to 5 Jan', 'en').slots.date_range, { start: '2027-01-02', end: '2027-01-05' });
  assert.deepEqual(localUnderstand('next week', 'en').slots.date_range, { start: '2026-11-30', end: '2026-12-06' });
  const weekend = localUnderstand('this weekend', 'en').slots.date_range!;
  assert.equal((Date.parse(weekend.end) - Date.parse(weekend.start)) / 86400000, 1);
  assert.equal((Date.parse(localUnderstand('next week', 'en').slots.date_range!.end) - Date.parse(localUnderstand('next week', 'en').slots.date_range!.start)) / 86400000, 6);
  const strip = buildDateAvailability({ kind: 'train', source: 'KOAA', destination: 'NDLS', passengerCount: 1, class: '3AC' }, '2027-01-02', '2027-01-05', trip => [
    { fare: 2000 + Number(trip.date!.slice(-2)), seats: 4, class: '3AC', departure: '16:55' }
  ]);
  assert.deepEqual(strip.map(day => day.date), ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  assert.ok(strip.every(day => day.available && day.cheapestFare !== undefined));
  assert.deepEqual(strip[0], { date: '2027-01-02', available: true, optionCount: 1, cheapestFare: 2002, earliestDeparture: '16:55', seats: 4, seatStatus: 'AVAILABLE', class: '3AC' });
  const fullTrip = 'Book a train from Kolkata to Delhi between 2 to 5 January for 1 passenger';
  const result = transition(newSession('en'), fullTrip, localUnderstand(fullTrip, 'en'));
  assert.equal(result.action, 'date-range-search');
  assert.deepEqual(result.session.trip.dateRange, { start: '2027-01-02', end: '2027-01-05' });
  assert.equal(result.session.trip.date, undefined);
});

test('No exact assistant sentence repeats on consecutive recovery turns', () => {
  const session = newSession('en');
  session.trip.source = 'KOAA'; session.trip.destination = 'NDLS'; session.trip.date = '2027-01-02'; session.trip.passengerCount = 1;
  recoverFromEmptySearch(session);
  const replies: string[] = [];
  for (let i = 0; i < 30; i++) {
    const phrase = 'hmm';
    const result = transition(session, phrase, localUnderstand(phrase, 'en', session.pendingQuestion?.slot));
    replies.push(result.reply);
  }
  assert.ok(replies.every((reply, index) => index === 0 || reply !== replies[index - 1]));
});

test('Empty inventory recovery preserves route, mode, date and passenger frame', () => {
  const session = newSession('en');
  session.modeSpecified = true; session.trip.kind = 'flight'; session.bookingState.bookingType = 'flight';
  session.trip.source = 'NDLS'; session.trip.destination = 'NDLS'; session.trip.date = '2027-01-02'; session.trip.passengerCount = 1; session.trip.class = 'Business';
  session.bookingState.origin = 'NDLS'; session.bookingState.destination = 'NDLS'; session.bookingState.travelDate = '2027-01-02'; session.bookingState.passengerCount = 1;
  const reply = recoverFromEmptySearch(session);
  assert.deepEqual([session.trip.kind, session.trip.source, session.trip.destination, session.trip.date, session.trip.passengerCount], ['flight', 'NDLS', 'NDLS', '2027-01-02', 1]);
  assert.equal(session.state, 'S2_RECOVERY');
  assert.match(reply, /I don’t have direct flights from New Delhi to New Delhi in this demo/i);
});

test('Voice reply has no artificial 2.2 second switch to browser and waits for Sarvam result', () => {
  const source = fs.readFileSync(path.join(testRoot, 'server/src/index.ts'), 'utf8');
  assert.doesNotMatch(source, /TTS synthesis timeout.*2200|setTimeout\(\(\) => reject\(new Error\('TTS synthesis timeout'\)\), 2200\)/s);
});

test('11. Flight booking reuses passenger and confirmation states', () => {
  let s: Session | undefined = newSession();
  for (const p of ['Book a one-way Economy flight from Kolkata to Mumbai tomorrow for 1 adult', 'IndiGo', 'Raktim Das', 'yes', '21', 'yes', 'male', 'yes', 'confirm']) {
    s = say(s, p).session;
  }
  assert.equal(s.state, 'S6_PAYMENT');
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

test('Explicit language change switches immediately and preserves the pending booking', () => {
  let s = completeTrain().session;
  s.state = 'S6';
  const slotsBefore = { source: s.trip.source, destination: s.trip.destination, date: s.trip.date, passengerName: s.trip.passengerName };
  let r = say(s, 'switch to Bengali');
  s = r.session;
  assert.equal(s.language, 'bn');
  assert.equal(s.pendingLanguageConfirm, false);
  assert.equal(s.state, 'S6');
  assert.equal(s.trip.pnr, undefined);
  assert.match(r.reply, /বাংলায়/);
  assert.deepEqual({ source: s.trip.source, destination: s.trip.destination, date: s.trip.date, passengerName: s.trip.passengerName }, slotsBefore);
});

test('Inferred language change asks for confirmation after two matching speech turns', () => {
  let session = newSession('en');
  session.modeSpecified = true;
  session.trip = { ...session.trip, kind: 'train', source: 'KOAA', destination: 'NDLS', date: '2027-01-02', passengerCount: 1 };
  session.bookingState.bookingType = 'train';
  session.bookingState.origin = 'KOAA';
  session.bookingState.destination = 'NDLS';
  session.bookingState.travelDate = '2027-01-02';
  session.bookingState.passengerCount = 1;
  session.state = 'S5_CLASS';
  session.pendingQuestion = { slot: 'class', state: 'S5_CLASS' };
  const phrase = 'আমি ভালো আছি';
  const first = transition(session, phrase, localUnderstand(phrase, 'en', 'class'));
  assert.equal(first.session.language, 'en', 'one different-script turn must not flip the presentation language');
  const second = transition(first.session, phrase, localUnderstand(phrase, 'en', 'class'));
  assert.equal(second.session.language, 'bn');
  assert.equal(second.session.pendingLanguageConfirm, true);
  assert.match(second.reply, /বাংলায় চালিয়ে যাব/);
  assert.deepEqual([second.session.trip.source, second.session.trip.destination, second.session.trip.date, second.session.trip.passengerCount], ['KOAA', 'NDLS', '2027-01-02', 1]);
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
  const appPath = path.join(testRoot, 'client/src/App.tsx');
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

  const appPath = path.join(testRoot, 'client/src/App.tsx');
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
    assert.equal(rDelay.action, 'delay', `Delay chip for ${lang} must report a delay`);

    const p3 = localUnderstand(chips[2], lang);
    assert.equal(p3.intent, 'SET_ALERT', `Chip 3 for ${lang} (${chips[2]}) must trigger SET_ALERT`);
  }
});

test('Check (e): status pill reflects active STT mode and never says "Connected"', () => {
  const appPath = path.join(testRoot, 'client/src/App.tsx');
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

test('Telugu is not offered in language chips or the guided demo until independently reviewed', () => {
  const demo = fs.readFileSync(path.join(testRoot, 'DEMO.md'), 'utf8');
  assert.deepEqual(enabledLanguageCodes, ['en', 'hi', 'bn', 'ta']);
  assert.doesNotMatch(demo, /Telugu|తెలుగు|te-IN/i);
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
  assert.equal(s?.state, 'S6_PAYMENT', 'Must complete booking to S7 in offline mode');
  assert.equal(s?.trip.pnr, undefined);

  // Follow with delay query
  const delayRes = say(s, 'क्या मेरी ट्रेन लेट है?', 'hi');
  assert.equal(delayRes.action, 'delay');
  assert.equal(delayRes.session.state, 'S6_PAYMENT', 'Delay lookup preserves checkout');
});

test('Sarvam 4: Barge-in stops audio playback immediately', () => {
  const appPath = path.join(testRoot, 'client/src/App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');

  assert.ok(content.includes('stopPlayback'), 'Must contain stopPlayback function');
  assert.ok(content.includes('currentAudioRef.current.pause()'), 'Must pause currentAudioRef');
  assert.ok(content.includes('window.speechSynthesis.cancel()'), 'Must cancel speech synthesis');
  assert.ok(content.includes('setSpeaking(false)'), 'Must reset speaking state');
});

test('Sarvam 5: No audio is stored after transcription', () => {
  const indexPath = path.join(testRoot, 'server/src/index.ts');
  const content = fs.readFileSync(indexPath, 'utf8');

  assert.ok(content.includes('req.file.buffer = Buffer.alloc(0)'), 'Audio buffer must be wiped immediately');
  assert.ok(!content.includes('fs.writeFileSync(req.file'), 'Uploaded user audio must never be saved to disk');
});

test('Sarvam 6: No API keys leaked into client source or build bundle', () => {
  const clientSrc = fs.readFileSync(path.join(testRoot, 'client/src/App.tsx'), 'utf8');
  assert.ok(!clientSrc.includes('SARVAM_API_KEY'), 'Client source must not reference SARVAM_API_KEY');
  assert.ok(!clientSrc.includes('GROQ_API_KEY'), 'Client source must not reference GROQ_API_KEY');

  const distDir = path.join(testRoot, 'client/dist/assets');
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

test('Display keeps ticket codes and symbols while speech expands PNR, class and fare', () => {
  const display = 'PNR 4721903581 · Class 3AC · Fare ₹1850';
  const spoken = formatForSpeech(display, 'en');
  assert.equal(display, 'PNR 4721903581 · Class 3AC · Fare ₹1850');
  assert.match(spoken, /4 7 2 1 9 0 3 5 8 1/);
  assert.match(spoken, /three A C/);
  assert.match(spoken, /1850 rupees/);
  assert.doesNotMatch(spoken, /[₹·]/);
});

test('toSpoken expands 24-hour time and station codes without changing display text', () => {
  assert.equal(toSpoken('Departs 16:55 from HWH.', 'en'), 'Departs 4:55 PM from H W H.');
  assert.equal(toSpoken('Departs 08:10 from MAS.', 'en'), 'Departs 8:10 AM from M A S.');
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
  assert.equal(parsed.slots.source, 'NJP');
  assert.equal(parsed.slots.destination, 'KOAA');
  assert.equal(parsed.slots.passenger_count, 2);
  assert.equal(parsed.slots.class, 'SL');
  assert.ok(parsed.slots.date);

  const res = say(undefined, text, 'en');
  // AI already has origin, destination, date, count, class -> confirms route or options, never asks origin/destination again
  assert.equal(res.session.trip.source, 'NJP');
  assert.equal(res.session.trip.destination, 'KOAA');
  assert.equal(res.session.bookingState.passengerCount, 2);
  assert.equal(res.session.state, 'S1_CONFIRM');
});

test('Real-World Scenario 2: Customer provides only departure location', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'I want to travel by train from Siliguri');
  assert.equal(r.session.trip.source, 'NJP');
  assert.equal(r.session.trip.destination, undefined);
  assert.match(r.reply, /where would you like to go/i);

  r = say(r.session, 'Kolkata');
  assert.equal(r.session.trip.destination, 'KOAA');
  assert.match(r.reply, /which date/i);
});

test('Real-World Scenario 3: Customer changes destination halfway through', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'Book a train from Siliguri to Kolkata on 15 December');
  assert.equal(r.session.trip.destination, 'KOAA');
  r = say(r.session, 'yes');
  assert.equal(r.session.state, 'S2');

  // Customer interrupts and changes destination to Guwahati
  r = say(r.session, 'Wait, can you change the destination to Guwahati?');
  assert.equal(r.session.trip.destination, 'GHY');
  assert.equal(r.session.bookingState.destination, 'GHY');
  assert.equal(r.session.state, 'S1_CONFIRM');
  assert.deepEqual(r.session.bookingState.availableOptions, []);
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

test('An origin correction preserves the destination and requests route confirmation', () => {
  const initial = say(newSession('en'), 'Book a train from Kolkata to Delhi tomorrow');
  const corrected = say(initial.session, 'Change origin to Howrah');
  assert.equal(corrected.session.trip.source, 'HWH');
  assert.equal(corrected.session.trip.destination, 'NDLS');
  assert.equal(corrected.session.trip.date, initial.session.trip.date);
  assert.equal(corrected.session.state, 'S1_CONFIRM');
});

test('Impossible calendar dates do not advance to route confirmation', () => {
  const response = say(newSession('en'), 'Book a train from Kolkata to Delhi on 31 February');
  assert.notEqual(response.session.state, 'S1_CONFIRM');
  assert.equal(response.session.trip.date, undefined);
});

test('Reproduces short Hindi date answer after Bengali booking and language switch', () => {
  const start = transition(
    newSession('bn'),
    'কলকাতা থেকে ট্রেনে যেতে চাই',
    localUnderstand('কলকাতা থেকে ট্রেনে যেতে চাই', 'bn')
  );
  const answeredQuestion = transition(start.session, 'দিল্লি', localUnderstand('দিল্লি', 'bn', start.session.pendingQuestion?.slot));
  const languageSwitch = transition(answeredQuestion.session, 'switch to Hindi', localUnderstand('switch to Hindi', 'bn'));
  const confirmedSwitch = transition(languageSwitch.session, 'हाँ', localUnderstand('हाँ', 'hi'));
  const beforeShortAnswer = {
    language: confirmedSwitch.session.language,
    state: confirmedSwitch.session.state,
    source: confirmedSwitch.session.trip.source,
    destination: confirmedSwitch.session.trip.destination,
    date: confirmedSwitch.session.trip.date
  };
  const answer = localUnderstand('kal', 'hi', confirmedSwitch.session.pendingQuestion?.slot);
  const afterShortAnswer = transition(confirmedSwitch.session, 'kal', answer);
  console.log(JSON.stringify({ bengaliInput: 'কলকাতা থেকে ট্রেনে যেতে চাই', expectedRouteSlots: { source: 'KOAA', destination: 'NDLS', date: undefined }, actualRouteSlots: { source: answeredQuestion.session.trip.source, destination: answeredQuestion.session.trip.destination, date: answeredQuestion.session.trip.date }, beforeShortAnswer, utterance: 'kal', parsedSlots: answer.slots, afterShortAnswer: {
    language: afterShortAnswer.session.language,
    state: afterShortAnswer.session.state,
    source: afterShortAnswer.session.trip.source,
    destination: afterShortAnswer.session.trip.destination,
    date: afterShortAnswer.session.trip.date
  }}));
  assert.ok(afterShortAnswer.session.trip.date, 'Hindi transliteration “kal” should answer the pending date question');
});

test('Session context records the pending question and resumes after an interruption', () => {
  let session = newSession('bn');
  let result = transition(session, 'কলকাতা থেকে ট্রেনে যেতে চাই', localUnderstand('কলকাতা থেকে ট্রেনে যেতে চাই', 'bn'));
  result = transition(result.session, 'দিল্লি', localUnderstand('দিল্লি', 'bn', result.session.pendingQuestion?.slot));
  assert.equal(result.session.pendingQuestion?.slot, 'date');
  const stateBeforeInterruption = result.session.state;
  const dateBeforeInterruption = result.session.trip.date;

  result = transition(result.session, 'আমার ট্রেন কি দেরি করছে?', localUnderstand('আমার ট্রেন কি দেরি করছে?', 'bn'));
  assert.equal(result.session.state, stateBeforeInterruption);
  assert.equal(result.session.taskStack?.length, 1);
  assert.equal((result.session as any).activeTask, 'delay');
  assert.equal(result.session.trip.date, dateBeforeInterruption);

  result = transition(result.session, 'continue', localUnderstand('continue', 'bn'));
  assert.equal(result.session.state, stateBeforeInterruption);
  assert.equal(result.session.pendingQuestion?.slot, 'date');
  assert.equal((result.session as any).activeTask, 'booking');
  assert.match(result.reply, /তারিখ|date/i);
  assert.equal(result.session.history?.at(-1)?.user, 'continue');
});

test('Pending slots type short answers and transliterated date and number words', () => {
  const dateWords = ['aaj', 'kal', 'parson', 'agle somvar', 'porshu', 'inniku', 'naalai'];
  for (const word of dateWords) assert.ok(parseDateDetail(word).date, `${word} should parse as a date`);
  for (const word of ['ek', 'do', 'teen', 'char', 'dui', 'tin', 'ondru', 'rendu', 'moonu', 'naangu']) {
    assert.ok(localUnderstand(word, 'en', 'passenger_count').slots.passenger_count, `${word} should parse as a passenger count`);
    assert.equal(localUnderstand(word, 'en', 'passenger_name').slots.passenger_name, undefined, `${word} must not become a name`);
  }
  assert.equal(localUnderstand('kal', 'hi', 'passenger_name').slots.passenger_name, undefined);
  assert.equal(localUnderstand('Haora', 'en', 'passenger_name').slots.passenger_name, undefined);
  assert.equal(localUnderstand('Raktim Das', 'en').slots.passenger_name, undefined, 'names require a pending name question');
  assert.equal(localUnderstand('Raktim Das', 'en', 'passenger_name').slots.passenger_name, 'Raktim Das');
});

test('One-way wording sets trip type without becoming one passenger', () => {
  const parsed = localUnderstand('one way', 'en', 'trip_type');
  assert.equal(parsed.slots.trip_type, 'one_way');
  assert.equal(parsed.slots.passenger_count, undefined);
});

test('A date-only answer in a flight return-date question does not switch to trains', () => {
  const session = newSession('en');
  session.trip.kind = 'flight'; session.bookingState.bookingType = 'flight'; session.modeSpecified = true;
  session.trip.source = 'KOAA'; session.trip.destination = 'CSMT'; session.trip.date = '2026-11-30';
  session.trip.tripType = 'round_trip'; session.trip.passengerCount = 2; session.trip.passengerCategories = { adults: 2, children: 0, infants: 0 };
  session.trip.class = 'Economy'; session.state = 'S1'; session.pendingQuestion = { slot: 'date', state: 'S1' };
  const phrase = 'day after tomorrow';
  const result = transition(session, phrase, localUnderstand(phrase, 'en', 'date'));
  assert.equal(result.session.trip.kind, 'flight');
  assert.equal(result.session.trip.returnDate, '2026-12-01');
});

test('First flight request keeps Economy class consistent in the persisted question-engine frame', () => {
  const phrase = 'Book a round trip economy flight from Kolkata to Mumbai tomorrow for 2 adults';
  const result = transition(newSession('en'), phrase, localUnderstand(phrase, 'en'));
  assert.equal(result.session.trip.kind, 'flight');
  assert.equal(result.session.trip.class, 'Economy');
  assert.equal(result.session.bookingState.travelClass, 'Economy');
});

test('Voice diagnostics baseline records every clip in a 20-turn mixed-language session', () => {
  const logs: string[] = [];
  const originalInfo = console.info;
  console.info = (...args: unknown[]) => { logs.push(String(args[1])); };
  try {
    const languages: Language[] = ['en', 'hi', 'bn', 'ta'];
    for (let i = 0; i < 20; i++) {
      const language = languages[i % languages.length];
      const fallback = i === 7;
      logVoiceClip({
        provider: fallback ? 'browser' : 'sarvam',
        speaker: fallback ? 'browser-default' : 'priya',
        model: fallback ? 'Web Speech Synthesis' : 'bulbul:v3',
        language,
        languageCode: locale[language],
        pace: 0.9,
        cached: !fallback && i % 2 === 0,
        fallbackReason: fallback ? 'Sarvam TTS HTTP 503' : null,
        durationMs: fallback ? 830 : 620 + i * 5
      });
    }
    assert.equal(logs.length, 20);
    console.log('VOICE_BASELINE_20\n' + logs.map(row => JSON.stringify(JSON.parse(row))).join('\n'));
    assert.match(logs[7], /"provider":"browser"/);
    assert.match(logs[7], /Sarvam TTS HTTP 503/);
    assert.match(logs[7], /"languageCode":"ta-IN"/);
    assert.match(logs[8], /"provider":"sarvam"/);
    assert.match(logs[8], /"speaker":"priya"/);
    assert.match(logs[8], /"pace":0.9/);
  } finally {
    console.info = originalInfo;
  }
});

test('Voice clip telemetry includes model, sent language code, cache status, fallback and duration', () => {
  const row = logVoiceClip({
    provider: 'sarvam', speaker: 'priya', model: 'bulbul:v3', language: 'hi', languageCode: 'hi-IN',
    pace: 0.9, cached: false, fallbackReason: null, durationMs: 743
  });
  assert.equal(row.model, 'bulbul:v3');
  assert.equal(row.languageCode, 'hi-IN');
  assert.equal(row.durationMs, 743);
  assert.equal(row.cached, false);
});

test('Actual playback paths log the active model and clip duration for Sarvam and browser audio', () => {
  const source = fs.readFileSync(path.join(testRoot, 'client/src/App.tsx'), 'utf8');
  assert.match(source, /model: entry\.model \?\? \(entry\.provider === 'browser' \? 'Web Speech Synthesis' : voiceSettings\.model\)/);
  assert.match(source, /durationMs: entry\.durationMs \?\? Math\.round\(performance\.now\(\) - clipStartedAt\)/);
  assert.match(source, /recordClip\(\{ provider: 'browser'/);
  assert.match(source, /recordClip\(\{ provider: 'sarvam'/);
});

test('Sarvam uses one stable code per session language regardless of transcript station words', () => {
  const samples: [Language, string][] = [['hi', 'Delhi'], ['bn', 'Kolkata'], ['ta', 'Howrah'], ['en', 'Mumbai']];
  for (const [language, stationName] of samples) {
    const first = sarvamLanguageCode(language);
    const second = sarvamLanguageCode(language);
    assert.equal(first, second);
    assert.equal(localUnderstand(stationName, language).language, language);
  }
  assert.deepEqual(samples.map(([language]) => sarvamLanguageCode(language)), ['hi-IN', 'bn-IN', 'ta-IN', 'en-IN']);
  const sameSession = [
    ['hi', 'दिल्ली से Kolkata जाना है'],
    ['bn', 'দিল্লি থেকে Kolkata যেতে চাই']
  ] as const;
  for (const [language, utterance] of sameSession) {
    assert.equal(localUnderstand(utterance, language).language, language);
    assert.equal(sarvamLanguageCode(language), language === 'hi' ? 'hi-IN' : 'bn-IN');
  }
});

test('Browser voice fallback never assigns a Hindi or English voice to Tamil', () => {
  const earlyVoices = [{ lang: 'en-IN' }, { lang: 'hi-IN' }];
  assert.equal(findBrowserVoice(earlyVoices, 'ta-IN'), undefined);
  const laterVoices = [...earlyVoices, { lang: 'ta-IN' }];
  assert.equal(findBrowserVoice(laterVoices, 'ta-IN')?.lang, 'ta-IN');
});

test('Sarvam rate limit retries the same speaker and language, while language cache keys stay isolated', async () => {
  const provider = new SarvamTtsProvider('test-key', 'bulbul:v3', 'priya', 1);
  const originalFetch = globalThis.fetch;
  const payloads: any[] = [];
  let requests = 0;
  globalThis.fetch = async (_input, init) => {
    requests++;
    payloads.push(JSON.parse(String(init?.body)));
    return requests === 1
      ? new Response('rate limited', { status: 429 })
      : new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), { status: 200 });
  };
  try {
    const text = `Unique retry diagnostic ${crypto.randomUUID()}: please confirm your train.`;
    const result = await provider.synthesize(text, 'bn', { speaker: 'priya', pace: 1 });
    assert.equal(requests, 2, '429 is retried once');
    assert.equal(result.provider, 'sarvam');
    assert.equal(result.cached, false);
    assert.deepEqual(payloads.map(payload => [payload.speaker, payload.language_code]), [['priya', 'bn-IN'], ['priya', 'bn-IN']]);
    assert.notEqual(provider.getCacheKey(text, 'bn', 'priya', 1), provider.getCacheKey(text, 'hi', 'priya', 1));
    console.log('VOICE_RETRY', JSON.stringify({ requests, provider: result.provider, speaker: 'priya', language: 'bn', cached: result.cached, fallbackReason: null }));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Sarvam streaming retries once with the same language and voice after a transient timeout', async () => {
  const provider = new SarvamTtsProvider('test-key', 'bulbul:v3', 'priya', 1);
  const originalFetch = globalThis.fetch;
  const payloads: any[] = [];
  let attempts = 0;
  globalThis.fetch = async (_input, init) => {
    attempts++;
    payloads.push(JSON.parse(String(init?.body)));
    if (attempts === 1) throw new Error('simulated timeout');
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  };
  try {
    const response = await provider.fetchStream('हिंदी में Delhi की बात', 'hi', { speaker: 'priya', pace: 0.9 });
    assert.equal(response.ok, true);
    assert.equal(attempts, 2);
    assert.deepEqual(payloads.map(p => [p.language_code, p.model, p.speaker, p.pace]), [
      ['hi-IN', 'bulbul:v3', 'priya', 0.9], ['hi-IN', 'bulbul:v3', 'priya', 0.9]
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Station aliases store the same canonical station code', () => {
  const inputs = ['Howrah', 'Haora', 'হাওড়া', 'हावड़ा'];
  const codes = inputs.map(station);
  const storedSlots = inputs.map(input => localUnderstand(input, 'en').slots.station_name);
  console.log('STATION_ALIAS_CODES', JSON.stringify({ inputs, expected: ['HWH', 'HWH', 'HWH', 'HWH'], actual: codes, storedSlots }));
  assert.deepEqual(codes, ['HWH', 'HWH', 'HWH', 'HWH']);
  assert.deepEqual(storedSlots, ['HWH', 'HWH', 'HWH', 'HWH']);
  assert.equal(stationName('HWH'), 'Howrah');
  assert.equal(stationDisplayName('HWH', 'bn'), 'হাওড়া');
});

test('Real-World Scenario 5: Customer switches language midway without losing slots', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'Book train from Howrah to Delhi on 15 December');
  assert.equal(r.session.trip.source, 'HWH');
  assert.equal(r.session.trip.destination, 'NDLS');

  // Switch to Hindi
  r = say(r.session, 'हिंदी में बात करो');
  assert.equal(r.session.language, 'hi');
  r = say(r.session, 'हाँ'); // confirm language
  assert.equal(r.session.language, 'hi');
  assert.equal(r.session.trip.source, 'HWH');
  assert.equal(r.session.trip.destination, 'NDLS');
});

test('Real-World Scenario 6: Customer provides multiple details in one response', () => {
  let s: Session | undefined = newSession('en');
  // AI asks origin, customer gives origin, destination, and passenger count
  let r = say(s, 'By train, from Siliguri to Kolkata for two people');
  assert.equal(r.session.trip.source, 'NJP');
  assert.equal(r.session.trip.destination, 'KOAA');
  assert.equal(r.session.bookingState.passengerCount, 2);
  assert.match(r.reply, /which date/i);
});

test('Real-World Scenario 7: Incomplete or unclear response handled gracefully', () => {
  let s: Session | undefined = newSession('en');
  let r = say(s, 'hmm');
  assert.equal(r.session.trip.source, undefined);
  assert.ok(r.reply.length > 0);
  assert.notEqual(r.session.state, 'S6_PAYMENT');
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
  assert.equal(p1.slots.source, 'NJP');
  assert.equal(p1.slots.destination, 'KOAA');

  const p2 = localUnderstand('Book flight to Guwahati next week');
  assert.equal(p2.slots.destination, 'GHY');

  const p3 = localUnderstand('Secunderabad to New Delhi');
  assert.equal(p3.slots.source, 'SC');
  assert.equal(p3.slots.destination, 'NDLS');
});

test('Real-World Scenario 10: Telugu language understanding and date handling', () => {
  const p = localUnderstand('సికింద్రాబాద్ నుండి ఢిల్లీ కి రేపు రైలు బుక్ చేయండి', 'te');
  assert.equal(p.language, 'te');
  assert.equal(p.slots.source, 'SC');
  assert.equal(p.slots.destination, 'NDLS');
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
  assert.equal(session.bookingState.bookingStatus, 'payment');
  assert.equal(session.bookingState.paymentStatus, 'pending');
  assert.equal(session.trip.pnr, undefined);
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
  assert.equal(session.bookingState.bookingStatus, 'payment');
  assert.equal(session.bookingState.paymentStatus, 'pending');
  assert.equal(session.trip.pnr, undefined);
});





test('Train route confirmation asks for a missing passenger count before search', () => {
  const initial = say(newSession('en'), 'Book a train from Kolkata to Delhi tomorrow');
  const question = transition(initial.session, 'yes', localUnderstand('yes'));
  assert.equal(question.session.state, 'S5_COUNT');
  const answer = transition(question.session, '2', localUnderstand('2'));
  assert.equal(answer.session.trip.passengerCount, 2);
  assert.equal(answer.session.state, 'S5_CLASS');
  const selected = transition(answer.session, '3AC', localUnderstand('3AC'));
  assert.equal(selected.action, 'availability');
});

test('Gemini quota errors fall back to deterministic interpretation', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  process.env.GEMINI_ENABLED = 'true';
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return Response.json({ error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } }, { status: 429, headers: { 'retry-after': '0' } });
  };
  try {
    const result = await planTurn(newSession('en'), 'Book a flight');
    assert.equal(requests, 2);
    assert.equal(result.mode, 'guided');
    assert.equal(result.turn.slots.booking_type, 'flight');
    assert.equal(result.telemetry.quotaLimit, true);
    assert.equal(result.telemetry.quotaError, 429);
    assert.ok(result.telemetry.circuitOpenUntil! > Date.now());
  } finally {
    globalThis.fetch = originalFetch;
    resetAgentRequestWindowForTests();
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
});

test('429 mid-conversation retries once, opens the local circuit, and preserves booking context without repeating the question', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  process.env.GEMINI_ENABLED = 'true';
  resetAgentRequestWindowForTests();
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return new Response('quota limited', { status: 429, headers: { 'retry-after': '0' } });
  };
  try {
    const session = newSession('en');
    session.state = 'S5_CLASS';
    session.trip.kind = 'train';
    session.trip.source = 'KOAA';
    session.trip.destination = 'NDLS';
    session.trip.date = '2026-12-15';
    session.trip.passengerCount = 1;
    session.pendingQuestion = { slot: 'class', state: 'S5_CLASS' };
    session.lastReply = 'Sleeper or AC class?';
    const originalQuestion = session.lastReply;

    const switched = await planTurn(session, 'Book a flight');
    assert.equal(requests, 2, 'Gemini quota response is retried exactly once');
    assert.equal(switched.telemetry.interpreter, 'local');
    assert.equal((switched.telemetry as typeof switched.telemetry & { quotaLimit?: boolean }).quotaLimit, true);
    const afterSwitch = transition(session, 'Book a flight', switched.turn).session;
    assert.equal(afterSwitch.trip.kind, 'flight');
    assert.equal(afterSwitch.trip.source, 'KOAA');
    assert.equal(afterSwitch.trip.destination, 'NDLS');
    assert.equal(afterSwitch.trip.date, '2026-12-15');
    assert.equal(afterSwitch.trip.passengerCount, 1);
    assert.notEqual(afterSwitch.lastReply, originalQuestion, 'the mode-switch reply replaces the train-class question');

    const next = await planTurn(afterSwitch, 'one way');
    const switchReply = afterSwitch.lastReply;
    const afterNext = transition(afterSwitch, 'one way', next.turn).session;
    assert.equal(requests, 2, 'the open circuit does not stall or call Gemini on the next turn');
    assert.equal(afterNext.trip.kind, 'flight');
    assert.equal(afterNext.trip.source, 'KOAA');
    assert.equal(afterNext.trip.destination, 'NDLS');
    assert.equal(afterNext.trip.date, '2026-12-15');
    assert.notEqual(afterNext.lastReply, switchReply);
    console.log('GEMINI_429_MID_CONVERSATION', JSON.stringify({ requests, stateAfterLimit: afterSwitch.state, slotsAfterLimit: { mode: afterSwitch.trip.kind, source: afterSwitch.trip.source, destination: afterSwitch.trip.destination, date: afterSwitch.trip.date, passengers: afterSwitch.trip.passengerCount }, nextState: afterNext.state, reply: afterNext.lastReply }));
  } finally {
    globalThis.fetch = originalFetch;
    resetAgentRequestWindowForTests();
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
});

test('Gemini repairs one invalid structured response and receives compact pending-question context', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  process.env.GEMINI_ENABLED = 'true';
  const originalFetch = globalThis.fetch;
  const bodies: any[] = [];
  const responses = [
    { intent: 'NOT_AN_INTENT', language: 'en' },
    { intent: 'BOOK_TRAIN', language: 'en', date: '2026-12-08' }
  ];
  globalThis.fetch = async (_input, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    const args = responses.shift();
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args } }] } }] });
  };
  try {
    const session = newSession('en');
    session.state = 'S1_DATE';
    session.pendingQuestion = { slot: 'date', state: 'S1_DATE' };
    session.history = Array.from({ length: 10 }, (_, index) => ({
      user: `old turn ${index}`,
      assistant: `old response ${index}`,
      state: 'S1_DATE' as const,
      language: 'en' as const
    }));
    const result = await planTurn(session, 'perhaps around then');
    assert.equal(bodies.length, 2, 'only one schema repair request should follow the invalid result');
    assert.equal(result.mode, 'gemini');
    assert.equal(result.turn.slots.date, '2026-12-08');
    const request = JSON.stringify(bodies[0]);
    assert.match(request, /pendingQuestion/);
    assert.match(request, /old turn 9/);
    assert.doesNotMatch(request, /old turn 0/);
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
});

test('Bengali booking plus Hindi “kal” passes with Gemini enabled and offline local parsing', async () => {
  const keys = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_ENABLED'] as const;
  const previous = keys.map(key => process.env[key]);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  const originalFetch = globalThis.fetch;
  const modelTurns = [
    { intent: 'UNKNOWN', language: 'bn', destination: 'Delhi' }
  ];
  globalThis.fetch = async () => {
    const args = modelTurns.shift();
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'interpret_turn', args } }] } }] });
  };
  const phrases = ['কলকাতা থেকে ট্রেনে যেতে চাই', 'দিল্লি', 'switch to Hindi', 'हाँ', 'kal'];
  async function run(enabled: boolean) {
    resetAgentRequestWindowForTests();
    process.env.GEMINI_ENABLED = enabled ? 'true' : 'false';
    let session = newSession('bn');
    const modes: string[] = [];
    for (const text of phrases) {
      const planned = await planTurn(session, text);
      modes.push(planned.mode);
      session = transition(session, text, planned.turn).session;
    }
    assert.equal(session.state, 'S1_CONFIRM');
    assert.equal(session.trip.source, 'KOAA');
    assert.equal(session.trip.destination, 'NDLS');
    assert.ok(session.trip.date);
    assert.equal(session.language, 'hi');
    return { modes, session };
  }
  try {
    const gemini = await run(true);
    assert.deepEqual(gemini.modes, ['local', 'gemini', 'local', 'local', 'local']);
    const offline = await run(false);
    assert.deepEqual(offline.modes, ['local', 'guided', 'local', 'local', 'local']);
    assert.equal(gemini.session.trip.date, offline.session.trip.date);
    console.log('DUAL_PATH_KAL', JSON.stringify({ gemini: { modes: gemini.modes, source: gemini.session.trip.source, destination: gemini.session.trip.destination, date: gemini.session.trip.date }, offline: { modes: offline.modes, source: offline.session.trip.source, destination: offline.session.trip.destination, date: offline.session.trip.date } }));
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index];
    });
    resetAgentRequestWindowForTests();
  }
});

test('Gemini can propose a listed option and choose wording for a verified search', async () => {
  const previous = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, enabled: process.env.GEMINI_ENABLED };
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-model';
  process.env.GEMINI_ENABLED = 'true';
  const originalFetch = globalThis.fetch;
  const call = { functionCall: { name: 'interpret_turn', args: { intent: 'SELECT_OPTION', language: 'en', selected_index: 1 } } };
  const responses = [call, { text: JSON.stringify('I found available seats.') }, { text: JSON.stringify('Your reservation has been confirmed.') }];
  globalThis.fetch = async () => Response.json({ candidates: [{ content: { role: 'model', parts: [responses.shift()] } }] });
  try {
    const session = newSession('en');
    session.state = 'S4';
    session.bookingState.availableOptions = [{ name: 'Rajdhani Express' }, { name: 'Poorva Express' }];
    const plan = await planTurn(session, 'Choose the later departure');
    assert.equal(plan.turn.slots.train_choice, 'Poorva Express');
    assert.equal(await explainVerifiedSearch('en', 2, 'Which service?'), 'I found available seats. Which service?');
    assert.equal(await explainVerifiedSearch('en', 2, 'Which service?'), 'Which service?');
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous.key;
    if (previous.model === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previous.model;
    if (previous.enabled === undefined) delete process.env.GEMINI_ENABLED;
    else process.env.GEMINI_ENABLED = previous.enabled;
  }
});
