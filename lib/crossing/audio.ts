// A six-beat guitar figure follows the walk. The tune changes voicing on
// alternate passes, with space between verses for the local birds.
const chords = {
  D: [50, 57, 66, 69, 64],
  G: [43, 55, 64, 67, 62],
  Bm: [47, 54, 62, 66, 69],
  A: [45, 52, 61, 64, 62],
  Em: [40, 52, 64, 67, 71],
};

type Scene = {
  beat: number;
  bars: (keyof typeof chords)[];
  calls: [offset: number, hz: number, endHz: number, duration: number][];
};

const scenes: Scene[] = [
  {
    beat: 0.37,
    bars: ['D', 'G', 'D', 'A', 'Bm', 'G', 'A', 'D'],
    calls: [
      [0, 1480, 2230, 0.15],
      [0.2, 1980, 1340, 0.13],
      [0.68, 1560, 2350, 0.17],
    ],
  },
  {
    beat: 0.31,
    bars: ['G', 'D', 'Em', 'A', 'D', 'Bm', 'A', 'G'],
    calls: [
      [0, 2350, 1620, 0.09],
      [0.12, 2250, 1530, 0.1],
      [0.28, 2240, 1280, 0.15],
    ],
  },
  {
    beat: 0.43,
    bars: ['Bm', 'G', 'D', 'A', 'Em', 'Bm', 'G', 'A'],
    calls: [
      [0, 1220, 725, 0.45],
      [0.65, 980, 610, 0.39],
    ],
  },
  {
    beat: 0.4,
    bars: ['D', 'G', 'Bm', 'G', 'Em', 'A', 'D', 'D'],
    calls: [
      [0, 580, 470, 0.23],
      [0.39, 496, 388, 0.66],
    ],
  },
];

const chimes = {
  tap: [74],
  find: [74, 78, 81, 86],
  friend: [66, 69, 74],
  undo: [69, 62],
  locked: [57, 54],
  bell: [74],
  shell: [55, 62],
  bird: [88, 93, 91],
  win: [62, 66, 69, 74, 78, 81, 86],
};

export type CrossingCue = keyof typeof chimes | 'walk' | 'sniff';

const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

function player(ctx: AudioContext) {
  let timer: number | undefined;
  let music = ctx.createGain();
  const noise = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.2),
    ctx.sampleRate,
  );
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function envelope(
    to: AudioNode,
    at: number,
    duration: number,
    volume: number,
    attack = 0.008,
  ) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    gain.connect(to);
    return gain;
  }

  function note(
    to: AudioNode,
    at: number,
    hz: number,
    duration: number,
    volume: number,
    endHz = hz,
  ) {
    const voice = ctx.createOscillator();
    voice.frequency.setValueAtTime(hz, at);
    voice.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    voice.connect(
      envelope(
        to,
        at,
        duration,
        volume,
        hz === endHz ? 0.006 : duration * 0.25,
      ),
    );
    voice.start(at);
    voice.stop(at + duration);
  }

  function verse(scene: Scene, at: number, bar: number, answer: boolean) {
    const { bars, beat } = scene;
    const chord = chords[bars[bar]];
    const pattern = answer ? [0, 2, 3, 1, 4] : [0, 1, 2, 3, 2];
    pattern.forEach((index, step) => {
      const when = at + step * beat;
      const hz = frequency(chord[index]);
      note(music, when, hz, step ? 1.4 : 2.6, step ? 0.022 : 0.046);
      note(music, when, hz * 2.002, 0.57, 0.007);
      note(music, when + 1.5 * beat, hz, 1.35, 0.005);
    });

    const rest = bar === bars.length - 1;
    if (rest) {
      for (const [delay, hz, end, duration] of scene.calls) {
        note(music, at + 10 * beat + delay, hz, duration, 0.006, end);
      }
    }
    // Schedule against the audio clock to avoid timing drift between bars.
    const next = at + (rest ? 18 : 6) * beat;
    timer = window.setTimeout(
      () =>
        verse(
          scene,
          Math.max(next, ctx.currentTime),
          rest ? 0 : bar + 1,
          rest ? !answer : answer,
        ),
      (next - ctx.currentTime - 0.3) * 1000,
    );
  }

  function setScene(scene: Scene) {
    window.clearTimeout(timer);
    music.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    music = ctx.createGain();
    music.connect(ctx.destination);
    verse(scene, ctx.currentTime + 0.65, 0, false);
  }

  function cue(name: CrossingCue) {
    const out = ctx.destination;
    if (name === 'walk' || name === 'sniff') {
      const foot = name === 'walk';
      for (const step of [0, 1]) {
        const when = ctx.currentTime + step * (foot ? 0.17 : 0.14);
        const air = ctx.createBufferSource();
        air.buffer = noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(foot ? 600 : 1270, when);
        filter.frequency.exponentialRampToValueAtTime(
          foot ? 350 : 2460,
          when + 0.12,
        );
        air
          .connect(filter)
          .connect(envelope(out, when, 0.17, 0.085, foot ? 0.008 : 0.055));
        air.start(when);
        if (foot) note(out, when, 163 + step * 18, 0.115, 0.06, 83);
      }
      return;
    }
    const ring = name === 'bell' || name === 'win';
    chimes[name].forEach((pitch, i) => {
      const hz = frequency(pitch);
      const when = ctx.currentTime + i * (ring ? 0.15 : 0.09);
      note(out, when, hz, ring ? 2.38 : name === 'tap' ? 0.12 : 0.55, 0.054);
      note(out, when, hz * 2, ring ? 1.1 : 0.15, 0.013);
      if (ring) note(out, when, hz * 2.71, 0.68, 0.007);
    });
  }

  return {
    cue,
    setScene,
    close() {
      window.clearTimeout(timer);
      void ctx.close().catch(() => {});
    },
    resume() {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    },
  };
}

/** Activate from a player gesture. Merely visiting the map stays silent. */
export function createSoundtrack() {
  let enabled = true;
  let disposed = false;
  let scene = scenes[0];
  let track: ReturnType<typeof player> | undefined;

  function release() {
    track?.close();
    track = undefined;
  }

  function visibility() {
    if (document.hidden) release();
    else activate();
  }

  function activate() {
    if (
      !enabled ||
      disposed ||
      typeof document === 'undefined' ||
      document.hidden
    )
      return;
    if (!track) {
      try {
        track = player(new window.AudioContext());
      } catch {
        // Some browsers block Web Audio even inside a trusted gesture.
        return;
      }
      document.addEventListener('visibilitychange', visibility);
      track.setScene(scene);
    }
    track.resume();
    return track;
  }

  function setEnabled(on: boolean) {
    enabled = on;
    if (on) activate();
    else {
      if (typeof document !== 'undefined')
        document.removeEventListener('visibilitychange', visibility);
      release();
    }
  }

  return {
    setEnabled,
    cue(name: CrossingCue) {
      activate()?.cue(name);
    },
    setScene(chapter: number) {
      const next = scenes[chapter] ?? scenes[0];
      if (next === scene) return;
      scene = next;
      track?.setScene(scene);
    },
    dispose() {
      disposed = true;
      setEnabled(false);
    },
  };
}
