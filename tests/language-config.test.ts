import assert from 'node:assert/strict';
import test from 'node:test';
import { languageConfig, enabledLanguageCodes } from '../client/src/languages.config.js';
import { VALID_LANGUAGES } from '../server/src/utils/validate.js';

test('Only English, Hindi, Bengali and Tamil are enabled with complete speech and script settings', () => {
  assert.deepEqual(enabledLanguageCodes, ['en', 'hi', 'bn', 'ta']);
  for (const code of enabledLanguageCodes) {
    const entry = languageConfig[code];
    assert.ok(entry.displayName && entry.nativeName && entry.sttCode && entry.ttsCode && entry.speaker && entry.fontFamily);
    assert.equal(entry.enabled, true);
  }
  assert.equal(languageConfig.te.enabled, false);
  assert.deepEqual([...VALID_LANGUAGES].sort(), ['bn', 'en', 'hi', 'ta']);
  assert.equal(VALID_LANGUAGES.has('te'), false);
});
