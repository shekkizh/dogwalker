import type { Basket } from './simulation.ts';

export type HireId = 'june' | 'theo' | 'bea';
export type WorkerId = 'maya' | HireId;
type Specialty = 'growing' | 'routes' | 'kitchen';
type Site =
  | 'field'
  | 'orchard'
  | 'bakery'
  | 'market'
  | 'station'
  | 'gathering'
  | 'civic';

export const HIRES = ['june', 'theo', 'bea'] as const;
export const WORKERS = ['maya', ...HIRES] as const;
type Person = {
  name: string;
  skill: Specialty | null;
  specialty: string;
  detail: string;
  hireCost: number;
  wage: number;
};

export const PEOPLE: Record<WorkerId, Person> = {
  maya: {
    name: 'Maya',
    skill: null,
    specialty: 'All-rounder',
    detail: 'Mochi knows the way back from every doorstep.',
    hireCost: 0,
    wage: 0,
  },
  june: {
    name: 'June',
    skill: 'growing',
    specialty: 'Gardener',
    detail: 'She can tie a windbreak before the first branch bends.',
    hireCost: 30,
    wage: 4,
  },
  theo: {
    name: 'Theo',
    skill: 'routes',
    specialty: 'Ferry runner',
    detail: 'He has walked every shortcut from the station to the quay.',
    hireCost: 36,
    wage: 5,
  },
  bea: {
    name: 'Bea',
    skill: 'kitchen',
    specialty: 'Cook',
    detail: 'With two ovens going, she still remembers who takes the crust.',
    hireCost: 32,
    wage: 4,
  },
};

export type Request = {
  title: string;
  detail: string;
  site: Site;
  skill: Specialty;
  outdoor: boolean;
  work: number;
  due: number;
  coins: number;
  stock?: Basket;
};

export const REQUESTS = {
  mochi: {
    title: 'Mochi’s morning walk',
    detail:
      'Hazel is setting up her stall. Take Mochi around the green before she opens.',
    site: 'gathering',
    skill: 'routes',
    outdoor: true,
    work: 1,
    due: 2,
    coins: 10,
  },
  keys: {
    title: 'Keys for the gatekeeper',
    detail:
      'The orchard gate is still locked. Get the spare keys from June to the morning crew.',
    site: 'orchard',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 3,
    coins: 18,
  },
  mail: {
    title: 'Letters for the ferry',
    detail:
      'Alma bundled the inn’s letters with blue twine. The noon ferry takes the last bag.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 19,
  },
  seedlings: {
    title: 'Prick out the seedlings',
    detail:
      'The cabbage trays are crowded. June has fresh pots waiting by the glasshouse.',
    site: 'field',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 4,
    coins: 20,
  },
  trellis: {
    title: 'Tie the apple boughs',
    detail:
      'Low branches are brushing the path. Lash them to the trellis before the cart comes.',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 3,
    coins: 21,
  },
  market: {
    title: 'Market apple baskets',
    detail:
      'Hazel needs fruit sorted and wrapped before the afternoon shoppers arrive.',
    site: 'market',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 4,
    coins: 26,
    stock: { apples: 1 },
  },
  rolls: {
    title: 'Rolls for the station',
    detail:
      'Bea promised the station crew a tray of warm rolls for their break.',
    site: 'bakery',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 4,
    coins: 27,
    stock: { wheat: 1 },
  },
  jam: {
    title: 'Windfall preserves',
    detail:
      'Alma saved a row of empty jars. Cook down the apples before supper.',
    site: 'bakery',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 5,
    coins: 27,
    stock: { apples: 1 },
  },
  apron: {
    title: 'Set the supper table',
    detail:
      'Otis has the soup on. Lay out bowls and chairs for the late shift.',
    site: 'gathering',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 5,
    coins: 16,
  },
  shelter: {
    title: 'Open the dry hall',
    detail:
      'Wet passengers have arrived at the green. The hall needs benches and hot tea.',
    site: 'civic',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 4,
    coins: 26,
  },
  ropes: {
    title: 'Catch the loose awnings',
    detail:
      'The market awnings have pulled free. June is holding on to the last corner.',
    site: 'market',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 5,
    coins: 28,
  },
  basket: {
    title: 'The forgotten hamper',
    detail:
      'A picnic party left its lunch behind. Catch the last crossing with their basket.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 4,
    coins: 25,
  },
  chairs: {
    title: 'Room for the choir',
    detail:
      'An extra choir has turned up at the green. Clear the tables before they sing.',
    site: 'gathering',
    skill: 'kitchen',
    outdoor: false,
    work: 1,
    due: 4,
    coins: 16,
  },
  footbridge: {
    title: 'Reopen the footbridge',
    detail:
      'The council needs the landing cleared and railings checked before the evening crossing.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 38,
  },
  allotments: {
    title: 'Mark the new allotments',
    detail:
      'Families are waiting to plant. The council needs each plot pegged out before dusk.',
    site: 'field',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 36,
  },
  canteen: {
    title: 'Staff the council canteen',
    detail: 'Stock the hall and feed the road crew before they head home.',
    site: 'civic',
    skill: 'kitchen',
    outdoor: false,
    work: 3,
    due: 5,
    coins: 40,
    stock: { wheat: 1 },
  },
  ferry: {
    title: 'Keep the late ferry running',
    detail:
      'Two neighborhoods share one boat tonight. The mayor’s office must set up the connecting service.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 48,
  },
  nursery: {
    title: 'Plant the town windbreak',
    detail:
      'The council nursery has offered saplings to protect the riverbank. Get them in before the crew leaves.',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 48,
  },
  pantry: {
    title: 'Fill the public pantry',
    detail:
      'The first families arrive tonight. Portion the grain sacks and open the town hall doors.',
    site: 'civic',
    skill: 'kitchen',
    outdoor: false,
    work: 3,
    due: 5,
    coins: 54,
    stock: { wheat: 2 },
  },
  schoolboat: {
    title: 'Meet the school ferry',
    detail:
      'The school ferry needs a pilot and a runner to connect the morning stops.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 3,
    coins: 42,
  },
  landing: {
    title: 'Make the landing accessible',
    detail:
      'Lay boarding mats and flags before the afternoon boat brings passengers from the far bank.',
    site: 'station',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 4,
    coins: 45,
  },
  sundown: {
    title: 'Pilot the relief launch',
    detail:
      'The regular launch is full. Run a relief service before the last tide turns.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 4,
    coins: 43,
  },
  breakfast: {
    title: 'Pack breakfast parcels',
    detail:
      'Pack grain and fruit for families collecting their parcels after school.',
    site: 'civic',
    skill: 'kitchen',
    outdoor: false,
    work: 3,
    due: 3,
    coins: 42,
    stock: { apples: 1, wheat: 1 },
  },
  soup: {
    title: 'Fill the soup kettles',
    detail:
      'The public kitchen needs two sacks of wheat for the afternoon meal.',
    site: 'bakery',
    skill: 'kitchen',
    outdoor: false,
    work: 3,
    due: 4,
    coins: 45,
    stock: { wheat: 2 },
  },
  crates: {
    title: 'Bring in the pantry crates',
    detail:
      'Sort two crates of apples before the kitchen crew begins its preserve run.',
    site: 'market',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 4,
    coins: 44,
    stock: { apples: 2 },
  },
  flowers: {
    title: 'Flowers for the early train',
    detail:
      'Bundle June’s cut flowers for the station buyer. Their train leaves at noon.',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 36,
  },
  parcel: {
    title: 'Bring the survey case',
    detail:
      'The morning surveyors need their instruments before they leave the quay.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 35,
  },
  lunch: {
    title: 'Fill the lunch counter',
    detail: 'Put fresh rolls on Alma’s counter before the change of shift.',
    site: 'bakery',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 3,
    coins: 36,
    stock: { wheat: 1 },
  },
  harbor: {
    title: 'Run the two-harbor relay',
    detail:
      'Meet two boats at the quay and carry their sealed mail to the station before the afternoon dispatch.',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 4,
    due: 4,
    coins: 58,
  },
  gauges: {
    title: 'Read the flood gauges',
    detail:
      'Take readings along both banks for the river service before the next ferry sails.',
    site: 'civic',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 3,
    coins: 52,
  },
  breadline: {
    title: 'Bring loaves to the school kitchens',
    detail:
      'The school cooks expect fresh bread and apples from Riverbend for the afternoon meal.',
    site: 'bakery',
    skill: 'kitchen',
    outdoor: false,
    work: 3,
    due: 3,
    coins: 58,
    stock: { bread: 1, apples: 1 },
  },
  orchardmeal: {
    title: 'Stock the orchard supper stop',
    detail:
      'Prepare a meal stop for the orchard crew before the evening carts leave.',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 4,
    due: 4,
    coins: 55,
    stock: { wheat: 2, apples: 1 },
  },
} as const satisfies Record<string, Request>;

export type CrewPriority = 'river' | 'pantry';
export type RequestId = keyof typeof REQUESTS;
type JobStatus = 'open' | 'working' | 'done' | 'missed' | 'withdrawn';
export interface ShiftJob {
  kind: RequestId;
  worker: WorkerId | null;
  remaining: number;
  status: JobStatus;
  benefit?: CrewPriority;
}

export const ROUTES = ['mochi', 'keys', 'mail'] as const;
export const GARDEN = ['seedlings', 'trellis', 'market'] as const;
export const KITCHEN = ['rolls', 'jam', 'apron'] as const;
export const COUNCIL = ['footbridge', 'allotments', 'canteen'] as const;
export const MANDATES = ['ferry', 'nursery', 'pantry'] as const;

export const RUSH = ['flowers', 'parcel', 'lunch'] as const;
export const PROGRAM_JOBS = {
  river: ['schoolboat', 'landing', 'sundown'],
  pantry: ['breakfast', 'soup', 'crates'],
} as const;

export const REGIONAL_JOBS = {
  river: ['harbor', 'gauges'],
  pantry: ['breadline', 'orchardmeal'],
} as const;
