'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Footprints,
  Menu,
  PawPrint,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { createSoundtrack, type CrossingCue } from '@/lib/crossing/audio';
import {
  current,
  fresh,
  restore,
  finish,
  pathTo,
  type Game,
  type Choice,
} from '@/lib/crossing/game';
import { chapters } from '@/lib/crossing/story';
import { Board } from './Board';
import { Panels, type Panel } from './Panels';
import '@fontsource-variable/nunito';
import '@fontsource-variable/fraunces';
import './adventure.css';

const saveKey = 'willowbrook-crossing-v1';
const soundKey = 'willowbrook-crossing-muted';
const motionKey = 'willowbrook-crossing-still';

export default function Adventure() {
  const [game, setGame] = useState<Game>(fresh);
  const [panel, show] = useState<Panel | null>(null);
  const [fetching, setFetch] = useState(false);
  const [moving, setMoving] = useState(false);
  const [muted, mute] = useState(false);
  const [still, pause] = useState(false);
  const [offline, setOffline] = useState(false);
  const [notice, note] = useState('');
  const [path, plan] = useState<number[]>([]);
  const audio = useRef<ReturnType<typeof createSoundtrack> | null>(null);
  const timer = useRef<number>(undefined);
  const ended = game.completed.length === chapters.length;
  const index = Math.min(game.completed.length, chapters.length - 1);
  const chapter = chapters[index];
  const played = ended
    ? {
        ...game,
        completed: game.completed.slice(0, -1),
        route: game.completed[index].route,
      }
    : game;
  const state = current(played);
  const last = played.route.at(-1);
  const stop = chapter.stops[Math.abs(last ?? 0)];
  const first =
    last !== undefined &&
    !played.route.slice(0, -1).some((n) => Math.abs(n) === Math.abs(last));
  const selected = chapter.stops[path.at(-1) ?? 0];
  const finishStop = chapter.stops.find((s) => s.type === 'finish')!;
  const intro =
    index === 3
      ? (game.completed[2]?.choice === 0
          ? 'Mum’s on her way. '
          : 'Nell sent her whistle. ') + chapter.intro
      : chapter.intro;
  const movesLeft = state.limit - state.moves;
  const goal = state.ready
    ? 'All clues! Go to ' + finishStop.name
    : 'Tap ! clues, then go to ' + finishStop.name;
  const options = chapter.stops.filter((_, i) => state.canFetch(i));
  const choice = game.completed[index - 1]?.choice;
  const destination = stop.type === 'finish';
  const title = ended
    ? 'The Last Ferry'
    : path.length
      ? selected.name
      : fetching
        ? 'Mochi’s fetch'
        : state.done
          ? chapter.puzzle.title
          : notice
            ? 'On the trail'
            : first && stop.item
              ? stop.item
              : chapter.name;
  const copy = ended
    ? 'Our ferry sails again. Open the journal to replay a chapter or see your ending.'
    : path.length
      ? 'Walk via ' +
        path
          .slice(0, -1)
          .map((n) => chapter.stops[n].name)
          .join(' → ') +
        '?'
      : fetching
        ? options.length
          ? 'Tap a glowing clue. Mochi will fetch it without using a move.'
          : 'Walk next to a clue first. Mochi can even slip through a red gate.'
        : state.done
          ? 'All three clues found. Ready to solve the puzzle?'
          : notice ||
            (!played.route.length
              ? intro
              : destination
                ? 'We still need the clues marked ! before we can solve the puzzle.'
                : first && stop.line
                  ? stop.line
                  : state.ready
                    ? 'All three clues! Time to make our way to the destination.'
                    : chapter.event ||
                      'Follow the dotted trails. Send Mochi to fetch a nearby clue for free.');
  const art = fetching
    ? '/crossing/mochi.webp'
    : !notice && !path.length && stop.art && first
      ? '/town/' + stop.art + '.webp'
      : '/town/finds/green.webp';

  useEffect(() => {
    const sound = createSoundtrack();
    audio.current = sound;
    function load() {
      try {
        const saved = restore(localStorage.getItem(saveKey));
        setGame(saved);
        show(saved.completed.length === chapters.length ? 'ending' : null);
        const quiet = localStorage.getItem(soundKey) === '1';
        mute(quiet);
        if (quiet) sound.setEnabled(false);
        pause(localStorage.getItem(motionKey) === '1');
      } catch {
        setOffline(true);
      }
    }
    load();
    function sync(e: StorageEvent) {
      if (e.key !== saveKey) return;
      window.clearTimeout(timer.current);
      setMoving(false);
      plan([]);
      setFetch(false);
      note('');
      load();
    }
    window.addEventListener('storage', sync);
    return () => {
      sound.dispose();
      window.removeEventListener('storage', sync);
      window.clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    audio.current?.setScene(index);
  }, [index]);
  function cue(name: CrossingCue) {
    audio.current?.cue(name);
  }
  function save(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      setOffline(true);
    }
  }
  function resetControls() {
    note('');
    plan([]);
    setFetch(false);
  }
  function update(next: Game) {
    resetControls();
    setGame(next);
    save(saveKey, JSON.stringify(next));
  }
  function open(next: Panel | null) {
    if (moving) return;
    resetControls();
    cue('tap');
    show(next);
  }
  function undo() {
    if (moving || !game.route.length || ended) return;
    cue('undo');
    update({ ...game, route: game.route.slice(0, -1) });
  }
  function toggleFetch() {
    if (moving || ended || !state.fetches || state.ready) return;
    resetControls();
    cue('sniff');
    setFetch(!fetching);
  }
  function travel(ids: number[], base = game) {
    const [id, ...rest] = ids;
    const next = { ...base, route: [...base.route, id] };
    const before = current(base),
      after = current(next);
    const quick =
      still || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cue(id < 0 ? 'sniff' : 'walk');
    update(next);
    setMoving(true);
    timer.current = window.setTimeout(
      () => {
        if (rest.length) {
          travel(rest, next);
          return;
        }
        setMoving(false);
        if (after.done) {
          cue('bell');
          if (after.friends === 2) show('puzzle');
        } else if (after.clues > before.clues) cue('find');
        else if (after.friends > before.friends) cue('friend');
        else if (after.limit > before.limit) cue('find');
      },
      quick ? 1 : 440,
    );
  }
  function pick(i: number) {
    if (moving || panel) return;
    if (ended) {
      open('ending');
      return;
    }
    if (fetching) {
      if (state.canFetch(i)) travel([-i]);
      else {
        cue('locked');
        resetControls();
        note(
          'Mochi fetches clues one trail away. Choose Fetch, then tap a glowing clue.',
        );
      }
      return;
    }
    if (i === state.here) {
      if (state.done) open('puzzle');
      else open('journal');
      return;
    }
    if (state.canWalk(i)) {
      travel([i]);
      return;
    }
    cue('tap');
    note('');
    const steps = pathTo(index, state.here, state.moves, i);
    if (path.at(-1) === i) travel(steps);
    else plan(steps);
  }
  function choose(which: Choice) {
    const next = finish(game, which);
    update(next);
    cue('win');
    show(next.completed.length === chapters.length ? 'ending' : null);
  }
  function replay(from: number) {
    update({ ...game, completed: game.completed.slice(0, from), route: [] });
    cue('undo');
    show(null);
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (panel || moving || e.altKey || e.metaKey || e.ctrlKey || e.repeat)
        return;
      switch (e.key.toLowerCase()) {
        case 'escape':
          resetControls();
          break;
        case 'j':
          open('journal');
          break;
        case 'z':
          undo();
          break;
        case 'f':
          toggleFetch();
          break;
        case '?':
          open('help');
          break;
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });
  function toggleSound() {
    save(soundKey, muted ? '0' : '1');
    mute(!muted);
    audio.current?.setEnabled(muted);
    if (muted) cue('tap');
  }
  return (
    <main
      className={'crossing ' + (still ? 'still ' : '') + chapter.map}
      aria-label="Willowbrook · The Last Ferry"
    >
      <Board
        key={index}
        index={index}
        state={state}
        moving={moving}
        retrieving={moving && last !== undefined && last < 0 ? -last : 0}
        fetching={fetching}
        focusPath={path}
        onPick={pick}
      />
      <header className="hud">
        <button
          className="brand"
          onClick={() => open('menu')}
          aria-label="Willowbrook · The Last Ferry menu"
        >
          <Image
            unoptimized
            loading="eager"
            width={160}
            height={160}
            src="/crossing/maya.webp"
            alt=""
          />
          <strong>Willowbrook</strong>
          <span>The Last Ferry</span>
        </button>
        <nav aria-label="Game controls">
          <button
            className={'moves round ' + (movesLeft < 0 ? 'late' : '')}
            onClick={() => open('help')}
            aria-label={
              state.moves + ' of ' + state.limit + ' moves used. How to play'
            }
          >
            <Footprints />
            <span>
              <b>
                {state.moves} / {state.limit}
              </b>{' '}
              Moves
            </span>
          </button>
          <button
            className="round"
            aria-label="Open journal"
            title="Journal (J)"
            onClick={() => open('journal')}
          >
            <BookOpen />
          </button>
          <button
            className="round volume"
            aria-label={muted ? 'Turn sound on' : 'Mute sound'}
            onClick={toggleSound}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            className="round"
            aria-label="Game menu"
            onClick={() => open('menu')}
          >
            <Menu />
          </button>
        </nav>
      </header>
      <footer className="dock">
        <button
          className={'command fetch ' + (fetching ? 'active' : '')}
          aria-pressed={fetching}
          aria-label={'Fetch with Mochi, ' + state.fetches + ' left'}
          title="Fetch a neighboring clue (F)"
          disabled={!state.fetches || ended || moving || state.ready}
          onClick={toggleFetch}
        >
          <span>
            <Image
              unoptimized
              loading="eager"
              width={160}
              height={160}
              src="/crossing/mochi.webp"
              alt=""
            />
            <b>{state.fetches}</b>
          </span>
          <strong>
            <PawPrint />
            {fetching ? 'Cancel' : 'Fetch'}
          </strong>
        </button>
        <section aria-live="polite" className="task paper">
          <Image
            unoptimized
            loading="eager"
            width={160}
            height={160}
            className="feature"
            key={art}
            src={art}
            alt=""
          />
          <div className="tale">
            <div className="chapter">
              Chapter {index + 1} <i /> {chapter.place}
            </div>
            <h1>{title}</h1>
            <p>{copy}</p>
            {path.length || fetching || state.done || ended ? (
              <div className="actionline">
                {path.length > 0 && (
                  <button className="cancel" onClick={resetControls}>
                    Cancel
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() =>
                    ended
                      ? open('ending')
                      : path.length
                        ? travel(path)
                        : fetching
                          ? resetControls()
                          : open('puzzle')
                  }
                  disabled={moving}
                >
                  {ended
                    ? 'View ending'
                    : path.length
                      ? 'Walk · ' + path.length + ' moves'
                      : fetching
                        ? 'Cancel fetch'
                        : 'Solve puzzle'}
                  <ChevronRight />
                </button>
              </div>
            ) : (
              <button className="objective" onClick={() => open('journal')}>
                <span>{state.clues}/3</span>
                {goal}
                <span
                  className="hearts"
                  aria-label={state.friends + ' neighbors invited out of 2'}
                >
                  <Heart />
                  {state.friends}/2
                </span>
                <ChevronRight />
              </button>
            )}
          </div>
          {!path.length && !fetching && (
            <button
              className="help"
              aria-label="How to play"
              onClick={() => open('help')}
            >
              <CircleHelp />
            </button>
          )}
          {(path.length > 0 || fetching) && (
            <button
              className="help close"
              aria-label="Cancel action"
              onClick={resetControls}
            >
              <X />
            </button>
          )}
        </section>
        <button
          className="command undo"
          aria-label="Undo last move"
          title="Undo (Z)"
          disabled={!game.route.length || ended || moving}
          onClick={undo}
        >
          <span>
            <Undo2 />
          </span>
          <strong>Undo</strong>
        </button>
      </footer>
      {offline && (
        <div className="storage-warning">
          Saving unavailable · This run is temporary
        </div>
      )}
      {panel && (
        <Panels
          panel={panel}
          open={open}
          game={game}
          index={index}
          state={state}
          choose={choose}
          replay={replay}
          cue={cue}
          perk={choice}
          muted={muted}
          toggleSound={toggleSound}
          still={still}
          toggleMotion={() => {
            pause(!still);
            save(motionKey, still ? '0' : '1');
          }}
        />
      )}
    </main>
  );
}
