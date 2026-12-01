'use client';

import Image from 'next/image';
import { memo, useEffect, useRef } from 'react';

type Point = readonly [number, number];
type Journey = {
  actor: string;
  frames: number;
  width: number;
  path: readonly Point[];
  seconds: number;
  cadence: number;
  phase?: number;
  grazing?: boolean;
  aspect?: number;
  anchor?: number;
};

// Waypoints are percentages of the painted landscape. The first point doubles
// as a composed, representative pose when the player chooses reduced motion.
const routes: Journey[][] = [
  [
    {
      actor: 'maya-walk',
      frames: 6,
      width: 4.2,
      path: [
        [39.2, 58.8],
        [43.5, 57.5],
        [50.6, 57.2],
        [56.8, 55.7],
      ],
      seconds: 30,
      cadence: 0.78,
    },
    {
      actor: 'ferry',
      frames: 4,
      width: 5.3,
      path: [
        [61.5, 26.5],
        [69.6, 26.7],
        [76.4, 27.4],
      ],
      seconds: 49,
      cadence: 1.6,
      phase: 0.19,
    },
    {
      actor: 'ducks',
      frames: 4,
      width: 3.3,
      path: [
        [10.6, 23.8],
        [14.4, 23.2],
        [18.7, 22.9],
      ],
      seconds: 41,
      cadence: 1.2,
      phase: 0.27,
    },
    {
      actor: 'swallow',
      frames: 4,
      width: 2.1,
      path: [
        [50.5, 33.4],
        [60, 29],
        [69, 32],
        [82, 25],
      ],
      seconds: 15,
      cadence: 0.4,
      phase: 0.17,
    },
  ],
  [
    {
      actor: 'gardener',
      frames: 4,
      width: 4,
      path: [
        [43.5, 50.2],
        [46.7, 54.6],
        [51.8, 59.8],
        [56.8, 63.2],
      ],
      seconds: 31,
      cadence: 0.84,
    },
    {
      actor: 'sheep',
      frames: 4,
      width: 3.8,
      path: [[82, 60.5]],
      seconds: 1,
      cadence: 2.4,
      grazing: true,
    },
    {
      actor: 'sheep',
      frames: 4,
      width: 2.8,
      path: [[86.4, 58.5]],
      seconds: 1,
      cadence: 2.6,
      grazing: true,
      phase: 0.5,
    },
    {
      actor: 'swallow',
      frames: 4,
      width: 2,
      path: [
        [49, 28],
        [59, 22],
        [72, 27],
      ],
      seconds: 13,
      cadence: 0.4,
      phase: 0.32,
    },
  ],
  [
    {
      aspect: 138 / 148,
      actor: 'sailboat',
      frames: 1,
      width: 5.4,
      path: [
        [46, 23.6],
        [52, 22.2],
        [59, 21.8],
      ],
      seconds: 54,
      cadence: 1.8,
    },
    {
      actor: 'baker',
      frames: 4,
      width: 3.7,
      path: [
        [39.7, 60.2],
        [45.3, 60.1],
        [52.7, 59.5],
        [58.8, 58.9],
      ],
      seconds: 34,
      cadence: 0.76,
      phase: 0.13,
    },
    {
      actor: 'swallow',
      frames: 4,
      width: 2.4,
      path: [
        [47, 27],
        [57, 20.5],
        [69, 23],
        [79, 16.8],
      ],
      seconds: 17,
      cadence: 0.4,
      phase: 0.22,
    },
  ],
  [
    {
      actor: 'train',
      frames: 3,
      width: 14,
      aspect: 3,
      anchor: 0.9375,
      path: [
        [41, 27.3],
        [58, 25.8],
        [78, 23.8],
        [106, 20.7],
      ],
      seconds: 52,
      cadence: 0.51,
    },
    {
      actor: 'maya-walk',
      frames: 6,
      width: 3.6,
      path: [
        [43.8, 57.8],
        [49.5, 57.2],
        [55.5, 55.7],
        [58.7, 53.8],
      ],
      seconds: 31,
      cadence: 0.78,
      phase: 0.15,
    },
    {
      actor: 'gardener',
      frames: 4,
      width: 3.1,
      path: [
        [15, 34.4],
        [21.5, 37.9],
        [27.8, 40.2],
      ],
      seconds: 30,
      cadence: 0.84,
      phase: 0.27,
    },
  ],
];

const localBaker: Journey = {
  actor: 'baker',
  frames: 4,
  width: 3.5,
  path: [
    [0, 0],
    [1.4, 0.9],
    [3.5, 1.3],
  ],
  seconds: 14,
  cadence: 0.76,
};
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

const Traveller = memo(function Traveller({
  journey,
  mirrored,
  still,
  origin,
}: {
  journey: Journey;
  mirrored: boolean;
  still: boolean;
  origin?: Point;
}) {
  const travel = useRef<HTMLDivElement>(null);
  const facing = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLImageElement>(null);
  const { actor, path, width, frames, anchor = 0.92, aspect = 1 } = journey;
  const cellHeight = actor === 'train' ? 64 : actor === 'sailboat' ? 148 : 100;
  const [x, y] = origin ?? path[0];
  useEffect(() => {
    if (still || !travel.current || !facing.current || !strip.current) return;
    const animations: Animation[] = [];
    const { seconds, cadence, phase = 0 } = journey;
    if (journey.grazing) {
      animations.push(
        strip.current.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }],
          {
            duration: cadence * 1000,
            iterations: Infinity,
            easing: `steps(${frames}, end)`,
            delay: -phase * cadence * 1000,
          },
        ),
      );
    } else {
      const lengths = [0];
      for (let i = 1; i < path.length; i++) {
        lengths.push(
          lengths[i - 1] +
            Math.hypot(
              path[i][0] - path[i - 1][0],
              (path[i][1] - path[i - 1][1]) * 0.64,
            ),
        );
      }
      const route = path.map(([px, py], i) => ({
        t: lengths[i] / lengths[lengths.length - 1],
        transform: `translate3d(${(px - path[0][0]) * (mirrored ? -1 : 1)}cqw,${py - path[0][1]}cqh,0)`,
      }));
      const timing = {
        duration: seconds * 1000,
        iterations: Infinity,
        delay: -phase * seconds * 1000,
      };
      const hold = actor === 'swallow' ? 0.006 : 0.065;
      const leg = 0.5 - hold;
      const movement = [
        { offset: 0, transform: route[0].transform },
        ...route.map((p) => ({
          offset: hold + p.t * leg,
          transform: p.transform,
        })),
        ...[...route].reverse().map((p) => ({
          offset: 0.5 + hold + (1 - p.t) * leg,
          transform: p.transform,
        })),
      ];
      animations.push(travel.current.animate(movement, timing));
      const direction = mirrored ? -1 : 1;
      // The branch-line shuttle backs out of the station on the same rails.
      if (actor !== 'train') {
        animations.push(
          facing.current.animate(
            [
              {
                offset: 0,
                transform: `scaleX(${direction})`,
                easing: 'step-end',
              },
              {
                offset: 0.5 + hold / 2,
                transform: `scaleX(${-direction})`,
                easing: 'step-end',
              },
              { offset: 1, transform: `scaleX(${direction})` },
            ],
            timing,
          ),
        );
      }
      if (frames > 1) {
        // Both legs end on a contact pose. Feet and wheels stop during a dwell.
        const loops = Math.max(1, Math.round((leg * seconds) / cadence));
        const poses: Keyframe[] = [
          { offset: 0, transform: 'translateX(0)', easing: 'step-end' },
        ];
        for (const start of [hold, 0.5 + hold]) {
          for (let n = 0; n < loops * frames; n++) {
            const frame =
              actor === 'train' && start > 0.5
                ? (frames - (n % frames)) % frames
                : n % frames;
            poses.push({
              offset: start + (leg * n) / (loops * frames),
              transform: `translateX(${(-frame * 100) / frames}%)`,
              easing: 'step-end',
            });
          }
          poses.push({
            offset: start + leg,
            transform: 'translateX(0)',
            easing: 'step-end',
          });
        }
        animations.push(strip.current.animate(poses, timing));
      }
    }
    const sync = () =>
      animations.forEach((animation) =>
        document.hidden ? animation.pause() : animation.play(),
      );
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      animations.forEach((animation) => animation.cancel());
    };
  }, [still, journey, mirrored, path, frames, actor]);
  return (
    <div
      className="wb-traveller"
      aria-hidden="true"
      data-actor={actor}
      ref={travel}
      style={{
        left: (mirrored ? 100 - x : x) + '%',
        top: y + '%',
        width: width + '%',
        zIndex: actor === 'swallow' ? 91 : Math.round(y) + 1,
      }}
    >
      <div style={{ transform: `translate(-50%, -${anchor * 100}%)` }}>
        <div
          ref={facing}
          style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
        >
          <div className="wb-film-window" style={{ aspectRatio: aspect }}>
            <Image
              ref={strip}
              unoptimized
              loading="eager"
              src={'/town/life/' + actor + '.webp'}
              alt=""
              draggable={false}
              width={Math.round(frames * cellHeight * aspect)}
              height={cellHeight}
              style={{ width: frames * 100 + '%' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

export function DistrictLife({
  terrain,
  mirrored,
  still,
  bakeryDoor,
}: {
  terrain: number;
  mirrored: boolean;
  still: boolean;
  bakeryDoor?: Point;
}) {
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
      {routes[terrain].map((journey, i) => (
        <Traveller
          key={terrain + '-' + i}
          journey={journey}
          still={still}
          mirrored={mirrored}
        />
      ))}
      {bakeryDoor && (
        <Traveller
          journey={localBaker}
          origin={bakeryDoor}
          still={still}
          mirrored={mirrored}
        />
      )}
    </>
  );
}
