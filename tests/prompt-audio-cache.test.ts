import assert from 'node:assert/strict';
import test from 'node:test';
import { findPromptAudio, type PromptAudioManifest } from '../client/src/voice/promptAudioCache.js';

test('Offline prompt audio lookup requires exact text, language and voice profile', () => {
  const manifest:PromptAudioManifest={
    'en:greeting:0':{lang:'en',hash:'abc',model:'bulbul:v3',speaker:'priya',pace:1,text:'Hello there.'},
    'hi:greeting:0':{lang:'hi',hash:'def',model:'bulbul:v3',speaker:'priya',pace:1,text:'नमस्ते।'}
  };
  assert.equal(findPromptAudio(manifest,'Hello there.','en',{model:'bulbul:v3',speaker:'priya',pace:1})?.hash,'abc');
  assert.equal(findPromptAudio(manifest,'Hello there.','bn',{model:'bulbul:v3',speaker:'priya',pace:1}),undefined);
  assert.equal(findPromptAudio(manifest,'Hello there.','en',{model:'bulbul:v3',speaker:'priya',pace:0.9}),undefined);
});
