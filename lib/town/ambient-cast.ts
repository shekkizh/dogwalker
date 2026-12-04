import { ferrySprite } from './town-art-assets.ts';
import { districtNeighbor } from './district-neighbors.ts';
import { districtPaths, type Point } from './paths.ts';
import {
  defineCharacter,
  spawnCharacter,
  sprite,
  type Sprite,
} from './sprites.ts';

type Movement = {
  cadence: number;
  speed: number;
  idlePeriod?: number;
  interest: string;
  pause: Point;
  anchor?: number;
  idleAnchor?: number;
  walkCycle?: readonly number[];
  restCycle?: readonly number[];
};

function ambientCharacter(
  id: string,
  poses: { walk: Sprite; idle?: Sprite },
  movement: Movement,
) {
  return { ...defineCharacter(id, poses), movement };
}

const gardener = ambientCharacter(
  'gardener',
  { walk: sprite('life/gardener', 4), idle: sprite('life/gardener-tend', 4) },
  {
    cadence: 0.84,
    speed: 1.35,
    idlePeriod: 2,
    interest: 'garden',
    pause: [3.2, 10],
  },
);

const baker = ambientCharacter(
  'baker',
  { walk: sprite('life/baker', 4), idle: sprite('life/baker-unload', 4) },
  {
    cadence: 0.76,
    speed: 1.65,
    idlePeriod: 1.7,
    interest: 'market',
    pause: [2.8, 8],
  },
);

const sheep = ambientCharacter(
  'sheep',
  { walk: sprite('life/sheep-walk', 4), idle: sprite('life/sheep', 4) },
  {
    cadence: 0.72,
    speed: 0.77,
    idlePeriod: 2.4,
    interest: 'grass',
    pause: [4.5, 14],
  },
);

const ducks = ambientCharacter(
  'ducks',
  { walk: sprite('life/ducks', 4), idle: sprite('life/ducks-forage', 4) },
  {
    anchor: 0.845,
    cadence: 1.2,
    speed: 0.8,
    idlePeriod: 1.28,
    interest: 'willow',
    pause: [3, 9],
  },
);

const ferry = ambientCharacter(
  'ferry',
  { walk: ferrySprite },
  {
    cadence: 1.6,
    speed: 1.15,
    interest: 'quay',
    pause: [3.5, 11],
  },
);

const swallow = ambientCharacter(
  'swallow',
  { walk: sprite('life/swallow', 4), idle: sprite('life/swallow-perch', 4) },
  {
    cadence: 0.4,
    speed: 7,
    idleAnchor: 0.73,
    idlePeriod: 0.82,
    interest: 'perch',
    pause: [1.2, 2.7],
  },
);

const gull = ambientCharacter(
  'gull',
  {
    walk: sprite('life/harbor-gull', 4),
    idle: sprite('life/harbor-gull-perch', 4),
  },
  {
    cadence: 0.68,
    speed: 6.0,
    anchor: 0.9,
    idleAnchor: 0.9,
    interest: 'perch',
    pause: [1.4, 2.8],
  },
);

const swanStrip = sprite('life/swan-family', 4);
const swan = ambientCharacter(
  'swan',
  { walk: swanStrip, idle: swanStrip },
  {
    cadence: 2.2,
    speed: 0.66,
    idlePeriod: 2.7,
    anchor: 0.84,
    interest: 'pool',
    pause: [1.5, 3.1],
  },
);

const pheasantStrip = sprite('life/pheasant', 4);
const pheasant = ambientCharacter(
  'pheasant',
  { walk: pheasantStrip, idle: pheasantStrip },
  {
    cadence: 0.75,
    speed: 1.04,
    idlePeriod: 1.8,
    anchor: 0.92,
    interest: 'seeds',
    pause: [1.2, 2.9],
    walkCycle: [0, 3],
    restCycle: [0, 1, 2, 2, 1, 3],
  },
);

const sailboat = ambientCharacter(
  'sailboat',
  { walk: sprite('life/sailboat', 1, 138, 148) },
  {
    cadence: 1.8,
    speed: 1.18,
    interest: 'mooring',
    pause: [2, 7],
  },
);

const train = ambientCharacter(
  'train',
  { walk: sprite('life/train', 3, 192, 64) },
  {
    cadence: 0.51,
    speed: 2.9,
    interest: 'station',
    pause: [4, 13],
    anchor: 0.9375,
  },
);

export const ambientCharacters = {
  gardener,
  baker,
  sheep,
  ducks,
  ferry,
  swallow,
  gull,
  swan,
  pheasant,
  sailboat,
  train,
};

// An omitted size uses the calibration on the sprite, or one person cell.
type Placement = {
  definition: ReturnType<typeof ambientCharacter>;
  ground: keyof (typeof districtPaths)[number];
  role?: 'oven' | 'public-work' | 'field-bird';
} & (
  | { width: number; personCellsWide?: never }
  | { width?: never; personCellsWide?: number }
) &
  ({ start: number; home?: never } | { home: Point; start?: never });

const casts: readonly Placement[][] = [
  [
    {
      definition: ferry,
      ground: 'water',
      start: 0,
    },
    {
      definition: ducks,
      ground: 'water',
      start: 12,
      width: 3.3,
    },
    {
      definition: swallow,
      ground: 'sky',
      start: 0,
      width: 2.1,
    },
    {
      definition: swan,
      ground: 'water',
      start: 24,
      width: 4.65,
    },
    {
      definition: pheasant,
      ground: 'pasture',
      start: 0,
      personCellsWide: 2.65 / 5.2,
    },
  ],
  [
    {
      definition: gardener,
      ground: 'people',
      start: 0,
    },
    {
      definition: sheep,
      ground: 'pasture',
      start: 0,
      personCellsWide: 3.8 / 5.2,
    },
    {
      definition: sheep,
      ground: 'pasture',
      start: 6,
      personCellsWide: 2.8 / 5.2,
    },
    { definition: swallow, ground: 'sky', start: 0, width: 2 },
  ],
  [
    {
      definition: sailboat,
      ground: 'water',
      start: 0,
      width: 5.4,
    },
    {
      definition: baker,
      ground: 'people',
      start: 0,
    },
    { definition: gull, ground: 'sky', start: 0, width: 2.1 },
  ],
  [
    { definition: train, ground: 'rail', start: 0, width: 14 },
    { definition: gardener, ground: 'people', home: [24, 39] },
    {
      definition: swallow,
      ground: 'sky',
      start: 0,
      width: 1.8,
    },
  ],
];

export type DistrictCastOptions = {
  terrain: number;
  districtId: number;
  bakeryDoor?: Point;
  gathering: boolean;
  works: number;
  networkWork: 'canal' | 'guild' | 'ferry' | null;
};

export function spawnDistrictCast({
  terrain,
  districtId,
  bakeryDoor,
  gathering,
  works,
  networkWork,
}: DistrictCastOptions) {
  const cast: Placement[] = [...casts[terrain]];
  const hometownWorker =
    (terrain === 2 || terrain === 3) && districtNeighbor(districtId);
  if (bakeryDoor)
    cast.push({
      definition: baker,
      ground: 'people',
      role: 'oven',
      home: bakeryDoor,
    });
  if (networkWork || gathering || works >= 3)
    cast.push({
      definition:
        !bakeryDoor && (networkWork === 'guild' || networkWork === 'ferry')
          ? baker
          : gardener,
      ground: 'people',
      role: 'public-work',
      home: [55, 61],
    });
  cast.push({
    definition: terrain === 2 ? gull : swallow,
    ground: 'fieldFlight',
    role: 'field-bird',
    start: 0,
    width: 2.65,
  });
  return cast.flatMap((member, i) => {
    // A commissioned worker takes the place of the same passerby. The
    // first two harbor and railway districts also have a hometown worker.
    if (
      !member.role &&
      member.ground === 'people' &&
      (hometownWorker ||
        cast.some(
          (other) => other.role && other.definition === member.definition,
        ))
    )
      return [];
    const id = `${districtId}:${member.role ?? i}`;
    const lane =
      member.role === 'oven'
        ? 0.7
        : member.role === 'public-work'
          ? -0.7
          : ((i % 3) - 1) * 0.57;
    const { definition, ...placement } = member;
    const network = districtPaths[terrain][member.ground];
    return [
      spawnCharacter(definition, id, {
        ...placement,
        lane,
        network,
        home:
          member.start === undefined
            ? member.home
            : network.points[member.start],
      }),
    ];
  });
}

export type AmbientActor = ReturnType<typeof spawnDistrictCast>[number];
