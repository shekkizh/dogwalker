import {
  BUILDINGS,
  getLevel,
  type District,
  type Town,
  type TownAction,
} from './simulation.ts';

export type RegionalWork = 'canal' | 'guild' | 'ferry';
export type RegionalGoalKind = 'harvest' | 'craft' | 'gather' | 'deliver';
export interface DistrictNetwork {
  canal: number;
  guild: number;
  ferry: number;
  active: RegionalWork | null;
  partner: number | null;
  water: number;
  supplies: number;
  parcels: number;
}

interface RegionalGoal {
  district: number;
  kind: RegionalGoalKind;
  required: number;
  progress: number;
}
interface CompletedWork {
  chapter: number;
  kind: RegionalWork;
  districts: [number, number];
}
export interface RegionState {
  chapter: number;
  goals: [RegionalGoal, RegionalGoal];
  lastWork: CompletedWork | null;
}

export const REGIONAL_WORKS = {
  canal: {
    name: 'Irrigation canals',
    description:
      'Both districts receive water on opening. Gatherings refill the partner’s water. Each water shortens one growing cycle by 40%. Leave that harvest for one more cycle to gain one extra good.',
  },
  ferry: {
    name: 'Market ferry',
    description:
      'Both districts receive a parcel on opening. Gatherings refill the partner’s parcels. One parcel supplies one good toward a resident delivery while visiting that district.',
  },
  guild: {
    name: 'Makers’ guild',
    description:
      'Both districts receive supplies on opening. Gatherings refill the partner’s supplies. Each supply replaces one ingredient in its next bakery or creamery batch.',
  },
} satisfies Record<RegionalWork, { name: string; description: string }>;

const goalDetails: Record<RegionalGoalKind, { label: string; title: string }> =
  {
    harvest: {
      label: 'Collect field, orchard or dairy harvests',
      title: 'Along the growing banks',
    },
    craft: {
      label: 'Collect finished workshop batches',
      title: 'The makers of Willowbrook',
    },
    gather: {
      label: 'Host district gatherings',
      title: 'A meeting of neighbors',
    },
    deliver: {
      label: 'Fill resident orders while visiting',
      title: 'Market days',
    },
  };

export function emptyNetwork(): DistrictNetwork {
  return {
    canal: 0,
    guild: 0,
    ferry: 0,
    active: null,
    partner: null,
    water: 0,
    supplies: 0,
    parcels: 0,
  };
}

export function networkCapacity(rank: number) {
  return Math.max(0, rank);
}

export function networkDelivery(rank: number) {
  return Math.min(4, networkCapacity(rank));
}

type Ingredient = 'wheat' | 'milk';
const recipes = [
  { shop: 'bakery', source: 'field', input: 'wheat' },
  { shop: 'creamery', source: 'dairy', input: 'milk' },
] as const;

function ownedLand(districts: District[]) {
  const land = { open: 0, wheat: false, milk: false };
  for (const district of districts) {
    for (const plot of district.plots) {
      if (!plot) land.open++;
      else if (plot.kind === 'field') land.wheat = true;
      else if (plot.kind === 'dairy') land.milk = true;
    }
  }
  return land;
}
type Land = ReturnType<typeof ownedLand>;
const hasRawProducer = (d: District) =>
  d.plots.some((p) => p && p.kind !== 'bakery' && p.kind !== 'creamery');

function goalKinds(district: District, land: Land): RegionalGoalKind[] {
  const options: RegionalGoalKind[] = [];
  if (hasRawProducer(district)) options.push('harvest');
  if (
    recipes.some(
      (r) => land[r.input] && district.plots.some((p) => p?.kind === r.shop),
    )
  )
    options.push('craft');
  options.push('deliver');
  if (options.length > 1) options.push('gather');
  return options;
}

function nextGoal(
  district: District,
  chapter: number,
  lastWork: CompletedWork | null,
  land: Land,
): RegionalGoal {
  const options = goalKinds(district, land);
  // Every other local commission follows a full rotation. The intervening
  // chapter responds to the last regional service, without ever starving a
  // local activity when district count and agenda size share a divisor.
  const visits =
    district.network.canal + district.network.guild + district.network.ferry;
  const baseline = Math.floor(visits / 2) + district.id;
  const variation =
    visits % 2
      ? 1 +
        (lastWork?.kind === 'ferry' ? 2 : Number(lastWork?.kind === 'guild'))
      : 0;
  const kind = options[(baseline + variation) % options.length];
  const required =
    kind === 'gather'
      ? 1 + Number(chapter > 8)
      : 2 + Math.min(4, Math.floor((chapter - 1) / 4));
  return { district: district.id, kind, required, progress: 0 };
}

// Prefer towns with the fewest completed works. Rotate ties and partners so
// fresh settlements can join while established towns can form different links.
export function nextRegion(
  districts: District[],
  chapter: number,
  lastWork: CompletedWork | null,
): RegionState | null {
  const n = districts.length;
  if (n < 2) return null;
  const choose = (skip: number, start: number, oldPartner: number | null) => {
    let best = -1;
    let minimum = Infinity;
    for (let i = 0; i < n; i++) {
      const id = (start + i) % n;
      if (id === skip) continue;
      const network = districts[id].network;
      const score =
        2 * (network.canal + network.guild + network.ferry) +
        Number(id === oldPartner);
      if (score < minimum) {
        best = id;
        minimum = score;
      }
    }
    return best;
  };
  const first = choose(-1, (chapter - 1) % n, null);
  const second = choose(
    first,
    (first + 1 + Math.floor((chapter - 1) / n)) % n,
    districts[first].network.partner,
  );
  const land = ownedLand(districts);
  return {
    chapter,
    goals: [
      nextGoal(districts[first], chapter, lastWork, land),
      nextGoal(districts[second], chapter, lastWork, land),
    ],
    lastWork,
  };
}

export const WORK_STOCK = {
  canal: 'water',
  guild: 'supplies',
  ferry: 'parcels',
} as const;

function inputAvailable(town: Town, land: Land, ingredient: Ingredient) {
  return land[ingredient] || town.inventory[ingredient] >= 1;
}

export function canUseRegionalWork(town: Town, id: number, work: RegionalWork) {
  if (work === 'ferry') return true;
  const d = town.districts[id];
  if (work === 'canal') return hasRawProducer(d);
  const land = ownedLand(town.districts);
  return recipes.some(
    (r) =>
      d.plots.some((p) => p?.kind === r.shop) &&
      inputAvailable(town, land, r.input),
  );
}

// A specialist service may be planned on owned open land. Count separate
// workshop and ingredient-source plots and their combined construction cost.
// Land outside the town is not a supplied recipe until the player claims it.
function worksFor(town: Town, state: RegionState): RegionalWork[] {
  const sites = state.goals.map((g) => town.districts[g.district]);
  const land = ownedLand(town.districts);
  const level = getLevel(town.xp);
  const possible = (
    d: District,
    service: 'canal' | 'guild',
    includePantry = true,
  ) => {
    const localSpace = d.plots.includes(null);
    if (service === 'canal')
      return (
        hasRawProducer(d) || (localSpace && town.coins >= BUILDINGS.field.cost)
      );
    return recipes.some((r) => {
      const hasShop = d.plots.some((p) => p?.kind === r.shop);
      if (!hasShop && (!localSpace || level < BUILDINGS[r.shop].level))
        return false;
      const needsSource =
        !land[r.input] && (!includePantry || town.inventory[r.input] < 1);
      if (needsSource && level < BUILDINGS[r.source].level) return false;
      const addedPlots = Number(!hasShop) + Number(needsSource);
      const cost =
        (hasShop ? 0 : BUILDINGS[r.shop].cost) +
        (needsSource ? BUILDINGS[r.source].cost : 0);
      return land.open >= addedPlots && town.coins >= cost;
    });
  };
  const choices: RegionalWork[] = [];
  let needsFerry = false;
  for (const service of ['canal', 'guild'] as const) {
    const viable = sites.filter((d) => possible(d, service)).length;
    if (viable > 0) choices.push(service);
    if (!sites.every((d) => possible(d, service, false))) needsFerry = true;
  }
  if (needsFerry) choices.push('ferry');
  return choices;
}

export function getRegion(town: Town) {
  const state = town.region;
  if (!state) return null;
  return {
    ...state,
    title: goalDetails[state.goals[0].kind].title,
    goals: state.goals.map((goal) => ({
      ...goal,
      label: goalDetails[goal.kind].label,
    })),
    ready: state.goals.every((goal) => goal.progress === goal.required),
    choices: worksFor(town, state).map((kind) => ({
      kind,
      ...REGIONAL_WORKS[kind],
    })),
  };
}

export function regionalProgress(
  town: Town,
  action: TownAction,
): RegionState | null {
  const region = town.region;
  if (
    !region ||
    (action.type !== 'collect' &&
      action.type !== 'deliver' &&
      action.type !== 'hostGathering')
  )
    return region;
  const district =
    'district' in action
      ? (action.district ?? town.activeDistrict)
      : town.activeDistrict;
  let kind: RegionalGoalKind;
  if (action.type === 'collect') {
    const building = town.districts[district].plots[action.plot]?.kind;
    kind =
      building === 'bakery' || building === 'creamery' ? 'craft' : 'harvest';
  } else kind = action.type === 'deliver' ? 'deliver' : 'gather';
  const index = region.goals.findIndex(
    (g) =>
      g.district === district && g.kind === kind && g.progress < g.required,
  );
  if (index < 0) return region;
  const goals: [RegionalGoal, RegionalGoal] = [...region.goals];
  goals[index] = { ...goals[index], progress: goals[index].progress + 1 };
  return { ...region, goals };
}

const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isWork = (v: unknown): v is RegionalWork =>
  v === 'canal' || v === 'guild' || v === 'ferry';
const isGoal = (v: unknown): v is RegionalGoalKind =>
  typeof v === 'string' && Object.hasOwn(goalDetails, v);

export function validNetworks(districts: District[]) {
  return districts.every((district) => {
    const n = district.network;
    if (
      !object(n) ||
      ![n.canal, n.guild, n.ferry, n.water, n.supplies, n.parcels].every(count)
    )
      return false;
    if (
      n.water > networkCapacity(n.canal) ||
      n.supplies > networkCapacity(n.guild) ||
      n.parcels > networkCapacity(n.ferry)
    )
      return false;
    if (n.active === null)
      return (
        n.partner === null && n.canal === 0 && n.guild === 0 && n.ferry === 0
      );
    return (
      isWork(n.active) &&
      n[n.active] > 0 &&
      count(n.partner) &&
      n.partner !== district.id &&
      !!districts[n.partner]?.network?.[n.active]
    );
  });
}

function canFinishStoredCrafts(town: Town, goal: RegionalGoal) {
  const d = town.districts[goal.district];
  const shops = d.plots.filter(
    (p) => p?.kind === 'bakery' || p?.kind === 'creamery',
  );
  if (!shops.length) return false;
  const left = Math.max(
    0,
    goal.required -
      goal.progress -
      shops.filter((p) => p?.readyAt !== null).length,
  );
  // A partial chapter imported with finished batches or pantry ingredients can
  // already be fulfilled even when its suppliers are no longer in this town.
  for (let bread = 0; bread <= left; bread++) {
    const cheese = left - bread;
    if (
      (bread && !shops.some((p) => p?.kind === 'bakery')) ||
      (cheese && !shops.some((p) => p?.kind === 'creamery'))
    )
      continue;
    const wheatCovered = Math.max(0, 2 * bread - town.inventory.wheat);
    const milkCovered = Math.max(0, 2 * cheese - town.inventory.milk);
    if (
      wheatCovered <= bread &&
      milkCovered <= cheese &&
      wheatCovered + milkCovered <= d.network.supplies
    )
      return true;
  }
  return false;
}

// Old custom saves can place a valid goal kind in a district that cannot
// perform it. Keep its earned progress, partner, threshold and current chapter.
export function normalizeRegionalGoals(town: Town) {
  if (!town.region) return;
  const land = ownedLand(town.districts);
  for (const goal of town.region.goals) {
    const reachable = goalKinds(town.districts[goal.district], land);
    if (
      !reachable.includes(goal.kind) &&
      !(goal.kind === 'craft' && canFinishStoredCrafts(town, goal))
    )
      goal.kind = reachable[0];
  }
}

export function validRegion(v: unknown, districts: District[]) {
  if (districts.length < 2) return v === null;
  if (
    !object(v) ||
    !count(v.chapter) ||
    v.chapter < 1 ||
    !Array.isArray(v.goals) ||
    v.goals.length !== 2
  )
    return false;
  if (
    !v.goals.every(
      (g) =>
        object(g) &&
        count(g.district) &&
        districts[g.district] &&
        isGoal(g.kind) &&
        count(g.required) &&
        g.required >= 1 &&
        g.required <= 6 &&
        count(g.progress) &&
        g.progress <= g.required,
    ) ||
    v.goals[0].district === v.goals[1].district
  )
    return false;
  const commissions = districts.reduce(
    (sum, d) => sum + d.network.canal + d.network.guild + d.network.ferry,
    0,
  );
  if (commissions !== 2 * (v.chapter - 1)) return false;
  if (v.chapter === 1) return v.lastWork === null;
  const last = v.lastWork;
  return (
    object(last) &&
    last.chapter === v.chapter - 1 &&
    isWork(last.kind) &&
    Array.isArray(last.districts) &&
    last.districts.length === 2 &&
    last.districts[0] !== last.districts[1] &&
    districts[last.districts[0]]?.network.partner === last.districts[1] &&
    districts[last.districts[1]]?.network.partner === last.districts[0] &&
    last.districts.every(
      (id) => count(id) && districts[id]?.network.active === last.kind,
    )
  );
}
