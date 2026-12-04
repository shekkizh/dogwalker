'use client';

import { SpriteImage } from './SpriteImage';
import type { Sprite } from '@/lib/town/sprites';
import {
  spawnDistrictCast,
  type AmbientActor,
  type DistrictCastOptions,
} from '@/lib/town/ambient-cast';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  connections,
  distance,
  nearestStop,
  nextItinerary,
  type Traffic,
} from '@/lib/town/ambient';
import type { Point } from '@/lib/town/paths';
import { betweenPoints, birdCourse } from '@/lib/town/bird-motion';

const water: Point[][] = [
  [
    [13, 23],
    [28, 19],
    [76, 27],
    [84, 28],
  ],
  [
    [11, 53],
    [12, 62],
    [15, 76],
    [18, 85],
  ],
  [
    [38, 17],
    [60, 20],
    [73, 13],
    [92, 23],
  ],
  [],
];

type Memory = {
  node: number;
  history: number[];
  facing: number;
  point?: Point;
};
type Activity = { gathering: boolean; works: number; destination: string };
type ActorProps = {
  member: AmbientActor;
  aspect: number;
  mirrored: boolean;
  still: boolean;
  traffic: Traffic;
  visits: Map<string, Memory>;
  activity: Activity;
};

function between(min: number, max: number) {
  return min + (max - min) * Math.random();
}
function shortenCorners(
  points: Point[],
  aspect: number,
  flying: boolean,
): Point[] {
  const rounded: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const corners = [a, c].map((other): Point => {
      const fraction = flying
        ? 0.38
        : Math.min(0.18, 0.38 / Math.max(0.01, distance(b, other, aspect)));
      return [
        b[0] + (other[0] - b[0]) * fraction,
        b[1] + (other[1] - b[1]) * fraction,
      ];
    });
    rounded.push(corners[0]);
    // A swallow rounds a bend with its wings banked, above the road network.
    if (flying) {
      for (const t of [0.25, 0.5, 0.75]) {
        const u = 1 - t;
        rounded.push([
          u * u * corners[0][0] + 2 * u * t * b[0] + t * t * corners[1][0],
          u * u * corners[0][1] + 2 * u * t * b[1] + t * t * corners[1][1],
        ]);
      }
    }
    rounded.push(corners[1]);
  }
  rounded.push(points[points.length - 1]);
  return rounded;
}

const Traveller = memo(function Traveller({
  member,
  aspect,
  mirrored,
  still,
  traffic,
  visits,
  activity,
}: ActorProps) {
  const root = useRef<HTMLDivElement>(null),
    turn = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null),
    strip = useRef<HTMLImageElement>(null);
  const currentActivity = useRef(activity);
  useLayoutEffect(() => {
    currentActivity.current = activity;
  }, [activity]);
  const { definition, width, start, lane, network, key: id } = member;
  const { id: actor, movement: profile, poses } = definition;
  const flying = member.ground === 'sky' || member.ground === 'fieldFlight';
  const bird =
    flying || actor === 'ducks' || actor === 'swan' || actor === 'pheasant';
  const home = member.home;
  const cellAspect = poses.walk.frameWidth / poses.walk.frameHeight;
  const homeX = home[0],
    homeY = home[1];
  useEffect(() => {
    const element = root.current!,
      facing = turn.current!,
      painted = strip.current!,
      lean = body.current!;
    if (!network.points.length) return;
    const neighbors = connections(network);
    const memory = visits.get(id);
    let node =
      memory?.node ?? start ?? nearestStop(network, [homeX, homeY], aspect);
    if (still && flying)
      node = nearestStop(network, memory?.point ?? [homeX, homeY], aspect);
    const history = memory?.history.slice(-3) ?? [];
    let direction = memory?.facing ?? 1;
    // A person keeps to one side of the lane when passing a neighbor.
    const shift = member.ground === 'people' ? lane : 0;
    const shiftPoint = ([x, y]: Point): Point => [x + shift * 0.5, y + shift];
    const mapX = (x: number) => (mirrored ? 100 - x : x);
    const position = (p: Point) =>
      `translate3d(${mapX(p[0]) - mapX(homeX)}cqw,${p[1] - homeY}cqh,0)`;
    let resume = still && flying ? undefined : memory?.point;
    let itineraryNodes = [node];
    let resting = resume ?? shiftPoint(network.points[node]);
    if (bird && !still && !memory) {
      // First sighting starts partway along a local lane, in the opening view.
      const adjacent = neighbors.get(node)!;
      const next = adjacent[Math.floor(Math.random() * adjacent.length)];
      resting = betweenPoints(
        resting,
        network.points[next],
        between(0.04, 0.29),
      );
    }
    let animations: Animation[] = [];
    let active = true;
    const put = (p: Point) => {
      element.style.transform = position(p);
      element.style.zIndex = String(flying ? 91 : Math.round(p[1]) + 1);
    };
    const face = (value: number) => {
      direction = value;
      facing.style.transform = `scaleX(${(mirrored ? -1 : 1) * value})`;
    };
    put(resting);
    face(direction);
    const stop = () => {
      for (const a of animations) {
        a.onfinish = null;
        a.cancel();
      }
      animations = [];
    };
    const sync = () => {
      for (const a of animations) {
        if (document.hidden) a.pause();
        else a.play();
      }
    };
    const motion = (
      target: HTMLElement,
      keys: Keyframe[],
      settings: KeyframeAnimationOptions,
    ) => {
      const a = target.animate(keys, settings);
      animations.push(a);
      if (document.hidden) a.pause();
      return a;
    };
    // Decode the alternate pose while approaching a stop. A slow connection
    // keeps the upright pose until the complete work strip is available.
    let alternative: HTMLImageElement | null = null;
    if (poses.idle && poses.idle.src !== poses.walk.src && !still) {
      alternative = new window.Image();
      alternative.fetchPriority = 'low';
      alternative.src = poses.idle.src;
    }
    const paint = (sheet: Sprite) => {
      element.style.setProperty(
        '--foot-anchor',
        -100 *
          ((sheet === poses.idle ? profile.idleAnchor : undefined) ??
            profile.anchor ??
            0.92) +
          '%',
      );
      if (painted.getAttribute('src') !== sheet.src) painted.src = sheet.src;
      painted.parentElement!.style.aspectRatio = String(
        sheet.frameWidth / sheet.frameHeight,
      );
      painted.style.width = sheet.frames * 100 + '%';
      painted.style.transform = 'translateX(0)';
    };
    const drawPose = (frame: number, frames: number) =>
      `translateX(${(-frame * 100) / frames}%)`;
    function animateFrames(
      frames: number,
      seconds: number,
      period: number,
      mode: 'move' | 'rest',
      backing = false,
    ) {
      if (frames === 1) return;
      const cycle = mode === 'rest' ? profile.restCycle : profile.walkCycle;
      const cycleLength = cycle?.length ?? frames;
      const cycles = Math.max(1, Math.round(seconds / period));
      const keyframes: Keyframe[] = [];
      if (flying && mode === 'rest') {
        // Land, fold the wings, and stay perched until taking off.
        for (let i = 0; i < frames; i++)
          keyframes.push({
            offset: (Math.min(0.65, 0.65 / seconds) * i) / (frames - 1),
            transform: drawPose(i, frames),
            easing: 'step-end',
          });
      } else {
        let glide = 0;
        let lastGlide = -cycleLength;
        const phase =
          bird && mode === 'move' ? Math.floor(between(0, cycleLength)) : 0;
        for (let step = 0; step < cycles * cycleLength; step++) {
          const index = (step + phase) % cycleLength;
          let frame = cycle?.[index] ?? index;
          if (
            flying &&
            step % cycleLength === 0 &&
            step >= lastGlide + 3 * cycleLength &&
            step < (cycles - 2) * cycleLength &&
            Math.random() < (actor === 'gull' ? 0.65 : 0.3)
          )
            glide = actor === 'gull' ? 2 * cycleLength : cycleLength;
          if (glide > 0) {
            frame = 1;
            glide--;
            lastGlide = step;
          }
          if (backing) frame = (frames - frame) % frames;
          keyframes.push({
            offset: step / (cycles * cycleLength),
            transform: drawPose(frame, frames),
            easing: 'step-end',
          });
        }
      }
      keyframes.push({
        offset: 1,
        transform: keyframes[keyframes.length - 1].transform,
      });
      motion(painted, keyframes, {
        duration: seconds * 1000,
        fill: 'forwards',
      });
    }
    function dwell(first = false) {
      if (!active) return;
      stop();
      const p = resting;
      put(p);
      traffic.set(id, { network, destination: node });
      const place = network.stops[node] ?? '';
      const perched =
        !flying || /perch|roof|tree|mast|branch|wire/i.test(place);
      const performing =
        (poses.idle?.src === poses.walk.src ||
          !!(alternative?.complete && alternative.naturalWidth)) &&
        perched;
      element.dataset.activity = performing ? 'working' : 'waiting';
      element.dataset.place = place;
      const ms = first
        ? between(0.25, 2.8)
        : between(profile.pause[0], profile.pause[1]);
      const duration = flying && !perched ? 0.12 : ms;
      const sheet = performing && poses.idle ? poses.idle : poses.walk;
      paint(sheet);
      if (performing)
        animateFrames(
          sheet.frames,
          duration,
          (profile.idlePeriod ?? 1.8) * between(0.85, 1.25),
          'rest',
        );
      if (member.ground === 'water') {
        motion(
          lean,
          [
            { transform: 'rotate(-1deg)' },
            { transform: 'rotate(1.5deg)' },
            { transform: 'rotate(-1deg)' },
          ],
          { duration: between(2200, 3600), iterations: Infinity },
        );
      }
      const timer = motion(
        element,
        [{ transform: position(p) }, { transform: position(p) }],
        { duration: duration * 1000 },
      );
      timer.onfinish = depart;
    }
    function depart() {
      if (!active) return;
      const state = currentActivity.current;
      const interests =
        state.gathering && member.ground === 'people' && Math.random() < 0.42
          ? 'green'
          : state.works && member.ground === 'people' && Math.random() < 0.3
            ? state.destination
            : profile.interest;
      const trip = nextItinerary(
        network,
        neighbors,
        node,
        history,
        traffic,
        id,
        interests,
        aspect,
        Math.random,
      );
      if (!trip) {
        dwell();
        return;
      }
      stop();
      history.push(node);
      if (history.length > 3) history.shift();
      traffic.set(id, { network, destination: trip.destination });
      itineraryNodes = trip.nodes;
      const rawPath = trip.nodes.map((n) => shiftPoint(network.points[n]));
      if (resume && distance(resume, rawPath[0], aspect) > 0.02)
        rawPath.unshift(resume);
      else if (bird) rawPath[0] = resting;
      resume = undefined;
      const rounded = shortenCorners(rawPath, aspect, flying);
      const path = bird
        ? birdCourse(actor, rounded, aspect, Math.random)
        : rounded;
      const lengths = [0];
      for (let i = 1; i < path.length; i++)
        lengths.push(lengths[i - 1] + distance(path[i - 1], path[i], aspect));
      const total = lengths[lengths.length - 1];
      // The pace changes through a trip, independently of its shape and duration.
      const tempo = bird
        ? between(-1, 1) * (flying ? 0.44 : actor === 'pheasant' ? 0.62 : 0.22)
        : 0;
      const offsets = lengths.map((length) => {
        const t = length / total;
        return t + (tempo * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
      });
      const speed = profile.speed * between(0.81, 1.22);
      const seconds = Math.max(0.45, total / speed);
      element.dataset.activity = 'traveling';
      element.dataset.place = network.stops[trip.destination];
      paint(poses.walk);
      const frames = path.map((p, i) => ({
        offset: offsets[i],
        transform: position(p),
      }));
      // Depart and arrive below cruising speed without cutting corners.
      if (frames.length > 2) {
        Object.assign(frames[0], { easing: 'cubic-bezier(.34,.08,.75,.72)' });
        Object.assign(frames[frames.length - 2], {
          easing: 'cubic-bezier(.24,.36,.68,.97)',
        });
      } else
        Object.assign(frames[0], {
          easing:
            actor === 'train' ? 'ease-in-out' : 'cubic-bezier(.22,.13,.75,.9)',
        });
      const moving = motion(element, frames, {
        duration: seconds * 1000,
        fill: 'forwards',
      });
      if (!flying) {
        const depths = path.map((p, i) => ({
          offset: offsets[i],
          zIndex: Math.round(p[1]) + 1,
          easing: 'step-end',
        }));
        motion(element, depths, { duration: seconds * 1000, fill: 'forwards' });
      }
      const turns: Keyframe[] = [];
      for (let i = 0; i < path.length - 1; i++) {
        const dx = path[i + 1][0] - path[i][0];
        const next =
          actor === 'train'
            ? 1
            : Math.abs(dx) > 0.08
              ? Math.sign(dx)
              : direction;
        if (i === 0 || next !== direction)
          turns.push({
            offset: offsets[i],
            transform: `scaleX(${next * (mirrored ? -1 : 1)})`,
            easing: 'step-end',
          });
        direction = next;
      }
      turns.push({
        offset: 1,
        transform: `scaleX(${direction * (mirrored ? -1 : 1)})`,
      });
      motion(facing, turns, { duration: seconds * 1000, fill: 'forwards' });
      const period = (profile.cadence * profile.speed) / speed;
      animateFrames(
        poses.walk.frames,
        seconds,
        period,
        'move',
        actor === 'train' && path.at(-1)![0] < path[0][0],
      );
      if (flying) {
        const pitch = path.map((point, i) => {
          const next = path[Math.min(i + 1, path.length - 1)];
          const slope = Math.atan2(
            (next[1] - point[1]) / aspect,
            Math.abs(next[0] - point[0]),
          );
          const angle = Math.max(-22, Math.min(22, (slope * 180) / Math.PI));
          return {
            offset: offsets[i],
            transform: `rotate(${angle}deg)`,
          };
        });
        motion(lean, pitch, { duration: seconds * 1000, fill: 'forwards' });
      } else if (actor === 'sailboat') {
        const angle = between(2, 4);
        motion(
          lean,
          [
            { transform: 'rotate(0deg)' },
            { transform: `rotate(${angle}deg)` },
            { transform: `rotate(-${angle * 0.5}deg)` },
            { transform: 'rotate(0deg)' },
          ],
          { duration: between(1900, 4300), iterations: Infinity },
        );
      }
      moving.onfinish = () => {
        node = trip.destination;
        resting = path[path.length - 1];
        face(direction);
        dwell();
      };
    }
    if (still) {
      const posed =
        actor === 'sheep' ||
        (flying &&
          /perch|roof|tree|mast|branch|wire/i.test(network.stops[node] ?? ''));
      const sheet = posed && poses.idle ? poses.idle : poses.walk;
      paint(sheet);
      if (posed && flying)
        painted.style.transform = drawPose(sheet.frames - 1, sheet.frames);
      element.dataset.activity = 'still';
      element.dataset.place = network.stops[node] ?? '';
    } else {
      document.addEventListener('visibilitychange', sync);
      if (!resume && (actor === 'train' || (!flying && Math.random() < 0.25)))
        dwell(true);
      else depart();
    }
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', sync);
      let point: Point | undefined;
      const box = element.parentElement?.getBoundingClientRect();
      if (box?.width && box.height) {
        const pose = new DOMMatrixReadOnly(getComputedStyle(element).transform);
        point = [
          homeX + ((pose.m41 * 100) / box.width) * (mirrored ? -1 : 1),
          homeY + (pose.m42 * 100) / box.height,
        ];
        const last = point;
        node = itineraryNodes.reduce(
          (a, b) =>
            distance(shiftPoint(network.points[a]), last, aspect) <
            distance(shiftPoint(network.points[b]), last, aspect)
              ? a
              : b,
          node,
        );
        const facingNow = new DOMMatrixReadOnly(
          getComputedStyle(facing).transform,
        ).m11;
        if (facingNow) direction = Math.sign(facingNow) * (mirrored ? -1 : 1);
      }
      stop();
      traffic.delete(id);
      visits.delete(id);
      visits.set(id, { node, point, history, facing: direction });
      // Keep a little neighborhood continuity without retaining an entire atlas.
      if (visits.size > 80) visits.delete(visits.keys().next().value!);
    };
  }, [
    id,
    start,
    member.ground,
    actor,
    flying,
    bird,
    profile,
    poses,
    homeX,
    homeY,
    network,
    aspect,
    mirrored,
    still,
    visits,
    traffic,
    lane,
  ]);
  return (
    <div
      className="wb-traveller"
      ref={root}
      data-actor={actor}
      data-ground={member.ground}
      data-resident={id}
      aria-hidden="true"
      style={{
        left: (mirrored ? 100 - homeX : homeX) + '%',
        top: homeY + '%',
        width:
          typeof width === 'number'
            ? width + '%'
            : `calc(var(--town-person-cell) * ${member.personCellsWide ?? poses.walk.personCellsWide ?? 1})`,
      }}
    >
      <div
        style={{
          transform: `translate(-50%, var(--foot-anchor, -${(profile.anchor ?? 0.92) * 100}%))`,
        }}
      >
        <div ref={turn}>
          <div ref={body} className="wb-actor-body">
            <div className="wb-film-window" style={{ aspectRatio: cellAspect }}>
              <SpriteImage
                ref={strip}
                sprite={poses.walk}
                loading="eager"
                style={{ width: poses.walk.frames * 100 + '%' }}
              />
            </div>
            {actor === 'train' && (
              <span className="wb-train-steam">
                <i />
                <i />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export function DistrictLife(
  props: DistrictCastOptions & {
    aspect: number;
    mirrored: boolean;
    still: boolean;
  },
) {
  const { terrain, aspect, mirrored, still, gathering, works, networkWork } =
    props;
  const [traffic] = useState<Traffic>(() => new Map());
  const [visits] = useState(() => new Map<string, Memory>());
  const cast = spawnDistrictCast(props);
  return (
    <>
      <div className="wb-atmosphere" aria-hidden="true">
        {water[terrain].map(([x, y], i) => (
          <span
            key={i}
            className="wb-water-ring"
            style={{
              left: (mirrored ? 100 - x : x) + '%',
              top: y + '%',
              animationDelay: -i * 1.9 + 's',
            }}
          />
        ))}
      </div>
      {cast.map((member) => (
        <Traveller
          key={member.key}
          member={member}
          aspect={aspect}
          mirrored={mirrored}
          still={still}
          traffic={traffic}
          visits={visits}
          activity={{
            gathering,
            works: works + Number(!!networkWork),
            destination:
              networkWork === 'canal'
                ? 'garden'
                : networkWork === 'guild'
                  ? 'market'
                  : works % 2
                    ? 'market'
                    : 'station',
          }}
        />
      ))}
    </>
  );
}
