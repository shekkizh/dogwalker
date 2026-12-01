'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import NextImage from 'next/image';
import { Check, Clock3, Hammer, Landmark, Plus, Wheat } from 'lucide-react';
import {
  BUILDINGS,
  districtName,
  productionDuration,
  type Plot,
  type Town,
} from '@/lib/town/simulation';
import { civicArt } from './CivicProject';
import './map.css';

type Point = { x: number; y: number };
type Layout = {
  art: string;
  aspect: number;
  sites: readonly (readonly [number, number])[];
  walk: Point;
};
const landscapes: Layout[] = [
  {
    art: 'riverbend',
    aspect: 1.5,
    sites: [
      [44, 50],
      [24, 46],
      [69, 50],
      [26, 68],
      [49, 72],
      [77, 70],
    ],
    walk: { x: 39, y: 57 },
  },
  {
    art: 'windmill-valley',
    aspect: 1672 / 941,
    sites: [
      [36, 45],
      [58, 36],
      [69, 53],
      [32, 65],
      [44, 85],
      [78, 74],
    ],
    walk: { x: 49, y: 58 },
  },
  {
    art: 'coastal-harbor',
    aspect: 1752 / 897,
    sites: [
      [49, 55],
      [24, 51],
      [79, 55],
      [24, 81],
      [50, 86],
      [79, 86],
    ],
    walk: { x: 39, y: 61 },
  },
];

interface Props {
  town: Town;
  districtIndex: number;
  now: number;
  onSelectPlot: (plotIndex: number) => void;
  focusedPlot?: number | null;
  zoom: number;
  resetViewKey: number;
  reducedMotion: boolean;
  onSelectCivic: () => void;
}

function spriteFor(plot: Plot | null, now: number, district: number) {
  if (!plot) return 'clearing';
  const remaining = (plot.readyAt ?? 0) - now;
  if (remaining > 0 && plot.kind === 'field') {
    return remaining > productionDuration(plot, district) * 0.65
      ? 'furrows'
      : 'seedlings';
  }
  if (remaining > 0 && plot.kind === 'orchard') return 'green-orchard';
  return plot.kind;
}

function limit(value: number, bound: number) {
  return Math.max(-bound, Math.min(value, bound));
}

export default function TownMap(props: Props) {
  const [displayed, setDisplayed] = useState(props.districtIndex);
  const [failedDistrict, setFailedDistrict] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const target = props.districtIndex;
  const traveling = displayed !== target;
  useEffect(() => {
    if (!traveling) return;
    let current = true;
    const next = new window.Image();
    next.src = '/town/' + landscapes[target % landscapes.length].art + '.webp';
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
  }, [target, traveling, attempt]);

  return (
    <>
      <div
        className="wb-world-layer"
        inert={traveling || undefined}
        aria-busy={traveling}
      >
        <DistrictScene
          {...props}
          districtIndex={displayed}
          focusedPlot={traveling ? null : props.focusedPlot}
        />
      </div>
      {traveling && (
        <div className="wb-travel">
          <output>
            {failedDistrict === target
              ? 'The district map could not load.'
              : 'Opening ' + districtName(target) + '…'}
          </output>
          {failedDistrict === target && (
            <button
              type="button"
              onClick={() => {
                setFailedDistrict(null);
                setAttempt((n) => n + 1);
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
  districtIndex,
  now,
  onSelectPlot,
  focusedPlot,
  zoom,
  resetViewKey,
  reducedMotion,
  onSelectCivic,
}: Props) {
  const host = useRef<HTMLElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const center = useRef<Point>({ x: 0, y: 0 });
  const drag = useRef<{
    start: Point;
    origin: Point;
    id: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [view, setView] = useState({ w: 0, h: 0 });
  const layout = landscapes[districtIndex % landscapes.length];
  const mirrored = Math.floor(districtIndex / landscapes.length) % 2 === 1;
  const district = town.districts[districtIndex];
  const width = Math.max(view.w, view.h * layout.aspect) * Math.max(1, zoom);
  const height = width / layout.aspect;
  const maxX = Math.max(0, (width - view.w) / 2);
  const maxY = Math.max(0, (height - view.h) / 2);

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

  function pan(x: number, y: number) {
    center.current = { x: limit(x, maxX), y: limit(y, maxY) };
    if (plane.current) {
      plane.current.style.setProperty('--map-x', center.current.x + 'px');
      plane.current.style.setProperty('--map-y', center.current.y + 'px');
    }
  }

  useLayoutEffect(() => {
    center.current = { x: 0, y: 0 };
  }, [districtIndex, resetViewKey]);

  useLayoutEffect(() => {
    const x = limit(center.current.x, maxX);
    const y = limit(center.current.y, maxY);
    center.current = { x, y };
    plane.current?.style.setProperty('--map-x', x + 'px');
    plane.current?.style.setProperty('--map-y', y + 'px');
  }, [maxX, maxY, resetViewKey, districtIndex]);

  function site(index: number) {
    const [x, y] =
      layout.sites[
        (index + Math.floor(districtIndex / 6)) % layout.sites.length
      ];
    return { x: mirrored ? 100 - x : x, y };
  }

  function centerSite(index: number) {
    const p = site(index);
    pan(width * (0.5 - p.x / 100), height * (0.56 - p.y / 100));
  }

  useEffect(() => {
    if (focusedPlot == null || !width) return;
    // Translate the artwork and its hit targets together when a remote lot is chosen from a menu.
    const [rawX, y] =
      layout.sites[
        (focusedPlot + Math.floor(districtIndex / 6)) % layout.sites.length
      ];
    const x = mirrored ? 100 - rawX : rawX;
    const offset = {
      x: limit(width * (0.5 - x / 100), maxX),
      y: limit(height * (0.56 - y / 100), maxY),
    };
    center.current = offset;
    plane.current?.style.setProperty('--map-x', offset.x + 'px');
    plane.current?.style.setProperty('--map-y', offset.y + 'px');
  }, [focusedPlot, layout, districtIndex, mirrored, width, height, maxX, maxY]);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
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

  const civicSites = [
    [42, 34],
    [35, 27],
    [40, 35],
  ];
  const [civicX, civicY] = civicSites[districtIndex % landscapes.length];
  const civicStage = district?.civicStage ?? 0;
  const districtLabel = districtName(districtIndex);
  function panWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: 80, y: 0 },
      ArrowRight: { x: -80, y: 0 },
      ArrowUp: { x: 0, y: 80 },
      ArrowDown: { x: 0, y: -80 },
    };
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
  };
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
        aria-label="Pan map with arrow keys, or press to center"
        {...mapControls}
        onClick={(event) => {
          if (!suppressClick.current || event.detail === 0) pan(0, 0);
        }}
      />
      <div
        ref={plane}
        className="wb-map-plane"
        data-landscape={layout.art}
        style={width ? { width, height } : {}}
      >
        <NextImage
          unoptimized
          width={1536}
          height={1024}
          loading="eager"
          key={layout.art}
          className="wb-map-terrain"
          src={'/town/' + layout.art + '.webp'}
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
        <div
          className="wb-atmosphere"
          aria-hidden="true"
          style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
        >
          {(districtIndex % 3 === 0
            ? [
                [13, 23],
                [28, 19],
                [76, 27],
                [84, 28],
              ]
            : districtIndex % 3 === 1
              ? [
                  [11, 53],
                  [12, 62],
                  [15, 76],
                  [18, 85],
                ]
              : [
                  [38, 17],
                  [60, 20],
                  [73, 13],
                  [92, 23],
                ]
          ).map(([x, y], i) => (
            <span
              key={i}
              className="wb-water-ring"
              style={{
                left: x + '%',
                top: y + '%',
                animationDelay: -i * 1.9 + 's',
              }}
            />
          ))}
          <span className="wb-swallow">
            <NextImage
              unoptimized
              width={70}
              height={55}
              src="/town/swallow.webp"
              alt=""
              draggable={false}
            />
          </span>
        </div>
        {district?.plots.map((plot, index) => {
          const p = site(index);
          const ready = plot?.readyAt != null && now >= plot.readyAt;
          const idle = plot?.readyAt === null;
          const name = plot ? BUILDINGS[plot.kind].name : 'Open plot';
          const label = plot
            ? ready
              ? 'Ready to collect'
              : idle
                ? 'Start production'
                : 'In production'
            : 'Build here';
          return (
            <button
              {...mapControls}
              key={districtIndex + '-' + index}
              type="button"
              className={'wb-site' + (plot ? '' : ' wb-vacant')}
              data-ready={ready || undefined}
              data-chosen={focusedPlot === index || undefined}
              style={
                {
                  left: p.x + '%',
                  top: p.y + '%',
                  zIndex: Math.round(p.y),
                } as CSSProperties
              }
              aria-label={name + ', plot ' + (index + 1) + ', ' + label}
              onFocus={(event) => {
                if (event.currentTarget.matches(':focus-visible'))
                  centerSite(index);
              }}
              onClick={(event) => {
                if (!suppressClick.current || event.detail === 0)
                  onSelectPlot(index);
              }}
            >
              <NextImage
                unoptimized
                width={460}
                height={460}
                loading="eager"
                className="wb-site-sprite"
                src={'/town/' + spriteFor(plot, now, districtIndex) + '.webp'}
                alt=""
                draggable={false}
              />
              {plot?.kind === 'bakery' && !ready && !idle && (
                <span className="wb-oven-smoke" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              <span
                className={
                  'wb-site-pin' +
                  (ready ? ' wb-pin-ready' : '') +
                  (!plot ? ' wb-pin-build' : '')
                }
                aria-hidden="true"
              >
                {!plot ? (
                  <Plus />
                ) : ready ? (
                  plot.kind === 'field' ? (
                    <Wheat />
                  ) : (
                    <Check />
                  )
                ) : idle ? (
                  <Hammer />
                ) : (
                  <Clock3 />
                )}
              </span>
              <span className="wb-site-caption" aria-hidden="true">
                {name}
                {plot && plot.level > 1 ? ' · ' + plot.level : ''}
              </span>
            </button>
          );
        })}
        <button
          {...mapControls}
          type="button"
          className="wb-civic-site"
          style={{
            left: (mirrored ? 100 - civicX : civicX) + '%',
            top: civicY + '%',
          }}
          aria-label={'Town works in ' + districtLabel}
          onClick={(event) => {
            if (!suppressClick.current || event.detail === 0) onSelectCivic();
          }}
        >
          {civicStage ? (
            <NextImage
              unoptimized
              width={460}
              height={460}
              src={'/town/' + civicArt[(civicStage - 1) % 3] + '.webp'}
              alt=""
              draggable={false}
            />
          ) : (
            <span className="wb-civic-stake">
              <Landmark size={18} />
            </span>
          )}
          <span className="wb-site-caption" aria-hidden="true">
            Town works
          </span>
        </button>
        <div
          className="wb-promenade"
          style={{
            left: (mirrored ? 100 - layout.walk.x : layout.walk.x) + '%',
            top: layout.walk.y + '%',
          }}
          aria-hidden="true"
        >
          <NextImage
            unoptimized
            width={460}
            height={460}
            src="/town/maya-mochi.webp"
            alt=""
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}
