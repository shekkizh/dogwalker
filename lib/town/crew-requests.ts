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
  hireCost: number;
  wage: number;
};

export const PEOPLE: Record<WorkerId, Person> = {
  maya: {
    name: 'Maya',
    skill: null,
    specialty: 'All-rounder',
    hireCost: 0,
    wage: 0,
  },
  june: {
    name: 'June',
    skill: 'growing',
    specialty: 'Gardener',
    hireCost: 30,
    wage: 4,
  },
  theo: {
    name: 'Theo',
    skill: 'routes',
    specialty: 'Ferry runner',
    hireCost: 36,
    wage: 5,
  },
  bea: {
    name: 'Bea',
    skill: 'kitchen',
    specialty: 'Cook',
    hireCost: 32,
    wage: 4,
  },
};

export type Request = {
  title: string;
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
    site: 'gathering',
    skill: 'routes',
    outdoor: true,
    work: 1,
    due: 2,
    coins: 10,
  },
  keys: {
    title: 'Keys for the gatekeeper',
    site: 'orchard',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 3,
    coins: 18,
  },
  mail: {
    title: 'Letters for the ferry',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 19,
  },
  seedlings: {
    title: 'Prick out the seedlings',
    site: 'field',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 4,
    coins: 20,
  },
  trellis: {
    title: 'Tie the apple boughs',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 3,
    coins: 21,
  },
  market: {
    title: 'Market apple baskets',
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
    site: 'gathering',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 5,
    coins: 16,
  },
  shelter: {
    title: 'Open the dry hall',
    site: 'civic',
    skill: 'kitchen',
    outdoor: false,
    work: 2,
    due: 4,
    coins: 26,
  },
  ropes: {
    title: 'Catch the loose awnings',
    site: 'market',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 5,
    coins: 28,
  },
  basket: {
    title: 'The forgotten hamper',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 4,
    coins: 25,
  },
  chairs: {
    title: 'Room for the choir',
    site: 'gathering',
    skill: 'kitchen',
    outdoor: false,
    work: 1,
    due: 4,
    coins: 16,
  },
  footbridge: {
    title: 'Reopen the footbridge',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 38,
  },
  allotments: {
    title: 'Mark the new allotments',
    site: 'field',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 36,
  },
  canteen: {
    title: 'Staff the council canteen',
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
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 48,
  },
  nursery: {
    title: 'Plant the town windbreak',
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 5,
    coins: 48,
  },
  pantry: {
    title: 'Fill the public pantry',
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
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 3,
    coins: 42,
  },
  landing: {
    title: 'Make the landing accessible',
    site: 'station',
    skill: 'growing',
    outdoor: true,
    work: 3,
    due: 4,
    coins: 45,
  },
  sundown: {
    title: 'Pilot the relief launch',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 4,
    coins: 43,
  },
  breakfast: {
    title: 'Pack breakfast parcels',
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
    site: 'orchard',
    skill: 'growing',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 36,
  },
  parcel: {
    title: 'Bring the survey case',
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 2,
    due: 2,
    coins: 35,
  },
  lunch: {
    title: 'Fill the lunch counter',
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
    site: 'station',
    skill: 'routes',
    outdoor: true,
    work: 4,
    due: 4,
    coins: 58,
  },
  gauges: {
    title: 'Read the flood gauges',
    site: 'civic',
    skill: 'routes',
    outdoor: true,
    work: 3,
    due: 3,
    coins: 52,
  },
  breadline: {
    title: 'Bring loaves to the school kitchens',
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
