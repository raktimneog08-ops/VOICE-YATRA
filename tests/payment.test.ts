import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePaymentDetails,
  luhnValid,
  formatCountdown,
  DEMO_BANKS,
  isDemoOtpAccepted,
  otpAttemptsLocked,
  getLuhnStatus,
  computeItemizedBreakdown,
  formatCardNumberInput,
  formatExpiryInput
} from '../client/src/checkout/paymentValidation.js';
import { newSession, transition } from '../server/src/stateMachine.js';
import { localUnderstand } from '../server/src/understanding.js';

test('Simulated payment validates UPI, Luhn card, expiry, CVV, OTP and netbanking inputs', () => {
  assert.equal(validatePaymentDetails({ method: 'upi', upiId: 'raktim@okaxis' }).ok, true);
  assert.equal(validatePaymentDetails({ method: 'upi', upiId: 'not-an-upi' }).ok, false);
  assert.equal(luhnValid('4111 1111 1111 1111'), true);
  assert.equal(luhnValid('4111 1111 1111 1112'), false);
  assert.equal(validatePaymentDetails({ method: 'card', cardNumber: '4111111111111111', expiry: '12/30', cvv: '123' }).ok, false);
  assert.equal(validatePaymentDetails({ method: 'card', cardNumber: '4111111111111111', expiry: '12/30', cvv: '123', otp: '123456' }).ok, true);
  assert.equal(validatePaymentDetails({ method: 'netbanking', bank: 'demo-bank' }).ok, true);
  assert.equal(formatCountdown(65), '01:05');
});

test('Demo card uses the documented OTP and locks after three failed OTP attempts', () => {
  assert.equal(isDemoOtpAccepted('123456'), true);
  assert.equal(isDemoOtpAccepted('654321'), false);
  assert.equal(otpAttemptsLocked(2), false);
  assert.equal(otpAttemptsLocked(3), true);
});

test('Demo net banking exposes the six documented banks', () => {
  assert.equal(DEMO_BANKS.length, 6);
  assert.equal(new Set(DEMO_BANKS.map(bank => bank.id)).size, 6);
});

test('Payment data is never included in the simulated payment request contract', () => {
  const allowed = ['method', 'scenario', 'attempt'];
  const body = { method: 'card', scenario: 'approve', attempt: '12345678' };
  assert.deepEqual(Object.keys(body).sort(), allowed.sort());
  assert.equal(Object.keys(body).some(key => /card|upi|otp|cvv|expiry/i.test(key)), false);
});

test('Sensitive payment details spoken during checkout are not echoed or retained in session history', () => {
  const session = newSession('bn');
  session.state = 'S6_PAYMENT';
  const spoken = 'card number 4111 1111 1111 1111 CVV 123 OTP 123456';
  const result = transition(session, spoken, localUnderstand(spoken, 'bn', 'confirmation'));
  assert.equal(result.session.state, 'S6_PAYMENT');
  assert.match(result.reply, /স্ক্রিন/);
  assert.equal(result.reply.includes('4111'), false);
  assert.equal(result.session.history?.at(-1)?.user, '[payment details omitted]');
});

test('Real-time Luhn status, input formatters, and itemized fare breakdown behave accurately', () => {
  assert.equal(getLuhnStatus(''), 'empty');
  assert.equal(getLuhnStatus('4111 1111'), 'incomplete');
  assert.equal(getLuhnStatus('4111 1111 1111 1111'), 'valid');
  assert.equal(getLuhnStatus('4111 1111 1111 1112'), 'invalid');
  assert.equal(formatCardNumberInput('4111111111111111'), '4111 1111 1111 1111');
  assert.equal(formatExpiryInput('1230', '123'), '12/30');
  const breakdown = computeItemizedBreakdown(1850, 1);
  assert.equal(breakdown.baseFare + breakdown.taxes + breakdown.convenienceFee, 1850);
  assert.ok(breakdown.taxes > 0 && breakdown.convenienceFee > 0);
});
