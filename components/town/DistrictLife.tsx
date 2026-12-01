'use client';

import Image from 'next/image';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  connections,
  distance,
  nearestStop,
  nextItinerary,
  type Traffic,
} from '@/lib/town/ambient';
import { districtPaths, type Network, type Point } from '@/lib/town/paths';

type Ground = keyof (typeof districtPaths)[number];
type Actor =
  | 'maya-walk'
  | 'gardener'
  | 'baker'
  | 'sheep'
  | 'ferry'
  | 'ducks'
  | 'swallow'
  | 'sailboat'
  | 'train';
type CastMember = {
  actor: Actor;
  ground: Ground;
  home: Point;
  width: number;
  start?: number;
  role?: 'oven' | 'public-work';
};
type ActorProfile = {
  walk: string;
  frames: number;
  cadence: number;
  speed: number;
  idle?: string;
  idlePeriod?: number;
  interest: string;
  pause: Point;
  cellHeight?: number;
  aspect?: number;
  anchor?: number;
};

const profiles: Record<Actor, ActorProfile> = {
  'maya-walk': {
    walk: 'maya-walk',
    frames: 6,
    cadence: 0.78,
    speed: 1.7,
    idle: 'maya-pause',
    idlePeriod: 2.4,
    interest: 'green',
    pause: [2.1, 7],
  },
  gardener: {
    walk: 'gardener',
    frames: 4,
    cadence: 0.84,
    speed: 1.35,
    idle: 'gardener-tend',
    idlePeriod: 2,
    interest: 'garden',
    pause: [3.2, 10],
  },
  baker: {
    walk: 'baker',
    frames: 4,
    cadence: 0.76,
    speed: 1.65,
    idle: 'baker-unload',
    idlePeriod: 1.7,
    interest: 'market',
    pause: [2.8, 8],
  },
  sheep: {
    walk: 'sheep-walk',
    frames: 4,
    cadence: 0.72,
    speed: 0.77,
    idle: 'sheep',
    idlePeriod: 2.4,
    interest: 'grass',
    pause: [4.5, 14],
  },
  ducks: {
    anchor: 0.845,
    walk: 'ducks',
    frames: 4,
    cadence: 1.2,
    speed: 0.8,
    idle: 'ducks-forage',
    idlePeriod: 1.28,
    interest: 'willow',
    pause: [3, 9],
  },
  ferry: {
    walk: 'ferry',
    frames: 4,
    cadence: 1.6,
    speed: 1.15,
    interest: 'quay',
    pause: [3.5, 11],
  },
  swallow: {
    walk: 'swallow',
    frames: 4,
    cadence: 0.4,
    speed: 7,
    idle: 'swallow-perch',
    idlePeriod: 0.82,
    interest: 'perch',
    pause: [2.1, 7],
  },
  sailboat: {
    walk: 'sailboat',
    frames: 1,
    cadence: 1.8,
    speed: 1.18,
    interest: 'mooring',
    pause: [2, 7],
    cellHeight: 148,
    aspect: 138 / 148,
  },
  train: {
    walk: 'train',
    frames: 3,
    cadence: 0.51,
    speed: 2.9,
    interest: 'station',
    pause: [4, 13],
    aspect: 3,
    cellHeight: 64,
    anchor: 0.9375,
  },
};

const casts: readonly CastMember[][] = [
  [
    {
      actor: 'maya-walk',
      ground: 'people',
      start: 0,
      home: [39, 58],
      width: 4.2,
    },
    { actor: 'ferry', ground: 'water', start: 0, home: [68, 26], width: 5.3 },
    { actor: 'ducks', ground: 'water', start: 12, home: [14, 24], width: 3.3 },
    { actor: 'swallow', ground: 'sky', start: 0, home: [51, 32], width: 2.1 },
  ],
  [
    { actor: 'gardener', ground: 'people', start: 0, home: [45, 53], width: 4 },
    { actor: 'sheep', ground: 'pasture', start: 0, home: [80, 60], width: 3.8 },
    { actor: 'sheep', ground: 'pasture', start: 6, home: [86, 58], width: 2.8 },
    { actor: 'swallow', ground: 'sky', start: 0, home: [52, 27], width: 2 },
  ],
  [
    {
      actor: 'sailboat',
      ground: 'water',
      start: 0,
      home: [50, 24],
      width: 5.4,
    },
    { actor: 'baker', ground: 'people', start: 0, home: [45, 60], width: 3.7 },
    { actor: 'swallow', ground: 'sky', start: 0, home: [48, 26], width: 2.4 },
  ],
  [
    { actor: 'train', ground: 'rail', start: 0, home: [40, 27], width: 14 },
    {
      actor: 'maya-walk',
      ground: 'people',
      start: 0,
      home: [45, 58],
      width: 3.6,
    },
    { actor: 'gardener', ground: 'people', home: [24, 39], width: 3.1 },
  ],
];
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
  member: CastMember;
  network: Network;
  aspect: number;
  mirrored: boolean;
  still: boolean;
  id: string;
  traffic: Traffic;
  visits: Map<string, Memory>;
  activity: Activity;
  lane: number;
};

function between(min: number, max: number) {
  return min + (max - min) * Math.random();
}
function shortenCorners(points: Point[], aspect: number): Point[] {
  const rounded: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    for (const other of [a, c]) {
      const fraction = Math.min(
        0.18,
        0.38 / Math.max(0.01, distance(b, other, aspect)),
      );
      rounded.push([
        b[0] + (other[0] - b[0]) * fraction,
        b[1] + (other[1] - b[1]) * fraction,
      ]);
    }
  }
  rounded.push(points[points.length - 1]);
  return rounded;
}

const Traveller = memo(function Traveller({
  member,
  network,
  aspect,
  mirrored,
  still,
  id,
  traffic,
  visits,
  activity,
  lane,
}: ActorProps) {
  const root = useRef<HTMLDivElement>(null),
    turn = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null),
    strip = useRef<HTMLImageElement>(null);
  const currentActivity = useRef(activity);
  useLayoutEffect(() => {
    currentActivity.current = activity;
  }, [activity]);
  const { actor, width, start } = member;
  const home = start === undefined ? member.home : network.points[start];
  const profile = profiles[actor],
    cellHeight = profile.cellHeight ?? 100,
    cellAspect = profile.aspect ?? 1;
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
    const history = memory?.history.slice(-3) ?? [];
    let direction = memory?.facing ?? 1;
    // A person keeps to one side of the lane when passing a neighbor.
    const shift = member.ground === 'people' ? lane : 0;
    const shiftPoint = ([x, y]: Point): Point => [x + shift * 0.5, y + shift];
    const mapX = (x: number) => (mirrored ? 100 - x : x);
    const position = (p: Point) =>
      `translate3d(${mapX(p[0]) - mapX(homeX)}cqw,${p[1] - homeY}cqh,0)`;
    let resume = memory?.point;
    let itineraryNodes = [node];
    const initial = resume ?? shiftPoint(network.points[node]);
    let animations: Animation[] = [];
    let active = true;
    const put = (p: Point) => {
      element.style.transform = position(p);
      element.style.zIndex = String(
        actor === 'swallow' ? 91 : Math.round(p[1]) + 1,
      );
    };
    const face = (value: number) => {
      direction = value;
      facing.style.transform = `scaleX(${(mirrored ? -1 : 1) * value})`;
    };
    put(initial);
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
    if (profile.idle && !still) {
      alternative = new window.Image();
      alternative.fetchPriority = 'low';
      alternative.src = '/town/life/' + profile.idle + '.webp';
    }
    const paint = (file: string, frames: number) => {
      element.style.setProperty(
        '--foot-anchor',
        file === 'swallow-perch'
          ? '-73%'
          : -100 * (profile.anchor ?? 0.92) + '%',
      );
      const src = '/town/life/' + file + '.webp';
      if (painted.getAttribute('src') !== src) painted.src = src;
      painted.style.width = frames * 100 + '%';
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
      const cycles = Math.max(1, Math.round(seconds / period));
      const poses: Keyframe[] = [];
      if (actor === 'swallow' && mode === 'rest') {
        // Land, fold the wings, and stay perched until taking off.
        for (let i = 0; i < frames; i++)
          poses.push({
            offset: (Math.min(0.65, 0.65 / seconds) * i) / (frames - 1),
            transform: drawPose(i, frames),
            easing: 'step-end',
          });
      } else {
        let glide = 0;
        for (let step = 0; step < cycles * frames; step++) {
          let frame = step % frames;
          if (
            actor === 'swallow' &&
            step % frames === 0 &&
            glide === 0 &&
            Math.random() < 0.26
          )
            glide = frames * Math.floor(between(1, 3));
          if (glide > 0) {
            frame = 1;
            glide--;
          }
          if (backing) frame = (frames - frame) % frames;
          poses.push({
            offset: step / (cycles * frames),
            transform: drawPose(frame, frames),
            easing: 'step-end',
          });
        }
      }
      poses.push({ offset: 1, transform: poses[poses.length - 1].transform });
      motion(painted, poses, { duration: seconds * 1000, fill: 'forwards' });
    }
    function dwell(first = false) {
      if (!active) return;
      stop();
      const p = shiftPoint(network.points[node]);
      put(p);
      traffic.set(id, { network, destination: node });
      const place = network.stops[node] ?? '';
      const perched =
        actor !== 'swallow' || /perch|roof|tree|mast|branch|wire/i.test(place);
      const performing =
        !!(alternative?.complete && alternative.naturalWidth) && perched;
      element.dataset.activity = performing ? 'working' : 'waiting';
      element.dataset.place = place;
      const ms = first
        ? between(0.25, 2.8)
        : between(profile.pause[0], profile.pause[1]);
      const duration = actor === 'swallow' && !perched ? 0.12 : ms;
      paint(
        performing ? profile.idle! : profile.walk,
        performing ? 4 : profile.frames,
      );
      if (performing)
        animateFrames(
          4,
          duration,
          (profile.idlePeriod ?? 1.8) * between(0.85, 1.25),
          'rest',
        );
      if (actor === 'ferry' || actor === 'sailboat' || actor === 'ducks') {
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
      resume = undefined;
      const path = shortenCorners(rawPath, aspect);
      const lengths = [0];
      for (let i = 1; i < path.length; i++)
        lengths.push(lengths[i - 1] + distance(path[i - 1], path[i], aspect));
      const total = lengths[lengths.length - 1];
      const speed = profile.speed * between(0.81, 1.22);
      const seconds = Math.max(0.45, total / speed);
      element.dataset.activity = 'traveling';
      element.dataset.place = network.stops[trip.destination];
      paint(profile.walk, profile.frames);
      const frames = path.map((p, i) => ({
        offset: lengths[i] / total,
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
      const depths = path.map((p, i) => ({
        offset: lengths[i] / total,
        zIndex: actor === 'swallow' ? 91 : Math.round(p[1]) + 1,
        easing: 'step-end',
      }));
      motion(element, depths, { duration: seconds * 1000, fill: 'forwards' });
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
            offset: lengths[i] / total,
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
        profile.frames,
        seconds,
        period,
        'move',
        actor === 'train' && path.at(-1)![0] < path[0][0],
      );
      if (actor === 'swallow' || actor === 'sailboat') {
        const angle = actor === 'swallow' ? between(3, 9) : between(2, 4);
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
        face(direction);
        dwell();
      };
    }
    if (still) {
      const posed =
        actor === 'sheep' ||
        (actor === 'swallow' &&
          /perch|roof|tree|mast|branch|wire/i.test(network.stops[node] ?? ''));
      paint(posed ? profile.idle! : profile.walk, posed ? 4 : profile.frames);
      if (posed && actor === 'swallow')
        painted.style.transform = drawPose(3, 4);
      element.dataset.activity = 'still';
    } else {
      document.addEventListener('visibilitychange', sync);
      if (!resume && (actor === 'train' || Math.random() < 0.25)) dwell(true);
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
    profile,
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
      data-resident={id}
      aria-hidden="true"
      style={{
        left: (mirrored ? 100 - homeX : homeX) + '%',
        top: homeY + '%',
        width: width + '%',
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
              <Image
                ref={strip}
                unoptimized
                loading="eager"
                src={'/town/life/' + profile.walk + '.webp'}
                width={Math.round(profile.frames * cellHeight * cellAspect)}
                height={cellHeight}
                alt=""
                draggable={false}
                style={{ width: profile.frames * 100 + '%' }}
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

export function DistrictLife({
  terrain,
  districtId,
  aspect,
  mirrored,
  still,
  bakeryDoor,
  gathering,
  works,
  networkWork,
}: {
  terrain: number;
  districtId: number;
  aspect: number;
  mirrored: boolean;
  still: boolean;
  bakeryDoor?: Point;
  gathering: boolean;
  works: number;
  networkWork: 'canal' | 'guild' | 'ferry' | null;
}) {
  const [traffic] = useState<Traffic>(() => new Map());
  const [visits] = useState(() => new Map<string, Memory>());
  const cast: CastMember[] = [...casts[terrain]];
  if (bakeryDoor)
    cast.push({
      actor: 'baker',
      ground: 'people',
      role: 'oven',
      home: bakeryDoor,
      width: 3.5,
    });
  if ((networkWork || gathering || works >= 3) && cast.length < 6)
    cast.push({
      actor:
        networkWork === 'guild' || networkWork === 'ferry'
          ? 'baker'
          : networkWork === 'canal'
            ? 'gardener'
            : terrain === 1
              ? 'maya-walk'
              : 'gardener',
      ground: 'people',
      role: 'public-work',
      home: [55, 61],
      width: 3.4,
    });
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
      {cast.map((member, i) => {
        const id = `${districtId}:${member.role ?? i}`;
        const lane =
          member.role === 'oven'
            ? 0.7
            : member.role === 'public-work'
              ? -0.7
              : ((i % 3) - 1) * 0.57;
        return (
          <Traveller
            key={id}
            member={member}
            network={districtPaths[terrain][member.ground]}
            aspect={aspect}
            mirrored={mirrored}
            still={still}
            id={id}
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
            lane={lane}
          />
        );
      })}
    </>
  );
}
