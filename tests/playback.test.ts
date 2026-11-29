import test from 'node:test';
import assert from 'node:assert/strict';
import { PlaybackQueue, type PlaybackClip } from '../client/src/voice/playbackQueue.js';

function deferredClip(name: string, started: string[], stopped: string[]): { clip: PlaybackClip; finish: () => void } {
  let finish!: () => void;
  return {
    clip: {
      play: () => new Promise<void>(resolve => { started.push(name); finish = resolve; }),
      stop: () => { stopped.push(name); finish(); }
    },
    finish: () => finish()
  };
}

test('Playback serializes a new reply, stops a cached clip on barge-in, and switches language without overlap', async () => {
  const queue = new PlaybackQueue();
  const started: string[] = [];
  const stopped: string[] = [];
  const first = deferredClip('reply-en-live', started, stopped);
  const second = deferredClip('reply-bn-cached', started, stopped);
  const languageSwitch = deferredClip('reply-hi-live', started, stopped);

  const firstPromise = queue.enqueue(first.clip);
  const secondPromise = queue.enqueue(second.clip);
  await Promise.resolve();
  assert.deepEqual(started, ['reply-en-live'], 'the second reply must wait for the active clip');
  first.finish();
  await firstPromise;
  await Promise.resolve();
  assert.deepEqual(started, ['reply-en-live', 'reply-bn-cached']);

  queue.bargeIn();
  assert.deepEqual(stopped, ['reply-bn-cached'], 'barge-in must stop the cached clip');
  const languagePromise = queue.enqueue(languageSwitch.clip);
  await Promise.resolve();
  assert.equal(started.at(-1), 'reply-hi-live');
  languageSwitch.finish();
  await Promise.all([secondPromise, languagePromise]);
  assert.equal(started.filter(name => name === 'reply-hi-live').length, 1);
});
