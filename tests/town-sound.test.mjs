import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownSound } from '../lib/town/sound.ts';

function audioParam() {
  const values = [];
  const record = (value) => values.push(value);
  return {
    values,
    setValueAtTime: record,
    linearRampToValueAtTime: record,
    exponentialRampToValueAtTime: record,
  };
}

function browser(t) {
  const timers = new Map();
  const contexts = [];
  const voices = [];
  let nextId = 0;
  const timeout = t.mock.method(globalThis, 'setTimeout', (callback) => {
    timers.set(++nextId, callback);
    return nextId;
  });
  const clear = t.mock.method(globalThis, 'clearTimeout', (id) =>
    timers.delete(id),
  );
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    visibilityState: 'visible',
  });
  class Node extends EventTarget {
    connect(destination) {
      this.destination = destination;
      return destination;
    }
    disconnect() {
      this.destination = null;
    }
  }
  class AudioContext extends EventTarget {
    state = 'running';
    currentTime = 0;
    destination = new Node();
    constructor() {
      super();
      contexts.push(this);
    }
    async close() {
      this.state = 'closed';
    }
    async resume() {
      this.state = 'running';
    }
    async suspend() {
      this.state = 'suspended';
    }
    createGain() {
      return Object.assign(new Node(), { gain: audioParam() });
    }
    createOscillator() {
      const voice = Object.assign(new Node(), {
        frequency: audioParam(),
        start(at = 0) {
          this.started = at;
        },
        stop(at = 0) {
          this.stopped = at;
        },
      });
      voices.push(voice);
      return voice;
    }
  }
  const window = Object.assign(new EventTarget(), {
    AudioContext,
    document,
    setTimeout: timeout,
    clearTimeout: clear,
  });
  Object.assign(globalThis, { window, document, AudioContext });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.AudioContext;
  });
  return {
    timers,
    contexts,
    voices,
    setHidden(hidden) {
      document.hidden = hidden;
      document.visibilityState = hidden ? 'hidden' : 'visible';
      document.dispatchEvent(new Event('visibilitychange'));
    },
    fireAmbient() {
      assert.equal(timers.size, 1, 'one pending ambient call');
      const [[id, callback]] = timers;
      timers.delete(id);
      callback();
    },
  };
}

test('sound runs only while enabled and visible and releases its resources', async (t) => {
  const env = browser(t);
  const sound = createTownSound();
  sound.setTerrain(1);
  sound.play('collect');
  assert.equal(env.contexts.length, 0);
  assert.equal(env.timers.size, 0);

  sound.setEnabled(true);
  await Promise.resolve();
  env.fireAmbient();
  assert.ok(env.voices.length > 0);
  assert.equal(env.timers.size, 1);
  function verifySilence() {
    const count = env.voices.length;
    assert.equal(env.timers.size, 0);
    assert.ok(env.voices.every((v) => !v.destination || v.stopped === 0));
    sound.play('deliver');
    assert.equal(env.voices.length, count);
  }
  env.setHidden(true);
  verifySilence();
  env.setHidden(false);
  await Promise.resolve();
  env.fireAmbient();
  sound.setEnabled(false);
  verifySilence();
  sound.setEnabled(true);
  await Promise.resolve();
  env.fireAmbient();

  sound.dispose();
  verifySilence();
  assert.ok(env.contexts.every((ctx) => ctx.state === 'closed'));
  const count = env.contexts.length;
  env.setHidden(true);
  env.setHidden(false);
  sound.setEnabled(true);
  sound.play('build');
  sound.dispose();
  assert.equal(env.contexts.length, count);
  assert.equal(env.timers.size, 0);
});

test('each action and landscape has a distinct, finite sound', async (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const env = browser(t);
  const sound = createTownSound();
  sound.setEnabled(true);
  await Promise.resolve();
  const signature = (play) => {
    const before = env.voices.length;
    play();
    const notes = env.voices.slice(before);
    assert.ok(notes.length > 0);
    assert.ok(notes.every((n) => n.stopped > n.started));
    for (const note of notes) {
      const gain = note.destination;
      const end = new Event('ended');
      note.onended?.(end);
      note.dispatchEvent(end);
      assert.equal(note.destination, null);
      assert.equal(gain.destination, null);
    }
    return JSON.stringify(
      notes.map((n) => [n.type, n.frequency.values, n.started, n.stopped]),
    );
  };
  const actions = [
    'collect',
    'discovery',
    'build',
    'deliver',
    'gathering',
    'open',
  ];
  const cues = actions.map((cue) => signature(() => sound.play(cue)));
  assert.equal(new Set(cues).size, actions.length);
  const calls = [0, 1, 2, 3].map((terrain) => {
    sound.setTerrain(terrain);
    return signature(() => env.fireAmbient());
  });
  assert.equal(new Set(calls).size, calls.length);
  sound.dispose();
});
