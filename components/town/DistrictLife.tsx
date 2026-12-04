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
import { districtNeighbor } from '@/lib/town/district-neighbors';
import { districtPaths, type Network, type Point } from '@/lib/town/paths';

type Ground = keyof (typeof districtPaths)[number];
type Actor =
  | 'gardener'
  | 'baker'
  | 'sheep'
  | 'ferry'
  | 'ducks'
  | 'swallow'
  | 'gull'
  | 'swan'
  | 'pheasant'
  | 'sailboat'
  | 'train';
type CastMember = {
  actor: Actor;
  ground: Ground;
  home: Point;
  width: number;
  start?: number;
  role?: 'oven' | 'public-work' | 'field-bird';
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
  idleAnchor?: number;
  walkCycle?: readonly number[];
  restCycle?: readonly number[];
};

const profiles: Record<Actor, ActorProfile> = {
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
    idleAnchor: 0.73,
    idlePeriod: 0.82,
    interest: 'perch',
    pause: [1.2, 2.7],
  },
  gull: {
    walk: 'harbor-gull',
    frames: 4,
    cadence: 0.68,
    speed: 6.0,
    idle: 'harbor-gull-perch',
    anchor: 0.9,
    idleAnchor: 0.9,
    interest: 'perch',
    pause: [1.4, 2.8],
  },
  swan: {
    walk: 'swan-family',
    frames: 4,
    cadence: 2.2,
    speed: 0.66,
    idle: 'swan-family',
    idlePeriod: 2.7,
    anchor: 0.84,
    interest: 'pool',
    pause: [1.5, 3.1],
  },
  pheasant: {
    walk: 'pheasant',
    frames: 4,
    cadence: 0.75,
    speed: 1.04,
    idle: 'pheasant',
    idlePeriod: 1.8,
    anchor: 0.92,
    interest: 'seeds',
    pause: [1.2, 2.9],
    walkCycle: [0, 3],
    restCycle: [0, 1, 2, 2, 1, 3],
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
    { actor: 'ferry', ground: 'water', start: 0, home: [68, 26], width: 5.3 },
    { actor: 'ducks', ground: 'water', start: 12, home: [14, 24], width: 3.3 },
    { actor: 'swallow', ground: 'sky', start: 0, home: [51, 32], width: 2.1 },
    {
      actor: 'swan',
      ground: 'water',
      start: 24,
      home: [84.6, 26.7],
      width: 4.65,
    },
    {
      actor: 'pheasant',
      ground: 'pasture',
      start: 0,
      home: [70.9, 75.6],
      width: 2.65,
    },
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
    { actor: 'gull', ground: 'sky', start: 0, home: [48, 26], width: 2.1 },
  ],
  [
    { actor: 'train', ground: 'rail', start: 0, home: [40, 27], width: 14 },
    { actor: 'gardener', ground: 'people', home: [24, 39], width: 3.1 },
    { actor: 'swallow', ground: 'sky', start: 0, home: [45, 15], width: 1.8 },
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
  const flying = member.ground === 'sky' || member.ground === 'fieldFlight';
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
    const initial = resume ?? shiftPoint(network.points[node]);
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
    if (profile.idle && profile.idle !== profile.walk && !still) {
      alternative = new window.Image();
      alternative.fetchPriority = 'low';
      alternative.src = '/town/life/' + profile.idle + '.webp';
    }
    const paint = (file: string, frames: number) => {
      element.style.setProperty(
        '--foot-anchor',
        -100 *
          ((file === profile.idle ? profile.idleAnchor : undefined) ??
            profile.anchor ??
            0.92) +
          '%',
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
      const cycle = mode === 'rest' ? profile.restCycle : profile.walkCycle;
      const cycleLength = cycle?.length ?? frames;
      const cycles = Math.max(1, Math.round(seconds / period));
      const poses: Keyframe[] = [];
      if (flying && mode === 'rest') {
        // Land, fold the wings, and stay perched until taking off.
        for (let i = 0; i < frames; i++)
          poses.push({
            offset: (Math.min(0.65, 0.65 / seconds) * i) / (frames - 1),
            transform: drawPose(i, frames),
            easing: 'step-end',
          });
      } else {
        let glide = 0;
        let lastGlide = -cycleLength;
        for (let step = 0; step < cycles * cycleLength; step++) {
          let frame = cycle?.[step % cycleLength] ?? step % cycleLength;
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
          poses.push({
            offset: step / (cycles * cycleLength),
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
        !flying || /perch|roof|tree|mast|branch|wire/i.test(place);
      const performing =
        (profile.idle === profile.walk ||
          !!(alternative?.complete && alternative.naturalWidth)) &&
        perched;
      element.dataset.activity = performing ? 'working' : 'waiting';
      element.dataset.place = place;
      const ms = first
        ? between(0.25, 2.8)
        : between(profile.pause[0], profile.pause[1]);
      const duration = flying && !perched ? 0.12 : ms;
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
      resume = undefined;
      const path = shortenCorners(rawPath, aspect, flying);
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
      if (!flying) {
        const depths = path.map((p, i) => ({
          offset: lengths[i] / total,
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
      if (flying) {
        const pitch = path.map((point, i) => {
          const next = path[Math.min(i + 1, path.length - 1)];
          const slope = Math.atan2(
            (next[1] - point[1]) / aspect,
            Math.abs(next[0] - point[0]),
          );
          const angle = Math.max(-22, Math.min(22, (slope * 180) / Math.PI));
          return {
            offset: lengths[i] / total,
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
        face(direction);
        dwell();
      };
    }
    if (still) {
      const posed =
        actor === 'sheep' ||
        (flying &&
          /perch|roof|tree|mast|branch|wire/i.test(network.stops[node] ?? ''));
      paint(posed ? profile.idle! : profile.walk, posed ? 4 : profile.frames);
      if (posed && flying) painted.style.transform = drawPose(3, 4);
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
      data-ground={member.ground}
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
  const hometownWorker =
    (terrain === 2 || terrain === 3) && districtNeighbor(districtId);
  if (bakeryDoor)
    cast.push({
      actor: 'baker',
      ground: 'people',
      role: 'oven',
      home: bakeryDoor,
      width: 3.5,
    });
  if (networkWork || gathering || works >= 3)
    cast.push({
      actor:
        !bakeryDoor && (networkWork === 'guild' || networkWork === 'ferry')
          ? 'baker'
          : 'gardener',
      ground: 'people',
      role: 'public-work',
      home: [55, 61],
      width: 3.4,
    });
  cast.push({
    actor: terrain === 2 ? 'gull' : 'swallow',
    ground: 'fieldFlight',
    role: 'field-bird',
    start: 0,
    home: districtPaths[terrain].fieldFlight.points[0],
    width: 2.65,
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
        // A commissioned worker takes the place of the same passerby. The
        // first two harbor and railway districts also have a hometown worker.
        if (
          !member.role &&
          member.ground === 'people' &&
          (hometownWorker ||
            cast.some((other) => other.role && other.actor === member.actor))
        )
          return null;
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
