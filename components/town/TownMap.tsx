'use client';

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import { uiSprite } from '@/lib/town/town-art-assets';
import { spawnAsset, type Sprite } from '@/lib/town/sprites';
import { SpriteImage } from './SpriteImage';
import { spawnResident } from '@/lib/town/characters';
import {
  buildingSprite,
  civicSprite,
  freightPlatform,
  gatheringSprites,
  serviceSprites,
  spawnPlot,
} from '@/lib/town/scenery';
import { Hammer, Landmark, Plus } from 'lucide-react';
import {
  BUILDINGS,
  GOODS,
  districtName,
  getGathering,
  GATHERINGS,
  REGIONAL_WORKS,
  currentCycleDuration,
  irrigationBonus,
  type Good,
  type Town,
} from '@/lib/town/town-state';
import { districtNeighbor } from '@/lib/town/district-neighbors';
import { mapResidents } from '@/lib/town/map-residents';
import { terrainArt, terrainSprite } from '@/lib/town/landscape';
import { getCommons, type CommonsChoice } from '@/lib/town/commons';
import { CommonsSite, PathLantern } from './CommonsSite';
import { DistrictLife } from './DistrictLife';
import type { getCrewBoard } from '@/lib/town/crew';
import { crewJobActivity, crewSiteTarget } from '@/lib/town/hero-jobs';
import { MayaAvatar } from './MayaAvatar';
import { TrailLandmark } from './TrailLandmark';
import {
  ResidentPortrait,
  ResidentFigure,
  RiverbendRoutine,
  TownArt,
} from './TownArt';
import {
  nearestWalkPoint,
  walkLaneStep,
  type HeroCommand,
} from '@/lib/town/hero-route';
import type { Point as GroundPoint } from '@/lib/town/paths';
import { heroFootpaths, heroSitePoint } from '@/lib/town/hero-spots';
import type { TrailSpot } from '@/lib/town/mochi-trail';
import './map.css';
import './crew-life.css';

const CrewLife = lazy(() => import('./CrewLife'));

const walkingKeys: Readonly<Record<string, GroundPoint>> = {
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

type Point = { x: number; y: number };
type Layout = {
  aspect: number;
  sites: readonly (readonly [number, number])[];
  civic: readonly [number, number];
  platform: readonly [number, number];
  works: readonly [number, number];
  gathering: readonly [number, number];
};
const landscapes: Layout[] = [
  {
    aspect: 1.5,
    sites: [
      [44, 50],
      [24, 46],
      [69, 50],
      [26, 68],
      [49, 72],
      [77, 70],
    ],
    civic: [42, 34],
    platform: [58, 37],
    works: [82, 57],
    gathering: [55.8, 67.4],
  },
  {
    aspect: 1672 / 941,
    sites: [
      [36, 45],
      [58, 36],
      [69, 53],
      [32, 65],
      [44, 85],
      [78, 74],
    ],
    civic: [35, 27],
    platform: [24, 41],
    works: [21, 73],
    gathering: [59, 72],
  },
  {
    aspect: 1752 / 897,
    sites: [
      [49, 55],
      [24, 51],
      [79, 55],
      [24, 81],
      [50, 86],
      [79, 86],
    ],
    civic: [40, 35],
    platform: [32, 39],
    works: [66, 45],
    gathering: [61, 71],
  },
  {
    aspect: 1672 / 941,
    sites: [
      [46, 51],
      [19, 51],
      [75, 50],
      [19, 81],
      [46, 80],
      [79, 81],
    ],
    civic: [63, 35],
    platform: [33, 35],
    works: [87, 40],
    gathering: [59, 65],
  },
];

export type StoryWaypoint =
  | { kind: 'plot'; index: number; label: string }
  | { kind: 'resident'; slot: number | 'outing'; label: string; good: Good }
  | { kind: 'green'; label: string; marker: string };

interface Props {
  town: Town;
  crew: ReturnType<typeof getCrewBoard>;
  heroCommand: HeroCommand | null;
  atDestination: boolean;
  onHeroArrive: (id: number) => void;
  onHeroComplete: (id: number) => void;
  onWalk: (point: GroundPoint) => void;
  customer?: string;
  greenGuest?: string;
  handoff: {
    district: number;
    resident: string;
    line: string;
    point: GroundPoint;
  } | null;
  onMeetResident: (slot: number | 'outing') => void;
  scentSpots: TrailSpot[];
  onSniff: (spot: TrailSpot) => void;
  districtIndex: number;
  now: number;
  onSelectPlot: (plotIndex: number) => void;
  waypoint?: StoryWaypoint;
  pinnedResidentSlot?: number;
  focusedPlot?: number | null;
  focusedWork?: number | null;
  zoom: number;
  resetViewKey: number;
  reducedMotion: boolean;
  onSelectCivic: () => void;
  onSelectGathering: () => void;
  onSelectCommons: () => void;
  onVisitLocal: (choice: CommonsChoice) => void;
  onMeetHost: () => void;
  onMeetNeighbor: () => void;
  onSelectTrade: () => void;
  onSelectRegion: () => void;
  harvestReward?: {
    id: number;
    district: number;
    plot: number;
    good: Good;
    amount: number;
    cargo?: number;
  } | null;
}

function limit(value: number, bound: number) {
  return Math.max(-bound, Math.min(value, bound));
}

export default function TownMap(props: Props) {
  const [displayed, setDisplayed] = useState(props.districtIndex);
  const [failedDistrict, setFailedDistrict] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const target = props.districtIndex;
  const sceneIndex = props.town.districts[displayed] ? displayed : target;
  const traveling = sceneIndex !== target;
  const failed = failedDistrict === target;
  const [retry, setRetry] = useState({ district: -1, attempt: 0 });
  const mapImage = (id: number) =>
    terrainSprite(
      props.town.districts[id]?.terrain ?? 0,
      'map',
      id === retry.district ? retry.attempt : 0,
    );
  const sceneImage = mapImage(sceneIndex);
  const targetUrl = traveling ? mapImage(target).src : sceneImage.src;
  useEffect(() => {
    if (!traveling) return;
    let current = true;
    const next = new window.Image();
    next.src = targetUrl;
    // Decode before switching the terrain, buildings, and hit targets as one scene.
    void next
      .decode()
      .then(() => {
        if (current) {
          setDisplayed(target);
          setFailedDistrict(null);
        }
      })
      .catch(() => {
        if (current) setFailedDistrict(target);
      });
    return () => {
      current = false;
    };
  }, [target, targetUrl, traveling, attempt]);

  return (
    <>
      <div
        className="wb-world-layer"
        inert={traveling || undefined}
        aria-busy={traveling}
      >
        <DistrictScene
          {...props}
          districtIndex={sceneIndex}
          terrainImage={sceneImage}
          onTerrainError={() => setFailedDistrict(sceneIndex)}
          focusedPlot={traveling ? null : props.focusedPlot}
          focusedWork={traveling ? null : props.focusedWork}
        />
      </div>
      {(traveling || failed) && (
        <div className="wb-travel">
          <output>
            {failed
              ? 'The district map could not load.'
              : 'Opening ' + districtName(target) + '…'}
          </output>
          {failed && (
            <button
              type="button"
              onClick={() => {
                setFailedDistrict(null);
                if (traveling) setAttempt((n) => n + 1);
                else
                  setRetry((previous) => ({
                    district: target,
                    attempt: previous.attempt + 1,
                  }));
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}

function DistrictScene({
  town,
  crew,
  heroCommand,
  atDestination,
  onHeroArrive,
  onHeroComplete,
  onWalk,
  customer,
  greenGuest,
  handoff,
  scentSpots,
  onSniff,
  districtIndex,
  now,
  onSelectPlot,
  focusedPlot,
  waypoint,
  pinnedResidentSlot,
  focusedWork,
  zoom,
  resetViewKey,
  reducedMotion,
  onSelectCivic,
  onSelectGathering,
  onSelectCommons,
  onVisitLocal,
  onMeetHost,
  onMeetNeighbor,
  onMeetResident,
  onSelectTrade,
  onSelectRegion,
  harvestReward,
  terrainImage,
  onTerrainError,
}: Props & { terrainImage: Sprite; onTerrainError: () => void }) {
  const host = useRef<HTMLElement>(null);
  const waypointId = useId();
  const plane = useRef<HTMLDivElement>(null);
  const center = useRef<Point>({ x: 0, y: 0 });
  const drag = useRef<{
    start: Point;
    origin: Point;
    id: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const cameraReleased = useRef(-1);
  const [heldKeys, setHeldKeys] = useState<string[]>([]);
  const heldKey = heldKeys.at(-1);
  const lastFocusedWork = useRef<number | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });
  const district = town.districts[districtIndex];
  const terrain = district.terrain;
  const crewBoard = districtIndex === 0 ? crew : null;
  const mayaJob = crewBoard?.jobs.find(
    (job) => job.worker === 'maya' && job.status === 'working',
  );
  const art = terrainArt(terrain);
  const layout = landscapes[terrain];
  const commons = getCommons(town, districtIndex);
  const neighbor = districtNeighbor(districtIndex);
  const placeKind = commons.place?.kind;
  const previousGreen = useRef({ district: districtIndex, kind: placeKind });
  const mirrored = Math.floor(districtIndex / 3) % 2 === 1;
  const width = Math.max(view.w, view.h * layout.aspect) * Math.max(1, zoom);
  const height = width / layout.aspect;
  const maxX = Math.max(0, (width - view.w) / 2);
  const maxY = Math.max(0, (height - view.h) / 2);

  useEffect(() => {
    const sync = () =>
      host.current?.toggleAttribute('data-sleeping', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useLayoutEffect(() => {
    const node = host.current;
    if (!node) return;
    const measure = () =>
      setView({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const commandHere =
    heroCommand?.district === districtIndex ? heroCommand : null;
  const market = heroSitePoint(terrain, districtIndex, 'market');
  const mirrorX = (x: number) => (mirrored ? 100 - x : x);
  const recipient =
    handoff?.district === districtIndex
      ? handoff.point
      : customer && commandHere
        ? commandHere.point
        : market;
  const customerSpawn =
    customer &&
    (commandHere?.activity === 'deliver' || handoff?.district === districtIndex)
      ? spawnResident(customer, districtIndex + ':handoff:' + customer, {
          name: customer,
          point: recipient,
        })
      : null;
  const guestSpawn =
    greenGuest && commandHere
      ? spawnResident(greenGuest, districtIndex + ':green:' + greenGuest, {
          name: greenGuest,
          point: commandHere.point,
        })
      : null;
  const recipientOffset = width * (mirrorX(recipient[0]) / 100 - 0.5);
  let residents = mapResidents(
    town,
    districtIndex,
    commons,
    pinnedResidentSlot,
  );
  const personalHandoff =
    waypoint?.kind === 'resident' && waypoint.slot === 'outing';
  if (personalHandoff) {
    residents = residents.filter((person) => person.resident !== 'Bea');
    residents.push({ resident: 'Bea', topic: waypoint.label, site: 'market' });
  }
  const residentsAtSite = new Map<
    (typeof residents)[number]['site'],
    typeof residents
  >();
  for (const person of residents) {
    const neighbors = residentsAtSite.get(person.site);
    if (neighbors) neighbors.push(person);
    else residentsAtSite.set(person.site, [person]);
  }
  const viewportWidth = view.w;
  const pan = useCallback(
    (x: number, y: number) => {
      center.current = { x: limit(x, maxX), y: limit(y, maxY) };
      const node = plane.current;
      if (!node) return;
      node.style.setProperty('--map-x', center.current.x + 'px');
      node.style.setProperty('--map-y', center.current.y + 'px');
      // Reserve room for the parcel between the two faces, even when the player pans.
      const offset = center.current.x + recipientOffset;
      node.toggleAttribute('data-visitor-on-left', offset > 0);
      node.style.setProperty(
        '--visitor-space',
        Math.max(70, viewportWidth / 2 + Math.abs(offset) - 46) + 'px',
      );
    },
    [maxX, maxY, recipientOffset, viewportWidth],
  );

  useLayoutEffect(() => {
    center.current = { x: 0, y: 0 };
  }, [districtIndex, resetViewKey]);
  useLayoutEffect(() => {
    pan(center.current.x, center.current.y);
  }, [pan, districtIndex, resetViewKey]);

  function walkOnPath(point: GroundPoint) {
    onWalk(nearestWalkPoint(heroFootpaths[terrain], point, layout.aspect));
  }
  function followHero(point: GroundPoint) {
    if (
      !width ||
      !commandHere ||
      cameraReleased.current === commandHere.id ||
      drag.current?.moved
    )
      return;
    const x =
      view.w / 2 + center.current.x + width * (mirrorX(point[0]) / 100 - 0.5);
    const y = view.h / 2 + center.current.y + height * (point[1] / 100 - 0.5);
    const nextX = Math.max(view.w * 0.3, Math.min(view.w * 0.76, x));
    const nextY = Math.max(view.h * 0.44, Math.min(view.h * 0.73, y));
    if (Math.abs(x - nextX) > 0.5 || Math.abs(y - nextY) > 0.5)
      pan(center.current.x + nextX - x, center.current.y + nextY - y);
  }
  const openingVisit = useRef(districtIndex === 0 && town.revision === 0);
  // Frame the opening field and its visitors together. Recenter still follows Maya.
  useLayoutEffect(() => {
    if (!width || view.w >= 710 || focusedPlot != null || focusedWork != null)
      return;
    const actor = plane.current?.querySelector<HTMLElement>('.wb-hero');
    if (!actor?.dataset.x || !actor.dataset.y) return;
    const x =
      openingVisit.current && !resetViewKey
        ? (layout.sites[0][0] + layout.gathering[0]) / 2
        : mirrored
          ? 100 - Number(actor.dataset.x)
          : Number(actor.dataset.x);
    openingVisit.current = false;
    const y = Number(actor.dataset.y);
    pan(width * (0.5 - x / 100), height * (0.56 - y / 100));
  }, [
    districtIndex,
    view.w,
    width,
    height,
    mirrored,
    pan,
    focusedPlot,
    focusedWork,
    resetViewKey,
    layout,
  ]);

  // Reveal the landmark that just opened. Restoring or changing districts
  // keeps the usual camera on Maya.
  useLayoutEffect(() => {
    const previous = previousGreen.current;
    previousGreen.current = { district: districtIndex, kind: placeKind };
    if (
      previous.district !== districtIndex ||
      previous.kind ||
      !placeKind ||
      !width ||
      view.w >= 710
    )
      return;
    const [rawX, y] = layout.gathering;
    pan(
      width * (0.5 - (mirrored ? 100 - rawX : rawX) / 100),
      height * (0.56 - y / 100),
    );
  }, [districtIndex, placeKind, width, height, view.w, layout, mirrored, pan]);

  function site(index: number) {
    const [x, y] =
      layout.sites[
        (index + Math.floor(districtIndex / 6)) % layout.sites.length
      ];
    return { x: mirrored ? 100 - x : x, y };
  }

  function focusPoint(
    event: FocusEvent<HTMLButtonElement>,
    x: number,
    y: number,
  ) {
    if (event.currentTarget.matches(':focus-visible'))
      pan(width * (0.5 - x / 100), height * (0.56 - y / 100));
  }

  useEffect(() => {
    if (focusedPlot == null || !width) return;
    // Translate the artwork and its hit targets together when a remote lot is chosen from a menu.
    const [rawX, y] =
      layout.sites[
        (focusedPlot + Math.floor(districtIndex / 6)) % layout.sites.length
      ];
    const x = mirrored ? 100 - rawX : rawX;
    pan(width * (0.5 - x / 100), height * (0.56 - y / 100));
  }, [focusedPlot, layout, districtIndex, mirrored, width, height, pan]);

  useLayoutEffect(() => {
    if (
      !width ||
      focusedWork == null ||
      lastFocusedWork.current === focusedWork
    )
      return;
    lastFocusedWork.current = focusedWork;
    const [siteX, y] = layout.works;
    const x = mirrored ? 100 - siteX : siteX;
    pan(width * (0.5 - x / 100), height * (0.56 - y / 100));
  }, [focusedWork, layout, mirrored, width, height, pan]);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    if (heldKey) setHeldKeys([]);
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClick.current = false;
    drag.current = {
      start: { x: event.clientX, y: event.clientY },
      origin: { ...center.current },
      id: event.pointerId,
      moved: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 6) return;
    if (!gesture.moved) {
      gesture.moved = true;
      if (commandHere) cameraReleased.current = commandHere.id;
      if (host.current) host.current.dataset.dragging = 'true';
    }
    pan(gesture.origin.x + dx, gesture.origin.y + dy);
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    suppressClick.current = drag.current.moved;
    drag.current = null;
    if (host.current) delete host.current.dataset.dragging;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  const station = heroSitePoint(terrain, districtIndex, 'station');
  const service = district.network.active;
  const gathering = getGathering(town, districtIndex);
  const bakery = district.plots.findIndex(
    (plot) =>
      plot?.kind === 'bakery' && plot.readyAt != null && plot.readyAt > now,
  );
  const bakerySite = bakery >= 0 ? site(bakery) : null;
  const bakeryDoor = bakerySite
    ? ([
        (mirrored ? 100 - bakerySite.x : bakerySite.x) + 2,
        bakerySite.y + 1,
      ] as const)
    : undefined;
  const districtLabel = districtName(districtIndex);
  function walkWithKey(key: string) {
    const actor = plane.current?.querySelector<HTMLElement>('.wb-hero');
    if (
      !actor?.dataset.x ||
      !actor.dataset.y ||
      (commandHere && commandHere.activity !== 'walk')
    )
      return;
    const from: GroundPoint = [
      Number(actor.dataset.x),
      Number(actor.dataset.y),
    ];
    const [dx, dy] = walkingKeys[key];
    const next = walkLaneStep(
      heroFootpaths[terrain],
      from,
      [mirrored ? -dx : dx, dy],
      layout.aspect,
    );
    if (Math.hypot(next[0] - from[0], next[1] - from[1]) > 0.002) onWalk(next);
  }
  const repeatStep = useEffectEvent(walkWithKey);
  useEffect(() => {
    if (!heldKey) return;
    repeatStep(heldKey);
    const timer = window.setInterval(() => repeatStep(heldKey), 220);
    const release = () => setHeldKeys([]);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [heldKey]);
  function panWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: 80, y: 0 },
      ArrowRight: { x: -80, y: 0 },
      ArrowUp: { x: 0, y: 80 },
      ArrowDown: { x: 0, y: -80 },
    };
    const key = event.key.toLowerCase();
    if (walkingKeys[key] && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (event.repeat) return;
      if (commandHere && commandHere.activity !== 'walk') return;
      setHeldKeys((keys) => [...keys.filter((other) => other !== key), key]);
      return;
    }
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      pan(center.current.x + direction.x, center.current.y + direction.y);
    }
  }
  const mapControls = {
    onPointerDown: startDrag,
    onPointerMove: moveDrag,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onKeyDown: panWithKeys,
    onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => {
      const key = event.key.toLowerCase();
      if (walkingKeys[key])
        setHeldKeys((keys) => keys.filter((other) => other !== key));
    },
    onBlur: () => {
      if (heldKey) setHeldKeys([]);
    },
  };
  function spawnLandmark<Art extends Sprite | null>(
    site: 'civic' | 'service' | 'platform' | 'green' | 'gathering',
    art: Art,
    [rawX, y]: GroundPoint,
    open: () => void,
  ) {
    const point = { x: mirrorX(rawX), y };
    const placement = spawnAsset(art, `${district.id}:landmark:${site}`, {
      point,
      open,
    });
    const attributes = {
      'data-spawn': placement.key,
      style: {
        left: point.x + '%',
        top: point.y + '%',
        width:
          art?.personCellsWide &&
          `calc(var(--town-person-cell) * ${art.personCellsWide})`,
        zIndex: site === 'civic' ? undefined : Math.round(point.y),
      },
    };
    return { ...placement, attributes };
  }

  function focusLandmark(
    event: FocusEvent<HTMLButtonElement>,
    { x, y }: Point,
  ) {
    focusPoint(event, x, y);
  }
  function activateLandmark(
    event: MouseEvent<HTMLButtonElement>,
    open: () => void,
  ) {
    if (!suppressClick.current || event.detail === 0) open();
  }
  const civic = spawnLandmark(
    'civic',
    district.civicStage ? civicSprite(district.civicStage) : null,
    layout.civic,
    onSelectCivic,
  );
  const regional =
    service &&
    spawnLandmark(
      'service',
      serviceSprites[service],
      layout.works,
      onSelectRegion,
    );
  const platform =
    district.platform &&
    spawnLandmark('platform', freightPlatform, layout.platform, onSelectTrade);
  const greenArt = commons.place
    ? commons.chapter.venues[commons.place.kind].art
    : commons.stage === 'invited' || commons.stage === 'choose'
      ? commons.chapter.art
      : buildingSprite('clearing', terrain);
  const green = spawnLandmark(
    'green',
    greenArt,
    layout.gathering,
    onSelectCommons,
  );
  const eventSite =
    gathering.ready || gathering.active
      ? spawnLandmark(
          'gathering',
          gathering.active
            ? gatheringSprites[gathering.active]
            : uiSprite('orders'),
          [layout.gathering[0] + 12.6, layout.gathering[1] - 2.5],
          onSelectGathering,
        )
      : null;
  return (
    <section
      ref={host}
      className="wb-map"
      aria-label={districtLabel + ' interactive map'}
      data-still={reducedMotion || undefined}
    >
      <button
        type="button"
        className="wb-pan"
        aria-label="Walk Maya with WASD or tap a path. Pan with arrow keys or drag."
        {...mapControls}
        onClick={(event) => {
          if (suppressClick.current && event.detail !== 0) return;
          if (event.detail === 0) {
            pan(0, 0);
            return;
          }
          const bounds = plane.current?.getBoundingClientRect();
          if (bounds?.width && bounds.height)
            walkOnPath([
              mirrorX((100 * (event.clientX - bounds.left)) / bounds.width),
              (100 * (event.clientY - bounds.top)) / bounds.height,
            ]);
        }}
      />
      <div
        ref={plane}
        className="wb-map-plane"
        data-landscape={art}
        style={
          width ? ({ width, height, '--map-zoom': zoom } as CSSProperties) : {}
        }
      >
        {waypoint && (
          <span className="wb-sr" id={waypointId}>
            {waypoint.label}
          </span>
        )}
        <SpriteImage
          width={1536}
          height={1024}
          loading="eager"
          key={terrainImage.src}
          onError={onTerrainError}
          className="wb-map-terrain"
          sprite={terrainImage}
          alt=""
          draggable={false}
          fetchPriority="high"
          style={{
            transform: mirrored ? 'scaleX(-1)' : undefined,
            filter:
              districtIndex > 5
                ? 'hue-rotate(' + ((districtIndex % 5) - 2) * 4 + 'deg)'
                : undefined,
          }}
        />
        <DistrictLife
          terrain={terrain}
          aspect={layout.aspect}
          districtId={districtIndex}
          gathering={!!gathering.active}
          networkWork={district.network.active}
          works={district.civicStage + (district.platform?.tier ?? 0)}
          still={reducedMotion}
          mirrored={mirrored}
          bakeryDoor={bakeryDoor}
        />
        {districtIndex === 0 && (
          <RiverbendRoutine
            now={now}
            busy={[
              customer,
              greenGuest,
              ...residents.map(({ resident }) => resident),
            ]}
          />
        )}
        {crewBoard && town.crew.hired.length > 0 && (
          <Suspense fallback={null}>
            <CrewLife
              town={town}
              board={crewBoard}
              aspect={layout.aspect}
              still={reducedMotion}
            />
          </Suspense>
        )}
        <MayaAvatar
          districtId={districtIndex}
          mayor={town.crew.mayor}
          shiftJob={
            mayaJob && {
              title: mayaJob.title,
              activity: crewJobActivity(mayaJob),
              held: mayaJob.weatherHold,
            }
          }
          shiftSite={
            mayaJob
              ? heroSitePoint(
                  terrain,
                  districtIndex,
                  crewSiteTarget(town, mayaJob.site),
                )
              : undefined
          }
          generation={town.generation}
          terrain={terrain}
          aspect={layout.aspect}
          mirrored={mirrored}
          reducedMotion={reducedMotion}
          command={commandHere}
          onArrive={onHeroArrive}
          onComplete={onHeroComplete}
          onPosition={followHero}
          keepsake={town.journal.wearing}
        />
        {commandHere && (
          <span
            className="maya-destination"
            aria-hidden="true"
            style={{
              left: mirrorX(commandHere.point[0]) + '%',
              top: commandHere.point[1] + '%',
            }}
          >
            <i />
          </span>
        )}
        {customerSpawn && (
          <div
            className="maya-customer"
            data-spawn={customerSpawn.key}
            style={{
              left: mirrorX(customerSpawn.point[0]) + '%',
              top: customerSpawn.point[1] + '%',
            }}
          >
            <ResidentPortrait
              resident={customerSpawn.name}
              definition={customerSpawn.definition}
            />
            <span className="maya-customer-speech">
              <strong>{customerSpawn.name}</strong>
              {handoff?.district === districtIndex
                ? handoff.line
                : atDestination
                  ? 'Taking the parcel'
                  : recipient[0] === market[0] && recipient[1] === market[1]
                    ? 'Waiting at the market'
                    : 'Waiting for Maya'}
            </span>
          </div>
        )}
        {neighbor && (
          <div
            className="village-residents district-worker"
            data-spawn={neighbor.key}
            style={
              {
                left: mirrorX(neighbor.point[0]) + '%',
                top: neighbor.point[1] + '%',
                '--resident-depth': Math.round(neighbor.point[1]) + 1,
              } as CSSProperties
            }
          >
            <div className="village-contact">
              <ResidentFigure
                resident={neighbor.name}
                definition={neighbor.definition}
              />
              <button
                {...mapControls}
                type="button"
                aria-label={`Meet ${neighbor.name} · ${neighbor.trade}`}
                onFocus={(event) =>
                  focusPoint(
                    event,
                    mirrorX(neighbor.point[0]),
                    neighbor.point[1],
                  )
                }
                onClick={(event) => {
                  if (!suppressClick.current || event.detail === 0)
                    onMeetNeighbor();
                }}
              >
                <span>{neighbor.name}</span>
              </button>
            </div>
          </div>
        )}
        {Array.from(residentsAtSite, ([site, people]) => {
          const [x, y] = heroSitePoint(terrain, districtIndex, site);
          return (
            <div
              className="village-residents"
              key={site}
              style={
                {
                  left: mirrorX(x) + '%',
                  top: y + '%',
                  '--resident-depth': Math.round(y) + 1,
                } as CSSProperties
              }
            >
              {people
                .filter(
                  (person) =>
                    person.resident !== customer &&
                    person.resident !== greenGuest,
                )
                .map((contact) => {
                  const person = spawnResident(
                    contact.resident,
                    districtIndex +
                      ':contact:' +
                      (contact.order?.id ?? contact.resident),
                    contact,
                  );
                  const slot =
                    personalHandoff && person.resident === 'Bea'
                      ? 'outing'
                      : person.order?.slot;
                  const delivery =
                    waypoint?.kind === 'resident' && waypoint.slot === slot
                      ? waypoint
                      : null;
                  return (
                    <div
                      className="village-contact"
                      key={person.key}
                      data-spawn={person.key}
                    >
                      <ResidentFigure
                        resident={person.resident}
                        definition={person.definition}
                      />
                      <button
                        {...mapControls}
                        type="button"
                        aria-label={`Meet ${person.resident} · ${person.topic}`}
                        aria-describedby={delivery ? waypointId : undefined}
                        onFocus={(event) => focusPoint(event, mirrorX(x), y)}
                        onClick={(event) => {
                          if (suppressClick.current && event.detail !== 0)
                            return;
                          if (slot !== undefined) onMeetResident(slot);
                          else if (person.visit !== undefined)
                            onVisitLocal(person.visit);
                          else onMeetHost();
                        }}
                      >
                        <span data-waypoint={delivery ? true : undefined}>
                          {delivery && <TownArt name={delivery.good} />}
                          {person.resident}
                        </span>
                      </button>
                    </div>
                  );
                })}
            </div>
          );
        })}
        {guestSpawn && (
          <div
            className="wb-commons-visitor"
            data-spawn={guestSpawn.key}
            style={
              {
                left: mirrorX(guestSpawn.point[0]) + '%',
                top: guestSpawn.point[1] + '%',
                '--guest-offset-x':
                  width * (mirrorX(guestSpawn.point[0]) / 100 - 0.5) + 'px',
              } as CSSProperties
            }
          >
            <ResidentPortrait
              resident={guestSpawn.name}
              definition={guestSpawn.definition}
            />
            <span>{guestSpawn.name}</span>
          </div>
        )}
        {scentSpots.map((spot) => (
          <button
            key={spot.node}
            className="maya-scent-pin"
            style={{
              left: mirrorX(spot.point[0]) + '%',
              top: spot.point[1] + '%',
            }}
            onClick={() => onSniff(spot)}
            aria-label={'Let Mochi investigate ' + spot.name.toLowerCase()}
          >
            <TrailLandmark kind={spot.kind} />
            <span>{spot.name}</span>
          </button>
        ))}
        {district.plots.map((_, index) => {
          const placement = spawnPlot(district, index, now, site(index));
          const { plot, point: p } = placement;
          const ready = plot?.readyAt != null && now >= plot.readyAt;
          const idle = plot?.readyAt === null;
          const remaining = plot?.readyAt != null ? plot.readyAt - now : 0;
          const growing = plot && remaining > 0;
          const seconds = Math.ceil(remaining / 1000);
          const progress = growing
            ? Math.max(0, 1 - remaining / currentCycleDuration(plot, district))
            : 0;
          const plotMarker =
            waypoint?.kind === 'plot' && waypoint.index === index
              ? waypoint.label
              : undefined;
          const timerId = `${waypointId}-timer-${index}`;
          const descriptionIds = [plotMarker && waypointId, growing && timerId]
            .filter(Boolean)
            .join(' ');
          const extra = plot && irrigationBonus(plot, now);
          const trained =
            plot && district.trainedGood === BUILDINGS[plot.kind].good
              ? district.trainingRank
              : 0;
          const name = plot ? BUILDINGS[plot.kind].name : 'Open plot';
          const label = plot
            ? ready
              ? extra
                ? 'Ready to collect, includes 1 extra from irrigation'
                : 'Ready to collect'
              : idle
                ? 'Start production'
                : 'In production'
            : 'Build here';
          return (
            <button
              {...mapControls}
              key={placement.key}
              data-spawn={placement.key}
              type="button"
              className={'wb-site' + (plot ? '' : ' wb-vacant')}
              data-ready={ready || undefined}
              data-chosen={focusedPlot === index || undefined}
              aria-describedby={descriptionIds || undefined}
              style={
                {
                  left: p.x + '%',
                  top: p.y + '%',
                  zIndex: Math.round(p.y),
                  '--plot-offset-x': width * (p.x / 100 - 0.5) + 'px',
                } as CSSProperties
              }
              aria-label={
                name +
                ', plot ' +
                (index + 1) +
                ', ' +
                label +
                (trained ? ', charter training rank ' + trained : '')
              }
              onFocus={(event) => focusPoint(event, p.x, p.y)}
              onClick={(event) => {
                if (!suppressClick.current || event.detail === 0)
                  onSelectPlot(index);
              }}
            >
              <SpriteImage
                sprite={placement.definition}
                loading="eager"
                className="wb-site-sprite"
              />
              {growing && (
                <span id={timerId} className="wb-sr">
                  {GOODS[BUILDINGS[plot.kind].good]} ready in {seconds}s
                </span>
              )}
              {!!trained && (
                <span className="wb-training-ribbon" aria-hidden="true">
                  <SpriteImage
                    width={17}
                    height={17}
                    sprite={uiSprite('star')}
                    alt=""
                  />
                  {trained}
                </span>
              )}
              {plot?.kind === 'bakery' && !ready && !idle && (
                <span className="wb-oven-smoke" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              {harvestReward?.district === districtIndex &&
                harvestReward.plot === index && (
                  <span
                    key={harvestReward.id}
                    className="wb-plot-reward"
                    aria-hidden="true"
                  >
                    <SpriteImage
                      sprite={uiSprite(harvestReward.good)}
                      alt=""
                      width={23}
                      height={23}
                    />
                    +{harvestReward.amount}
                    {!!harvestReward.cargo && (
                      <small>{harvestReward.cargo} for charter</small>
                    )}
                  </span>
                )}
              <span
                className={
                  'wb-site-pin' +
                  (ready ? ' wb-pin-ready' : '') +
                  (growing ? ' wb-pin-growing' : '') +
                  (extra ? ' wb-pin-irrigated' : '') +
                  (!plot ? ' wb-pin-build' : '')
                }
                aria-hidden="true"
                data-waypoint={plotMarker ? true : undefined}
                style={
                  growing
                    ? ({
                        '--batch-progress': `${progress * 100}%`,
                      } as CSSProperties)
                    : undefined
                }
              >
                {!plot ? (
                  <Plus />
                ) : ready ? (
                  <TownArt name={BUILDINGS[plot.kind].good} />
                ) : idle ? (
                  <Hammer />
                ) : (
                  <span className="wb-cycle-time">{seconds}s</span>
                )}
                {!!extra && <small>+1</small>}
                {plotMarker && <b>{plotMarker}</b>}
              </span>
              <span className="wb-site-caption" aria-hidden="true">
                {name}
                {plot && plot.level > 1 ? ' · ' + plot.level : ''}
              </span>
            </button>
          );
        })}
        <button
          key={civic.key}
          {...mapControls}
          {...civic.attributes}
          onFocus={(event) => focusLandmark(event, civic.point)}
          onClick={(event) => activateLandmark(event, civic.open)}
          type="button"
          className="wb-civic-site"
          aria-label={'Town works in ' + districtLabel}
        >
          {civic.definition ? (
            <SpriteImage sprite={civic.definition} />
          ) : (
            <span className="wb-civic-stake">
              <Landmark size={18} />
            </span>
          )}
          <span className="wb-site-caption" aria-hidden="true">
            Town works
          </span>
        </button>
        {regional && service && (
          <button
            key={regional.key}
            {...mapControls}
            {...regional.attributes}
            onFocus={(event) => focusLandmark(event, regional.point)}
            onClick={(event) => activateLandmark(event, regional.open)}
            type="button"
            className="wb-freight-site wb-regional-landmark"
            aria-label={REGIONAL_WORKS[service].name + ' in ' + districtLabel}
          >
            <SpriteImage sprite={regional.definition} />
            <span className="wb-site-caption" aria-hidden="true">
              {REGIONAL_WORKS[service].name}
            </span>
          </button>
        )}
        {platform && district.platform && (
          <button
            key={platform.key}
            {...mapControls}
            {...platform.attributes}
            onFocus={(event) => focusLandmark(event, platform.point)}
            onClick={(event) => activateLandmark(event, platform.open)}
            type="button"
            className="wb-freight-site"
            aria-label={`Freight platform in ${districtLabel}, ${district.platform.mode} tier ${district.platform.tier}`}
          >
            <SpriteImage sprite={platform.definition} />
            <span className="wb-site-caption" aria-hidden="true">
              Freight platform · {district.platform.tier}
            </span>
          </button>
        )}
        <CommonsSite
          key={green.key}
          {...mapControls}
          {...green.attributes}
          onFocus={(event) => focusLandmark(event, green.point)}
          onClick={(event) => activateLandmark(event, green.open)}
          sprite={green.definition}
          location={districtLabel}
          commons={commons}
          waypoint={waypoint?.kind === 'green' ? waypoint : undefined}
        />
        {commons.place?.kind === 'garden' &&
          commons.chapter.venues.garden.lanterns && (
            <>
              {(commons.place.memories[0] ||
                (greenGuest === 'Theo' && atDestination)) && (
                <PathLantern
                  name="Theo’s station lantern"
                  x={mirrorX(station[0] - 1.8)}
                  y={station[1] + 0.8}
                />
              )}
              {(commons.place.memories[1] ||
                (greenGuest === 'Hazel' && atDestination)) && (
                <PathLantern
                  name="Hazel’s market lantern"
                  x={mirrorX(market[0] - 1.8)}
                  y={market[1] + 0.8}
                />
              )}
            </>
          )}
        {eventSite && (
          <button
            key={eventSite.key}
            {...mapControls}
            {...eventSite.attributes}
            onFocus={(event) => focusLandmark(event, eventSite.point)}
            onClick={(event) => activateLandmark(event, eventSite.open)}
            type="button"
            className="wb-gathering-site"
            data-theme={gathering.active ?? 'ready'}
            aria-label={
              gathering.active
                ? GATHERINGS[gathering.active].name + ' in ' + districtLabel
                : 'Choose a gathering in ' + districtLabel
            }
          >
            {gathering.active ? (
              <SpriteImage
                sprite={eventSite.definition}
                width={180}
                height={140}
              />
            ) : (
              <span className="wb-invite-stake" aria-hidden="true">
                <SpriteImage
                  width={42}
                  height={40}
                  sprite={eventSite.definition}
                  alt=""
                  draggable={false}
                />
              </span>
            )}
            <span className="wb-site-caption" aria-hidden="true">
              {gathering.active
                ? GATHERINGS[gathering.active].name
                : 'Choose a gathering'}
            </span>
          </button>
        )}
      </div>
      {crewBoard && crewBoard.weather !== 'Clear skies' && (
        <figure
          className="wb-shift-weather"
          data-weather={crewBoard.weather}
          aria-label={crewBoard.weather + ' over Riverbend'}
        >
          {crewBoard.weather === 'High winds' && (
            <>
              <i />
              <i />
              <i />
            </>
          )}
        </figure>
      )}
    </section>
  );
}
