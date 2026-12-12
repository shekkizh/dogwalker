import Image from 'next/image';
import { useRef, useState, useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Footprints,
  Heart,
  House,
  Lightbulb,
  Map as MapIcon,
  PawPrint,
  RotateCcw,
  Star,
  Undo2,
  X,
} from 'lucide-react';
import {
  baskets,
  captainTargets,
  chapters,
  ending,
  passengerMemories,
} from '@/lib/crossing/story';
import { position, type Choice, type Game } from '@/lib/crossing/game';
import type { CrossingCue } from '@/lib/crossing/audio';
export type Panel =
  | 'menu'
  | 'help'
  | 'journal'
  | 'puzzle'
  | 'reveal'
  | 'ending'
  | 'restart';
type Props = {
  panel: Panel;
  open: (panel: Panel | null) => void;
  game: Game;
  index: number;
  state: ReturnType<typeof position>;
  choose: (choice: Choice) => void;
  replay: (from: number) => void;
  cue: (name: CrossingCue) => void;
  perk?: Choice;
  muted: boolean;
  toggleSound: () => void;
  still: boolean;
  toggleMotion: () => void;
};

function Stars({ score }: { score: number }) {
  return (
    <span className="stars" aria-label={score + ' of 3 stars'}>
      {[1, 2, 3].map((n) => (
        <Star key={n} className={n <= score ? 'earned' : ''} />
      ))}
    </span>
  );
}
export function Panels({
  panel,
  open,
  game,
  index,
  state,
  choose,
  replay,
  perk,
  cue,
  muted,
  toggleSound,
  still,
  toggleMotion,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [start, setStart] = useState(index);
  const chapter = chapters[index];
  const { puzzle } = chapter;
  const complete = game.completed.length === chapters.length;
  const [title, epilogue] = ending[game.completed.at(-1)?.choice ?? 0];
  function dismiss() {
    open(null);
  }
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, [panel]);
  function answer(n: number) {
    const next =
      answers.length === puzzle.answer.length ? [n] : [...answers, n];
    if (index === 1) cue((['bell', 'shell', 'bird'] as const)[n]);
    if (
      next.length === puzzle.answer.length &&
      puzzle.answer.every((v, i) => v === next[i])
    ) {
      open('reveal');
      cue('win');
      setAnswers([]);
    } else {
      setAnswers(next);
      if (next.length === puzzle.answer.length) cue('locked');
      else if (index !== 1) cue('tap');
    }
  }
  const onRight = (i: number) => answers.includes(i);
  const rightLoad = baskets.reduce(
    (sum, b, i) => sum + (onRight(i) ? b.kg : 0),
    0,
  );
  const leftLoad = 14 - rightLoad;
  const fast = game.records.filter(
    (n, i) => n > 0 && n <= captainTargets[i],
  ).length;
  const wrong = answers.length === puzzle.answer.length;
  const label = (
    <div className="chapter">
      Chapter {index + 1} <i /> {chapter.place}
    </div>
  );
  const evidence = (
    <ul className="evidence">
      {chapter.stops.map(
        (stop, i) =>
          stop.type === 'clue' && (
            <li key={i}>
              <Image
                unoptimized
                loading="eager"
                width={160}
                height={160}
                src={'/town/' + stop.art + '.webp'}
                alt=""
              />
              <div>
                <b>{stop.name}</b>
                <p>
                  {state.seen.has(i)
                    ? stop.line
                    : 'Follow the trail here or use Fetch from one stop away.'}
                </p>
              </div>
            </li>
          ),
      )}
    </ul>
  );
  function restart(from: number) {
    setStart(from);
    open('restart');
  }
  const passengers = game.completed.flatMap((trip, i) =>
    chapters[i].stops.filter(
      (s, id) => s.type === 'friend' && trip.route.includes(id),
    ),
  );
  return (
    <dialog
      className={'panel paper panel-' + panel}
      ref={ref}
      aria-labelledby="panel-title"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      closedby="any"
    >
      <div className="inside">
        <button
          className="help close"
          onClick={dismiss}
          aria-label="Return to map"
        >
          <X />
        </button>
        {panel === 'menu' && (
          <>
            <div className="chapter">Willowbrook</div>
            <h2 id="panel-title">The Last Ferry</h2>
            <div className="rows">
              <button onClick={() => open('help')}>
                <Lightbulb />
                How to play <ChevronRight />
              </button>
              <button onClick={() => open('journal')}>
                <BookOpen />
                Journal & chapters <ChevronRight />
              </button>
              <button onClick={toggleSound}>
                <span>Music & sounds</span>
                <b>{muted ? 'Off' : 'On'}</b>
              </button>
              <button onClick={toggleMotion}>
                <span>Reduce motion</span>
                <b>{still ? 'On' : 'Off'}</b>
              </button>
              <button onClick={() => restart(index)}>
                <RotateCcw />
                Replay chapter <ChevronRight />
              </button>
              {/* oxlint-disable-next-line next/no-html-link-for-pages -- vinext Link fails on production navigation between the two games. */}
              <a href="/town">
                <House />
                Village life · Original game <ChevronRight />
              </a>
            </div>
            <p className="aside">
              Adventure and village progress save separately on this device.
            </p>
          </>
        )}
        {panel === 'help' && (
          <>
            {label}
            <h2 id="panel-title">How to play</h2>
            <p>
              Help Maya and Mochi save Gran’s ferry before it’s sold. Collect
              all three clues and solve the puzzle at the{' '}
              {chapter.stops.find((s) => s.type === 'finish')?.name}.
            </p>
            <ul className="evidence manual">
              <li>
                <Footprints />
                <p>
                  <b>Tap a stop to walk.</b> Each dotted trail costs one move.
                  Tap a distant stop to preview its route. Bread adds two moves.
                </p>
              </li>
              <li>
                <PawPrint />
                <p>
                  <b>Choose Fetch</b>, then tap a neighboring clue. Mochi brings
                  it back for free. You have{' '}
                  {perk === 1 ? 'two fetches' : 'one fetch'} this chapter.
                </p>
              </li>
              {chapter.event && (
                <li>
                  <MapIcon />
                  <p>
                    <b>Red means closed.</b> {chapter.event} Green paths will
                    turn red.
                  </p>
                </li>
              )}
              <li>
                <Star />
                <p>
                  <b>Earn three stars.</b> One for solving the puzzle, one for
                  inviting both neighbors by visiting them, and one for
                  finishing within the move target. You can always play on.
                </p>
              </li>
              <li>
                <Undo2 />
                <p>
                  Undo any walk or fetch. Use Tab and Enter to play, F to fetch,
                  Z to undo, J for the journal and Esc to close.
                </p>
              </li>
            </ul>
            <button className="primary" onClick={dismiss}>
              Back to the trail <ArrowRight />
            </button>
          </>
        )}
        {panel === 'journal' && (
          <>
            {label}
            <h2 id="panel-title">Maya’s journal</h2>
            <p>{chapter.intro}</p>
            <details>
              <summary>Story so far</summary>
              {game.completed.map((trip, i) => (
                <p key={i}>
                  <b>
                    {chapters[i].name} · {chapters[i].choices[trip.choice][0]}
                  </b>
                  <br />
                  {chapters[i].puzzle.reveal}
                </p>
              ))}
              {game.completed.length === 0 && (
                <p>
                  Mochi found a bell with my name on it. I’ll follow the clues
                  marked ! to see what Gran left me. Maybe I can save her boat.
                </p>
              )}
            </details>
            {perk !== undefined && (
              <p className="perk">
                {chapters[index - 1].choices[perk][0]} ·{' '}
                {perk === 1 ? '+1 fetch' : '+1 move'}
              </p>
            )}
            <h3>Clues · {state.clues} of 3</h3>
            {evidence}
            <h3>Invite both for a star · {state.friends} of 2</h3>
            <div className="faces">
              {chapter.stops.map(
                (s, i) =>
                  s.type === 'friend' && (
                    <span key={i}>
                      <Image
                        unoptimized
                        loading="eager"
                        width={160}
                        height={160}
                        alt=""
                        src={'/town/' + s.art + '.webp'}
                      />
                      {s.name}
                      {state.seen.has(i) && <Check />}
                    </span>
                  ),
              )}
            </div>
            {state.friends > 0 && (
              <details>
                <summary>Conversations</summary>
                {chapter.stops.map(
                  (s, i) =>
                    s.type === 'friend' &&
                    state.seen.has(i) && (
                      <p key={s.name}>
                        <b>{s.name}</b> {s.line}
                      </p>
                    ),
                )}
              </details>
            )}
            <h3>Captain’s challenge · {fast}/4</h3>
            <p>
              Earn three stars in the fewest moves. Try different head starts to
              match each target.
            </p>
            {fast === 4 && (
              <p className="perk">
                Master navigator · All four record routes found!
              </p>
            )}
            <div className="rows">
              {chapters.map((c, i) => (
                <button key={i} disabled={i > index} onClick={() => restart(i)}>
                  <span>
                    {i + 1}. {c.name}
                    <small>
                      Best {game.records[i] || '—'} · Target {captainTargets[i]}{' '}
                      moves
                    </small>
                  </span>
                  <Stars score={game.best[i]} />
                  <RotateCcw />
                </button>
              ))}
            </div>
            <p className="aside">
              Replay from any unlocked chapter. Your best stars and endings stay
              in the journal.
            </p>
            {game.endings.map((n) => (
              <details key={n}>
                <summary>{ending[n][0]}</summary>
                <p>{ending[n][1]}</p>
              </details>
            ))}
            <button className="primary" onClick={dismiss}>
              Back to the map <ArrowRight />
            </button>
          </>
        )}
        {panel === 'restart' && (
          <>
            <div className="chapter">Chapter {start + 1}</div>
            <h2 id="panel-title">Replay {chapters[start].name}?</h2>
            <p>
              This replaces your current route and story choices from this
              chapter onward. You keep your best stars and unlocked endings.
            </p>
            <div className="actionline">
              <button onClick={dismiss}>Cancel</button>
              <button className="primary" onClick={() => replay(start)}>
                Replay chapter <RotateCcw />
              </button>
            </div>
          </>
        )}
        {panel === 'puzzle' && (
          <>
            {label}
            <h2 id="panel-title">{puzzle.title}</h2>
            {index === 3 ? (
              <div className="balance">
                <p>{puzzle.prompt}</p>
                <div className="weights" aria-live="polite">
                  <span>Left · {leftLoad} kg</span>
                  <span>Right · {rightLoad} kg</span>
                </div>
                <div
                  className="boat"
                  style={{
                    transform:
                      'rotate(' + (rightLoad - leftLoad) * 0.75 + 'deg)',
                  }}
                >
                  <Image
                    src="/crossing/mochi.webp"
                    unoptimized
                    width={84}
                    height={84}
                    alt="Mochi · 4 kg"
                  />
                  {baskets.map((b, i) => (
                    <Image
                      key={b.art}
                      style={{ left: (onRight(i) ? 54 : 13) + i * 14 + '%' }}
                      src={'/town/' + b.art + '.webp'}
                      alt=""
                      unoptimized
                      width={54}
                      height={54}
                    />
                  ))}
                </div>
                <div className="keys">
                  {baskets.map((b, i) => (
                    <button
                      className="primary"
                      key={b.art}
                      onClick={() => {
                        cue('tap');
                        setAnswers(
                          onRight(i)
                            ? answers.filter((n) => n !== i)
                            : answers.concat(i),
                        );
                      }}
                    >
                      {puzzle.options[i]} · {b.kg} kg{' '}
                      <small>{onRight(i) ? 'Move left' : 'Move right'}</small>
                    </button>
                  ))}
                </div>
                <button
                  className="primary launch"
                  disabled={rightLoad !== leftLoad}
                  onClick={() => {
                    open('reveal');
                    cue('win');
                  }}
                >
                  {rightLoad === leftLoad ? 'Set sail' : 'Balance both sides'}
                  <ArrowRight />
                </button>
              </div>
            ) : (
              <>
                {evidence}
                <h3>{puzzle.prompt}</h3>
                {puzzle.answer.length > 1 && (
                  <div className="answers" aria-live="polite">
                    {puzzle.answer.map((_, i) => (
                      <b key={i}>{puzzle.options[answers[i]] ?? '?'}</b>
                    ))}
                    <button
                      aria-label="Clear answer"
                      onClick={() => setAnswers([])}
                    >
                      <Undo2 />
                    </button>
                  </div>
                )}
                <div className={'keys keys-' + index}>
                  {puzzle.options.map((o, n) => (
                    <button
                      key={n}
                      className="primary"
                      onClick={() => answer(n)}
                    >
                      {o}
                    </button>
                  ))}
                </div>
                {wrong && (
                  <output className="wrong">
                    {index === 0
                      ? 'Try another locker.'
                      : 'Try again from the start.'}
                  </output>
                )}
              </>
            )}
            <button className="hint" onClick={() => setHint(!hint)}>
              <Lightbulb />
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
            {hint && <p>{puzzle.hint}</p>}
          </>
        )}
        {panel === 'reveal' && (
          <>
            {label}
            <h2 id="panel-title">{chapter.name}</h2>
            <div className="result">
              <Stars score={state.score} />
              <Footprints />
              {state.moves}/{state.limit}
              <Heart />
              {state.friends}/2
            </div>
            {state.score === 3 && (
              <p className="record">
                {state.moves <= captainTargets[index]
                  ? 'Captain’s challenge met'
                  : !game.records[index] || state.moves < game.records[index]
                    ? 'New three-star best'
                    : 'Three-star route'}{' '}
                · {state.moves} moves
              </p>
            )}
            <p>{puzzle.reveal}</p>
            {index === 3 && (
              <p className="coda">
                {state.seen.has(5)
                  ? 'Iona kicks off her shoes and wades in beside Mum. “Room for one more?”'
                  : 'Iona waves us off from the bank.'}
              </p>
            )}
            <h3>
              {index === 3
                ? 'How will you ring the bell?'
                : 'Choose a head start for ' + chapters[index + 1].place}
            </h3>
            <div className="choices">
              {chapter.choices.map(([name, detail], i) => (
                <button key={name} onClick={() => choose(i as Choice)}>
                  {i ? <PawPrint /> : <Footprints />}
                  <span>
                    <b>{name}</b>
                    <small>{detail}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
            {state.score < 3 && (
              <button className="hint" onClick={dismiss}>
                Return to improve this route
              </button>
            )}
          </>
        )}
        {panel === 'ending' && complete && (
          <>
            <div className="chapter">
              Ending {game.completed[index].choice + 1} of 2
            </div>
            <h2 id="panel-title">{title}</h2>
            <div className="final-art">
              <Image
                unoptimized
                loading="eager"
                width={960}
                height={540}
                src={
                  game.completed[index].choice
                    ? '/crossing/kitchen.webp'
                    : '/crossing/captain.webp'
                }
                alt={
                  game.completed[index].choice
                    ? 'Supper on deck'
                    : 'Maya and Mochi at the helm'
                }
              />
            </div>
            <p>{epilogue}</p>
            <p className="perk">
              {fast === 4
                ? 'Master navigator · All four record routes found!'
                : 'Captain’s challenge · ' + fast + ' of 4 record routes'}
            </p>
            <button className="hint" onClick={() => open('journal')}>
              View journal & replay <BookOpen />
            </button>
            {passengers.length > 0 && (
              <>
                <h3>Friends you invited</h3>
                <ul className="evidence">
                  {passengers.map((s) => (
                    <li key={s.name}>
                      <Image
                        unoptimized
                        loading="eager"
                        width={160}
                        height={160}
                        alt=""
                        src={'/town/' + s.art + '.webp'}
                      />
                      <p>{passengerMemories[s.name]}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="rows">
              {game.completed.map((trip, i) => (
                <button key={i} onClick={() => restart(i)}>
                  {chapters[i].place} · {i + 1}
                  <Stars
                    score={
                      position(i, trip.route, game.completed[i - 1]?.choice)
                        .score
                    }
                  />
                  <RotateCcw />
                </button>
              ))}
            </div>
            <button className="primary" onClick={() => restart(0)}>
              New voyage <ArrowRight />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
