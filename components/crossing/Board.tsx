import Image from 'next/image';
import {
  Anchor,
  Check,
  ChevronDown,
  Flag,
  PawPrint,
  Minus,
  Sparkles,
} from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { edges, ends, link, pathTo, type position } from '@/lib/crossing/game';
import { chapters, type Point } from '@/lib/crossing/story';

type Props = {
  index: number;
  state: ReturnType<typeof position>;
  fetching: boolean;
  retrieving: number;
  focusPath: number[];
  onPick: (id: number) => void;
  moving: boolean;
};

function coordinates([x, y]: Point): CSSProperties {
  return { left: x + '%', top: y + '%' };
}

function Roads({
  index,
  state,
  path,
}: {
  index: number;
  state: Props['state'];
  path: number[];
}) {
  const { at, gates } = chapters[index];
  const route = [state.here, ...path];
  return (
    <>
      <svg
        className="roads"
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        aria-hidden
      >
        {edges.map((edge) => {
          const [a, b] = ends(edge);
          const [x, y] = at[a],
            [u, v] = at[b];
          const bend =
            edge === 17
              ? [-13, 9]
              : edge === 67
                ? [0, 12]
                : edge === 56
                  ? [10, 7]
                  : [0, 0];
          const d =
            'M' +
            x * 10 +
            ',' +
            y * 6 +
            ' Q' +
            ((x + u) * 5 + bend[0] * 10) +
            ',' +
            ((y + v) * 3 + bend[1] * 6) +
            ' ' +
            u * 10 +
            ',' +
            v * 6;
          const active = route.some(
            (node, i) => i > 0 && link(node, route[i - 1]) === edge,
          );
          return (
            <g
              key={edge}
              className={
                active
                  ? 'lit'
                  : state.closed.includes(edge)
                    ? 'shut'
                    : [a, b].includes(state.here)
                      ? 'near'
                      : ''
              }
            >
              <path d={d} />
              <path d={d} />
            </g>
          );
        })}
      </svg>
      {gates.flat().map((edge) => {
        const [a, b] = ends(edge);
        const [x, y] = at[a],
          [u, v] = at[b];
        const shut = state.closed.includes(edge);
        return (
          <div
            key={edge}
            style={coordinates([
              (x + u) / 2 + (edge === 17 ? -6.5 : edge === 56 ? 5 : 0),
              (y + v) / 2 +
                (edge === 67 ? 6 : edge === 17 ? 4.5 : edge === 56 ? 3.5 : 0),
            ])}
            className={'gate ' + (shut ? 'red' : '')}
            aria-hidden
          >
            {shut ? <Minus /> : <Check />}
          </div>
        );
      })}
    </>
  );
}
export function Board({
  index,
  state,
  fetching,
  retrieving,
  focusPath,
  onPick,
  moving,
}: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const chapter = chapters[index];
  const path = focusPath.length
    ? focusPath
    : hover === null || fetching || moving
      ? []
      : pathTo(index, state.here, state.moves, hover);
  return (
    <>
      <div className="painting">
        <picture>
          <source
            media="(orientation: portrait)"
            srcSet={
              '/crossing/' +
              chapter.map +
              '-phone.webp' +
              (attempt ? '?retry=' + attempt : '')
            }
          />
          <Image
            unoptimized
            loading="eager"
            width={1672}
            height={941}
            className="land"
            src={
              '/crossing/' +
              chapter.map +
              '.webp' +
              (attempt ? '?retry=' + attempt : '')
            }
            alt=""
            fetchPriority="high"
            onError={() => setError(true)}
          />
        </picture>
        <div className="light" />
        <div className="motes" aria-hidden>
          {Array.from({ length: 23 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 31) % 98) + '%',
                top: ((i * 19) % 90) + 7 + '%',
                animationDelay: -i * 1.32 + 's',
              }}
            />
          ))}
        </div>
        <fieldset className="trail" aria-label={chapter.place + ' paths'}>
          <Roads index={index} state={state} path={path} />
          {chapter.stops.map((s, i) => {
            const visited = state.seen.has(i) && i !== 0 && s.type !== 'finish';
            const destination = s.type === 'finish';
            const canFetch = state.canFetch(i);
            const nearby = state.canWalk(i);
            const here = i === state.here;
            const tag = visited
              ? 'visited'
              : s.type === 'clue'
                ? 'clue'
                : s.type === 'friend'
                  ? 'invite'
                  : s.type === 'food'
                    ? 'plus two moves'
                    : destination
                      ? 'destination'
                      : '';
            const distance = pathTo(index, state.here, state.moves, i).length;
            return (
              <button
                key={i}
                type="button"
                style={coordinates(chapter.at[i])}
                aria-disabled={moving}
                aria-label={
                  s.name +
                  (tag ? ', ' + tag : '') +
                  (here
                    ? ', here'
                    : fetching && canFetch
                      ? ', fetch'
                      : ', ' + distance + (distance === 1 ? ' move' : ' moves'))
                }
                className={[
                  'pin',
                  i === 0 ? 'hub' : s.type,
                  visited ? 'visited' : '',
                  here ? 'here' : '',
                  fetching
                    ? canFetch
                      ? 'pickup'
                      : 'dim'
                    : nearby
                      ? 'nearby'
                      : '',
                  destination && state.ready ? 'goal' : '',
                ].join(' ')}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHover(i);
                }}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => {
                  setHover(null);
                  onPick(i);
                }}
              >
                {!here && (
                  <span className="token">
                    {s.art ? (
                      <Image
                        unoptimized
                        loading="eager"
                        width={160}
                        height={160}
                        src={'/town/' + s.art + '.webp'}
                        alt=""
                      />
                    ) : i === 0 ? (
                      <PawPrint />
                    ) : index === 0 || index === 2 ? (
                      <Anchor />
                    ) : (
                      <Flag />
                    )}
                    {visited ? (
                      <b>
                        <Check />
                      </b>
                    ) : fetching && canFetch ? (
                      <b>
                        <PawPrint />
                      </b>
                    ) : s.type === 'clue' ? (
                      <b>!</b>
                    ) : s.type === 'food' ? (
                      <b>+2</b>
                    ) : null}
                  </span>
                )}
                <span className="sign">{here ? 'Maya & Mochi' : s.name}</span>
              </button>
            );
          })}
          {retrieving > 0 && (
            <div
              className="retrieving"
              style={
                {
                  ...coordinates(chapter.at[retrieving]),
                  '--x': chapter.at[state.here][0] + '%',
                  '--y': chapter.at[state.here][1] + '%',
                } as CSSProperties
              }
            >
              <PawPrint />
            </div>
          )}
          <div
            className={'pawn ' + (moving && !retrieving ? 'walking' : '')}
            style={coordinates(chapter.at[state.here])}
          >
            <span>
              <ChevronDown />
            </span>
            <Image
              unoptimized
              loading="eager"
              width={357}
              height={400}
              src="/crossing/pair.webp"
              alt="Maya and Mochi"
            />
            <Sparkles className="glint" key={state.here} />
          </div>
        </fieldset>
      </div>
      {error && (
        <button
          className="retry-map"
          onClick={() => {
            setError(false);
            retry((n) => n + 1);
          }}
        >
          Reload map
        </button>
      )}
    </>
  );
}
