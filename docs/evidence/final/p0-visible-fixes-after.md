# P0 dialog and spoken-date regression proof

## Before

[`p0-visible-fixes-before.txt`](p0-visible-fixes-before.txt) records the four failing P0 tests. They showed the generic origin question replacing captured date/passenger/class facts, no acknowledgement on a mode switch, no late-origin date-range reply, and English month names in Hindi/Bengali/Tamil speech.

## After

`node --import tsx --test --test-name-pattern='P0|Explicit language change|Inferred language change|Report 2 recognized slot answers' tests/dialogs.test.ts` — **7 passed, 0 failed**. This includes the captured destination acknowledgment before the mode question. Exact output: [`p0-targeted-test.txt`](p0-targeted-test.txt).

`npm test` — **156 passed, 0 failed**. Full output: [`p0-unit-test.txt`](p0-unit-test.txt).

`node tests/production-proof.mjs` — **PASS** against production `http://localhost:4173` in a fresh Playwright profile, build `v1.0.0 · 7e12dfda22 · 2026-11-29T11:29:57.575Z`. It asserts “take me to Delhi” is acknowledged in the displayed production reply, replays all five requested conversations and the late-origin case, and confirms the four day cards. Full output: [`p0-production-proof.log`](p0-production-proof.log). Exact transcripts: [`production-transcripts.md`](production-transcripts.md).

`node tests/payment-matrix.mjs` — **PASS**, 15 simulated payment cases plus the English, Hindi, Bengali and Tamil three-minute golden paths. Latest output: [`p0-payment-matrix.log`](p0-payment-matrix.log).

## Spoken output for “30 November 2026 · 16:55 · ₹1850”

```text
hi: 30 नवंबर 2026 4:55 शाम 1850 रुपये
bn: ৩০ নভেম্বর, ২০২৬ 4:55 বিকেল 1850 টাকা
ta: 30 நவம்பர், 2026 4:55 மாலை 1850 ரூபாய்
```

The display keeps the date digits. Spoken output localizes the month and year, converts 24-hour time to a localized 12-hour phrase, and speaks the currency unit.
