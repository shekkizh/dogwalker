import type { District } from './simulation';

export type TownSoundCue =
  | 'discovery'
  | 'collect'
  | 'build'
  | 'deliver'
  | 'gathering'
  | 'open';
type Terrain = District['terrain'];
type Note = [offset: number, hz: number, seconds: number, endHz?: number];
type Phrase = {
  wave: OscillatorType;
  volume: number;
  attack?: number;
  notes: Note[];
};

const cues: Record<TownSoundCue, Phrase> = {
  discovery: {
    wave: 'sine',
    volume: 0.041,
    notes: [
      [0, 784, 0.16],
      [0.11, 988, 0.18],
      [0.23, 1175, 0.32],
    ],
  },
  collect: {
    wave: 'sine',
    volume: 0.045,
    notes: [
      [0, 659, 0.12],
      [0.075, 880, 0.19],
    ],
  },
  build: {
    wave: 'triangle',
    volume: 0.055,
    notes: [
      [0, 226, 0.075, 82],
      [0.12, 294, 0.12, 98],
    ],
  },
  deliver: {
    wave: 'sine',
    volume: 0.044,
    notes: [
      [0, 784, 0.24],
      [0.18, 523, 0.32],
    ],
  },
  gathering: {
    wave: 'triangle',
    volume: 0.035,
    notes: [
      [0, 392, 0.14],
      [0.12, 494, 0.14],
      [0.24, 587, 0.14],
      [0.39, 784, 0.26],
    ],
  },
  open: {
    wave: 'sine',
    volume: 0.027,
    notes: [[0, 370, 0.09, 494]],
  },
};

const ambientCalls: Record<Terrain, Phrase> = {
  // A riverbank bird gives two short, rising peeps.
  0: {
    wave: 'sine',
    volume: 0.012,
    notes: [
      [0, 1380, 0.12, 1880],
      [0.36, 1460, 0.09, 1970],
    ],
  },
  // A meadow bird trills, then answers on a lower branch.
  1: {
    wave: 'sine',
    volume: 0.013,
    notes: [
      [0, 2050, 0.09, 1560],
      [0.13, 2130, 0.1, 1580],
      [0.59, 1710, 0.15, 1210],
    ],
  },
  // A gull's long falling cry carries across the harbor.
  2: {
    wave: 'triangle',
    volume: 0.018,
    attack: 0.055,
    notes: [
      [0, 1280, 0.44, 650],
      [0.55, 980, 0.25, 590],
    ],
  },
  // Two pipes swell together in a distant railway whistle.
  3: {
    wave: 'sine',
    volume: 0.014,
    attack: 0.14,
    notes: [
      [0, 415, 0.9, 392],
      [0.025, 523, 0.86, 494],
    ],
  },
};

/** Enable from the sound toggle's user gesture. Dispose when the town unmounts. */
export function createTownSound() {
  let enabled = false;
  let disposed = false;
  let terrain: Terrain = 0;
  let context: AudioContext | null = null;
  let timer: number | undefined;
  let pendingCue: TownSoundCue | undefined;
  const voices = new Map<
    OscillatorNode,
    { gain: GainNode; ambient: boolean }
  >();

  function disconnect(source: OscillatorNode, gain: GainNode) {
    source.onended = null;
    source.disconnect();
    gain.disconnect();
    voices.delete(source);
  }

  function stopVoices(ambientOnly = false) {
    for (const [source, { gain, ambient }] of voices) {
      if (ambientOnly && !ambient) continue;
      source.stop();
      disconnect(source, gain);
    }
  }

  function playPhrase(ctx: AudioContext, phrase: Phrase, ambient: boolean) {
    const now = ctx.currentTime;
    for (const [offset, hz, seconds, endHz] of phrase.notes) {
      const start = now + offset;
      const end = start + seconds;
      const source = ctx.createOscillator();
      const gain = ctx.createGain();
      source.type = phrase.wave;
      source.frequency.setValueAtTime(hz, start);
      if (endHz) source.frequency.exponentialRampToValueAtTime(endHz, end);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(
        phrase.volume,
        start + (phrase.attack ?? 0.009),
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      source.connect(gain);
      gain.connect(ctx.destination);
      voices.set(source, { gain, ambient });
      source.onended = () => disconnect(source, gain);
      source.start(start);
      source.stop(end);
    }
  }

  function cancelAmbientTimer() {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
  }

  function scheduleAmbient(ctx: AudioContext) {
    if (timer !== undefined) return;
    timer = window.setTimeout(
      () => {
        timer = undefined;
        if (context !== ctx || document.hidden || ctx.state !== 'running')
          return;
        playPhrase(ctx, ambientCalls[terrain], true);
        scheduleAmbient(ctx);
      },
      16000 + Math.random() * 18000,
    );
  }

  function syncPlayback() {
    if (context?.state !== 'running' || document.hidden) {
      cancelAmbientTimer();
      stopVoices();
      return;
    }
    if (pendingCue) {
      playPhrase(context, cues[pendingCue], false);
      pendingCue = undefined;
    }
    scheduleAmbient(context);
  }

  function activate(cue?: TownSoundCue) {
    if (!enabled || document.hidden) return;
    if (!context) {
      try {
        context = new window.AudioContext();
      } catch {
        // Web Audio can be unavailable or disabled by the browser.
        return;
      }
      context.onstatechange = syncPlayback;
    }
    if (cue) pendingCue = cue;
    if (context.state === 'running') syncPlayback();
    else void context.resume().catch(() => {});
  }

  function release() {
    cancelAmbientTimer();
    pendingCue = undefined;
    stopVoices();
    if (context) {
      context.onstatechange = null;
      void context.close().catch(() => {});
      context = null;
    }
  }

  function onVisibilityChange() {
    if (document.hidden) release();
    else activate();
  }

  function setEnabled(next: boolean) {
    if (disposed || enabled === next || typeof document === 'undefined') return;
    enabled = next;
    if (enabled) {
      document.addEventListener('visibilitychange', onVisibilityChange);
      activate();
    } else {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      release();
    }
  }

  return {
    setEnabled,
    setTerrain(next: Terrain) {
      if (terrain === next) return;
      terrain = next;
      stopVoices(true);
    },
    play(cue: TownSoundCue) {
      activate(cue);
    },
    dispose() {
      setEnabled(false);
      disposed = true;
    },
  };
}
