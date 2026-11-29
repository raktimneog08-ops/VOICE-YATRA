import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_ROUTES, findTestRouteById, suggestClosestPlace } from '../server/src/testRoutes.js';
import { stations } from '../server/src/mockData.js';
import { localUnderstand } from '../server/src/understanding.js';
import { newSession, transition } from '../server/src/stateMachine.js';
import { shouldAutoOpenMic } from '../client/src/voice/autoMic.js';

test('Task 1: TEST_ROUTES config has >= 8 varied routes and resolves aliases', () => {
  assert.ok(TEST_ROUTES.length >= 8, 'Expected at least 8 pre-dialog test routes');
  assert.equal(findTestRouteById('rajasthan-mumbai')?.toCode, 'CSMT');
  assert.equal(findTestRouteById('gagargaon-goa')?.fromCode, 'GGR');

  const bombayPune = localUnderstand('Book a train from Bombay to Pune', 'en');
  assert.equal(bombayPune.slots.source, 'CSMT');
  assert.equal(bombayPune.slots.destination, 'PUNE');

  const rajMumbai = localUnderstand('Book a train from Rajasthan to Mumbai', 'en');
  assert.equal(rajMumbai.slots.source, 'JP');
  assert.equal(rajMumbai.slots.destination, 'CSMT');

  const ggrGoa = localUnderstand('Book a train from Gagargaon to Goa', 'en');
  assert.equal(ggrGoa.slots.source, 'GGR');
  assert.equal(ggrGoa.slots.destination, 'GOA');

  const blrMas = localUnderstand('Book a train from Bangalore to Madras', 'en');
  assert.equal(blrMas.slots.source, 'SBC');
  assert.equal(blrMas.slots.destination, 'MAS');

  const kochiTvm = localUnderstand('Book a train from Kochi to Trivandrum', 'en');
  assert.equal(kochiTvm.slots.source, 'ERS');
  assert.equal(kochiTvm.slots.destination, 'TVC');
});

test('Task 1: Unknown place suggests closest match instead of failing silently', () => {
  assert.equal(suggestClosestPlace('Gagargon', stations), 'Gagargaon');
  const s = newSession('en');
  const s1 = transition(s, 'Book a train to Goa', localUnderstand('Book a train to Goa', 'en')).session;
  const unknownOrigin = transition(s1, 'Gagargon', localUnderstand('Gagargon', 'en', s1.pendingQuestion?.slot));
  assert.match(unknownOrigin.reply, /did you mean Gagargaon\?/i);
  assert.equal(unknownOrigin.recoveryChoices?.[0]?.utterance, 'Gagargaon');
});

test('Task 2: State machine sets expectsUserResponse=true for questions and false for info/terminal turns', () => {
  // (a) Question turn -> expectsUserResponse: true, micPolicy: 'auto'
  const s = newSession('en');
  const askDate = transition(s, 'Book a train from Mumbai to Pune', localUnderstand('Book a train from Mumbai to Pune', 'en'));
  assert.equal(askDate.session.state, 'S1_DATE');
  assert.equal(askDate.expectsUserResponse, true);
  assert.equal(askDate.micPolicy, 'auto');

  // (b) Info/delay turn -> expectsUserResponse: false, micPolicy: 'manual'
  const activeTrip = transition(newSession('en'), 'Book a train from Mumbai to Pune', localUnderstand('Book a train from Mumbai to Pune', 'en')).session;
  const delayTurn = transition(activeTrip, 'Is my train late?', localUnderstand('Is my train late?', 'en'));
  assert.equal(delayTurn.action, 'delay');
  assert.equal(delayTurn.expectsUserResponse, false);
  assert.equal(delayTurn.micPolicy, 'manual');

  // Confirmation / terminal S7 -> expectsUserResponse: false
  const confirmed = newSession('en');
  confirmed.state = 'S7';
  confirmed.trip.pnr = 'VY-TEST-1234';
  assert.equal(
    shouldAutoOpenMic({
      expectsUserResponse: false,
      micPolicy: 'manual',
      autoMicEnabled: true,
      offline: false,
      micUnavailable: false,
      permissionDenied: false,
      cancelled: false,
      recording: false,
      busy: false,
      state: 'S7'
    }),
    false
  );
});

test('Task 2: shouldAutoOpenMic handles question, info, navigation-away, and permission guardrails', () => {
  const base = {
    expectsUserResponse: true,
    micPolicy: 'auto' as const,
    autoMicEnabled: true,
    offline: false,
    micUnavailable: false,
    permissionDenied: false,
    cancelled: false,
    recording: false,
    busy: false,
    state: 'S1_DATE'
  };
  // (a) Question turn
  assert.equal(shouldAutoOpenMic(base), true);
  // (b) Info turn
  assert.equal(shouldAutoOpenMic({ ...base, expectsUserResponse: false, micPolicy: 'manual' }), false);
  // (c) Navigation away mid-turn
  assert.equal(shouldAutoOpenMic({ ...base, cancelled: true }), false);
  // (d) Permission denied or user disabled autoMic
  assert.equal(shouldAutoOpenMic({ ...base, permissionDenied: true }), false);
  assert.equal(shouldAutoOpenMic({ ...base, autoMicEnabled: false }), false);
});
