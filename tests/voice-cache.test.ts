import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isUsableCachedAudio, syncServerAudioToClient } from '../server/src/scripts/cacheAudioHelpers.js';

test('Prompt cache rejects offline stubs and copies usable audio into the PWA cache', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'voiceyatra-cache-'));
  try {
    const server = path.join(root, 'server.mp3'), client = path.join(root, 'client.mp3');
    const stub = Buffer.from('//ID3/VoiceYatra-Cached-Audio-Stub//');
    fs.writeFileSync(server, stub);
    assert.equal(isUsableCachedAudio(stub), false);
    assert.equal(syncServerAudioToClient(server, client), false);
    const realClip = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 7)]);
    fs.writeFileSync(server, realClip);
    assert.equal(isUsableCachedAudio(realClip), true);
    assert.equal(syncServerAudioToClient(server, client), true);
    assert.deepEqual(fs.readFileSync(client), realClip);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
