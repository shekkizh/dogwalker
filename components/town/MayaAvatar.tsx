'use client';

import { POSITION_PREFIX, wasReset } from '@/lib/town/save-keys';
import {
  lazy,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { SpriteImage } from './SpriteImage';
import { mayaAndMochi } from '@/lib/town/hero-character';
import { spawnCharacter, type Sprite } from '@/lib/town/sprites';
import { PawPrint } from 'lucide-react';
import type { Point } from '@/lib/town/paths';
import { heroFootpaths } from '@/lib/town/hero-spots';
import { KEEPSAKES, type KeepsakeId } from '@/lib/town/maya-journal';
import {
  heroTravelMs,
  planHeroRoute,
  sampleHeroRoute,
  type HeroActivity,
  type HeroCommand,
  type HeroRoute,
} from '@/lib/town/hero-route';
import './hero.css';

type Phase = 'idle' | 'walking' | 'working';
interface Pose {
  phase: Phase;
  activity: HeroActivity | 'rest';
  label: string;
}
const resting: Pose = {
  phase: 'idle',
  activity: 'rest',
  label: 'Maya & Mochi',
};
const actions: Record<
  Exclude<HeroActivity, 'walk'>,
  { duration: number; title: string }
> = {
  harvest: {
    duration: 740,
    title: 'Harvesting',
  },
  pick: {
    duration: 740,
    title: 'Picking apples',
  },
  bake: {
    duration: 820,
    title: 'Baking',
  },
  deliver: {
    duration: 720,
    title: 'Delivering',
  },
  build: {
    duration: 860,
    title: 'Building',
  },
  celebrate: {
    duration: 840,
    title: 'Celebrating',
  },
  sniff: {
    duration: 880,
    title: 'Mochi is sniffing',
  },
  milk: {
    duration: 780,
    title: 'Milking',
  },
  churn: {
    duration: 810,
    title: 'Making cheese',
  },
};
const keepsakeColors = {
  wheat: '#e6bd52',
  leaf: '#82bd60',
  bell: '#cc8060',
  wheel: '#7fadd7',
  lantern: '#ec8467',
  compass: '#c4aa67',
} satisfies Record<KeepsakeId, string>;

function CharmMark({ size }: { size: number }) {
  return <PawPrint size={size} aria-hidden="true" />;
}

const KeepsakeEmblem = lazy(() =>
  import('./KeepsakeEmblem').catch(() => ({ default: CharmMark })),
);

function WornCharm({ kind, size }: { kind: KeepsakeId; size: number }) {
  return (
    <Suspense fallback={<CharmMark size={size} />}>
      <KeepsakeEmblem kind={kind} size={size} />
    </Suspense>
  );
}
const memoryKey = (district: number, generation: number, terrain: number) =>
  `${POSITION_PREFIX}${generation}:${district}:${terrain}`;

/** Vary Mochi's glances and Maya's pats while keeping their feet at rest. */
function animateRest(sprite: HTMLImageElement, frameCount: number) {
  let animation: Animation;
  let disposed = false;
  function play() {
    if (disposed) return;
    const pause = 0.13 + Math.random() * 0.26;
    const glance = Math.random() < 0.42;
    const frames = glance ? [0, 3, 2, 3, 0] : [0, 1, 2, 1, 0];
    const offsets = [0, pause, pause + 0.13, pause + 0.36, pause + 0.52];
    animation = sprite.animate(
      frames.map((frame, i) => ({
        transform: `translateX(-${(frame * 100) / frameCount}%)`,
        easing: 'steps(1, end)',
        offset: offsets[i],
      })),
      { duration: 2700 + Math.random() * 2500 },
    );
    animation.onfinish = play;
    if (document.hidden) animation.pause();
  }
  function visibility() {
    if (document.hidden) animation.pause();
    else animation.play();
  }
  play();
  document.addEventListener('visibilitychange', visibility);
  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', visibility);
    animation.cancel();
  };
}

interface Journey {
  id: number;
  route: HeroRoute;
  travel: number;
  elapsed: number;
  workElapsed: number;
  arrived: boolean;
  finished: boolean;
}

export interface MayaAvatarProps {
  districtId: number;
  terrain: number;
  aspect: number;
  mirrored: boolean;
  reducedMotion: boolean;
  command: HeroCommand | null;
  onArrive: (id: number) => void;
  onComplete: (id: number) => void;
  onPosition?: (point: Point) => void;
  keepsake?: string | null;
  generation?: number;
  mayor?: boolean;
  shiftJob?: {
    title: string;
    activity: Exclude<HeroActivity, 'walk'>;
    held: boolean;
  };
  shiftSite?: Point;
}

function Character({
  definition,
  districtId,
  generation = 0,
  terrain,
  aspect,
  mirrored,
  reducedMotion,
  command,
  onArrive,
  onComplete,
  onPosition,
  keepsake,
  mayor,
  shiftJob,
  shiftSite,
}: MayaAvatarProps & { definition: typeof mayaAndMochi }) {
  const network = heroFootpaths[terrain];
  const home = network.points[0];
  const element = useRef<HTMLElement>(null);
  const sprite = useRef<HTMLImageElement>(null);
  const ground = useRef<Point>(home);
  const direction = useRef(1);
  const journey = useRef<Journey | null>(null);
  const [pose, setPose] = useState<Pose>(resting);
  const [failedFilm, setFailedFilm] = useState<{
    id: number | null;
    film: Sprite;
  } | null>(null);
  const latest = useRef({
    command,
    onArrive,
    onComplete,
    onPosition,
    reducedMotion,
  });
  const commandId = command?.district === districtId ? command.id : null;
  const assigned = !!shiftJob;
  const duty = pose.phase === 'idle' ? shiftJob : undefined;
  const key = memoryKey(districtId, generation, terrain);

  useLayoutEffect(() => {
    const walking = new window.Image();
    walking.src = definition.poses.walk.src;
  }, [definition]);

  useLayoutEffect(() => {
    if (pose.phase === 'idle' && !assigned && !reducedMotion && sprite.current)
      return animateRest(sprite.current, definition.poses.rest.frames);
  }, [pose.phase, assigned, reducedMotion, definition]);

  useLayoutEffect(() => {
    latest.current = {
      command,
      onArrive,
      onComplete,
      onPosition,
      reducedMotion,
    };
  }, [command, onArrive, onComplete, onPosition, reducedMotion]);

  useLayoutEffect(() => {
    let point = home;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (
        Array.isArray(saved) &&
        saved.length === 2 &&
        saved.every(
          (n) =>
            typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100,
        )
      )
        point = [saved[0], saved[1]];
    } catch {
      /* Storage may be unavailable. Commands still operate from the live position. */
    }
    ground.current = point;
    const actor = element.current;
    if (actor) place(actor, point, direction.current, mirrored);
    latest.current.onPosition?.(point);
    const save = () => {
      try {
        if (!wasReset(localStorage, generation))
          localStorage.setItem(key, JSON.stringify(ground.current));
      } catch {
        /* Keep the in-memory position. */
      }
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [key, home, mirrored, generation]);

  useLayoutEffect(() => {
    if (commandId === null && shiftSite && element.current) {
      ground.current = shiftSite;
      place(element.current, shiftSite, direction.current, mirrored);
    }
  }, [commandId, shiftSite, mirrored]);

  useLayoutEffect(() => {
    const actor = element.current;
    const request = latest.current.command;
    if (!actor || commandId === null || !request) {
      journey.current = null;
      setPose(resting);
      return;
    }
    let job = journey.current;
    if (!job || job.id !== commandId) {
      const route = planHeroRoute(
        network,
        ground.current,
        request.point,
        aspect,
        request.activity !== 'walk' || request.atSite,
      );
      job = {
        id: commandId,
        route,
        travel: heroTravelMs(route),
        elapsed: 0,
        workElapsed: 0,
        arrived: false,
        finished: false,
      };
      journey.current = job;
    }
    const run = job;
    if (run.finished) return;
    const task = request.activity === 'walk' ? null : actions[request.activity];
    const destination = run.route.points[run.route.points.length - 1];
    if (task) {
      const preload = new window.Image();
      preload.src = definition.poses[request.activity].src;
    }
    const walking: Pose = {
      phase: 'walking',
      activity: 'walk',
      label: 'walking',
    };
    const working: Pose = {
      phase: 'working',
      activity: request.activity,
      label: task?.title ?? request.label,
    };
    setPose(run.arrived ? working : walking);
    let last = performance.now(),
      nextNotify = 0;
    let frame: number | null = null;
    let disposed = false;
    function position(p: Point, facing: number, force = false) {
      ground.current = p;
      if (facing) direction.current = facing;
      place(actor!, p, direction.current, mirrored);
      const stamp = performance.now();
      if (force || stamp >= nextNotify) {
        latest.current.onPosition?.(p);
        nextNotify = stamp + 66;
      }
    }
    const finish = () => {
      if (disposed || run.finished) return;
      run.finished = true;
      try {
        if (!wasReset(localStorage, generation))
          localStorage.setItem(key, JSON.stringify(ground.current));
      } catch {
        /* May be private browsing. */
      }
      setPose(resting);
      latest.current.onComplete(run.id);
    };
    function update(stamp: number) {
      frame = null;
      if (disposed || document.hidden || run.finished) return;
      const dt = Math.max(0, stamp - last);
      last = stamp;
      if (!run.arrived) {
        run.elapsed += dt;
        const part =
          latest.current.reducedMotion || run.travel === 0
            ? 1
            : Math.min(1, run.elapsed / run.travel);
        const sample = sampleHeroRoute(run.route, part);
        position(
          part === 1 ? destination : sample.point,
          sample.facing,
          part === 1,
        );
        if (part === 1) {
          run.arrived = true;
          if (task) setPose(working);
          latest.current.onArrive(run.id);
          if (!task) {
            finish();
            return;
          }
        }
      } else {
        run.workElapsed += dt;
        const duration = latest.current.reducedMotion ? 140 : task!.duration;
        if (run.workElapsed >= duration) {
          finish();
          return;
        }
      }
      if (!disposed && !run.finished) frame = requestAnimationFrame(update);
    }
    function sync() {
      if (frame != null) cancelAnimationFrame(frame);
      frame = null;
      last = performance.now();
      if (!document.hidden && !run.finished && !disposed)
        frame = requestAnimationFrame(update);
    }
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      disposed = true;
      if (frame != null) cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [commandId, aspect, mirrored, network, key, generation, definition]);

  const task =
    pose.activity !== 'rest' && pose.activity !== 'walk'
      ? actions[pose.activity]
      : null;
  const activity = duty && !duty.held ? duty.activity : pose.activity;
  const preferred = definition.poses[activity];
  const missing = failedFilm?.film === preferred && failedFilm.id === commandId;
  const film = missing ? definition.poses.rest : preferred;
  const charmId =
    keepsake && Object.hasOwn(keepsakeColors, keepsake)
      ? (keepsake as KeepsakeId)
      : null;
  const charmName = charmId ? KEEPSAKES[charmId].name : null;
  const style = {
    '--hero-frames': film.frames,
    '--hero-cadence': task ? `${task.duration}ms` : '0.62s',
    '--hero-accent': charmId ? keepsakeColors[charmId] : '#e5c783',
  } as CSSProperties;
  return (
    <figure
      ref={element}
      className="wb-hero"
      data-actor={definition.id}
      data-phase={pose.phase}
      data-activity={activity}
      data-shift={duty ? (duty.held ? 'held' : 'working') : undefined}
      data-still={reducedMotion || undefined}
      data-keepsake={keepsake ?? undefined}
      style={style}
      aria-label={`${mayor ? 'Mayor Maya' : 'Maya'} and Mochi, ${shiftJob?.title ?? (pose.phase === 'idle' ? 'resting' : pose.label)}${duty?.held ? ', waiting for the weather to clear' : ''}${charmName ? ', wearing ' + charmName : ''}`}
    >
      <div className="wb-hero-figure">
        <span className="wb-hero-shadow" />
        <div className="wb-hero-face">
          <div className="wb-hero-frame">
            <SpriteImage
              data-missing-pose={missing || undefined}
              ref={sprite}
              loading="eager"
              sprite={film}
              key={film.src}
              onError={() => {
                if (film !== definition.poses.rest)
                  setFailedFilm({ id: commandId, film: preferred });
              }}
            />
          </div>
          {charmId && (
            <span className="wb-hero-charm" title={charmName ?? undefined}>
              <WornCharm kind={charmId} size={9} />
            </span>
          )}
        </div>
        <span className="wb-hero-name">
          {charmId && <WornCharm kind={charmId} size={11} />}
          {mayor ? 'Mayor Maya' : 'Maya'} &amp; Mochi
        </span>
        {(pose.phase === 'working' || duty) && (
          <span className="wb-hero-task">
            {duty ? (duty.held ? 'Weather hold' : duty.title) : pose.label}
          </span>
        )}
      </div>
    </figure>
  );
}

function place(
  actor: HTMLElement,
  point: Point,
  facing: number,
  mirrored: boolean,
) {
  const x = mirrored ? 100 - point[0] : point[0];
  actor.style.transform = `translate3d(${x}cqw, ${point[1]}cqh, 0)`;
  actor.style.setProperty(
    '--hero-facing',
    String(facing * (mirrored ? -1 : 1)),
  );
  actor.style.setProperty('--hero-depth', String(Math.round(point[1]) + 3));
  actor.dataset.x = point[0].toFixed(3);
  actor.dataset.y = point[1].toFixed(3);
}

export function MayaAvatar(props: MayaAvatarProps) {
  const { key, ...player } = spawnCharacter(
    mayaAndMochi,
    `${props.generation ?? 0}:${props.districtId}:${props.terrain}`,
    props,
  );
  return <Character key={key} {...player} />;
}
