import {
  SUPPER_REQUEST,
  ORCHARD_REQUEST,
  FERRY_REQUEST,
} from './resident-requests.ts';
export { getCivicProject } from './civic.ts';
import {
  emptyCrew,
  migrateCrew,
  validCrew,
  type CrewAction,
  type CrewState,
} from './crew.ts';
import {
  validCommons,
  type CommonsAction,
  type CommonsState,
} from './commons.ts';
import { emptyTrail, validTrail, type TrailRecord } from './mochi-trail.ts';
import {
  emptyJournal,
  validJournal,
  type JournalAction,
  type MayaJournalState,
} from './maya-journal.ts';
export { getMayaJournal } from './maya-journal.ts';
import {
  canUseRegionalWork,
  emptyNetwork,
  getRegion,
  networkCapacity,
  networkDelivery,
  nextRegion,
  REGIONAL_WORKS,
  normalizeRegionalGoals,
  validNetworks,
  validRegion,
  type DistrictNetwork,
  type RegionalWork,
  type RegionState,
} from './region.ts';
export {
  canUseRegionalWork,
  getRegion,
  networkCapacity,
  networkDelivery,
  REGIONAL_WORKS,
};
export type { RegionalWork } from './region.ts';

export type Good = 'wheat' | 'apples' | 'bread' | 'milk' | 'cheese';
export type BuildingKind =
  | 'field'
  | 'orchard'
  | 'bakery'
  | 'dairy'
  | 'creamery';
export type Basket = Partial<Record<Good, number>>;

export const GOODS: Record<Good, string> = {
  wheat: 'Wheat',
  apples: 'Apples',
  bread: 'Bread',
  milk: 'Milk',
  cheese: 'Cheese',
};

interface BuildingDefinition {
  name: string;
  description: string;
  good: Good;
  cost: number;
  inputs: Basket;
  level: number;
  duration: number;
  yield: number;
  residents: number;
}

export const BUILDINGS: Record<BuildingKind, BuildingDefinition> = {
  field: {
    name: 'Wheat field',
    description: 'Golden wheat for the bakery and market.',
    good: 'wheat',
    cost: 55,
    inputs: {},
    level: 1,
    duration: 18000,
    yield: 3,
    residents: 2,
  },
  orchard: {
    name: 'Apple orchard',
    description: 'Sweet apples for the neighborhood.',
    good: 'apples',
    cost: 80,
    inputs: {},
    level: 1,
    duration: 27000,
    yield: 2,
    residents: 3,
  },
  bakery: {
    name: 'Bakery',
    description: 'Turn two bundles of wheat into fresh bread.',
    good: 'bread',
    cost: 115,
    inputs: { wheat: 2 },
    level: 1,
    duration: 16000,
    yield: 2,
    residents: 4,
  },
  dairy: {
    name: 'Dairy farm',
    description: 'Fresh milk for deliveries and cheesemaking.',
    good: 'milk',
    cost: 145,
    inputs: {},
    level: 2,
    duration: 32000,
    yield: 2,
    residents: 4,
  },
  creamery: {
    name: 'Creamery',
    description: 'Turn two jugs of milk into wheels of cheese.',
    good: 'cheese',
    cost: 180,
    inputs: { milk: 2 },
    level: 3,
    duration: 22000,
    yield: 2,
    residents: 5,
  },
};

export interface Plot {
  kind: BuildingKind;
  level: number;
  readyAt: number | null;
  cycleMs?: number;
  revision?: number;
  irrigated?: true;
}

export interface District {
  id: number;
  terrain: 0 | 1 | 2 | 3;
  plots: (Plot | null)[];
  civicStage: number;
  gathering: GatheringState;
  commons: CommonsState;
  trainedGood: Good | null;
  trainingRank: number;
  platform: FreightPlatform | null;
  network: DistrictNetwork;
}

export type PlatformMode = 'express' | 'cooperative';
export interface FreightPlatform {
  mode: PlatformMode;
  tier: number;
}

export type GatheringKind = 'growers' | 'makers' | 'lanterns';

export interface GatheringState {
  round: number;
  progress: number;
  active: GatheringKind | null;
  remaining: number;
  offered?: GatheringKind[];
}

const LANTERN_COINS = 18;

export const GATHERINGS: Record<
  GatheringKind,
  { name: string; description: string; benefit: string }
> = {
  growers: {
    name: 'Growers’ picnic',
    description: 'Share a harvest lunch with the farmers and orchard keepers.',
    benefit: '+2 goods from each field, orchard or dairy collection.',
  },
  makers: {
    name: 'Makers’ fair',
    description:
      'Invite the bakers and cheesemakers to fill the market tables.',
    benefit: '+2 finished goods from each bakery or creamery collection.',
  },
  lanterns: {
    name: 'Lantern walk',
    description: 'Light the river path and invite neighbors out with Mochi.',
    benefit: `+${LANTERN_COINS} coins from every local collection.`,
  },
};
export const REQUIRED_GATHERING_POINTS = 5;
export const GATHERING_COLLECTIONS = 4;

export function firstGathering(districtId: number): GatheringState {
  return {
    round: 1,
    progress: districtId === 0 ? 3 : 0,
    active: null,
    remaining: 0,
  };
}

export interface Order {
  id: string;
  slot: number;
  resident: string;
  title: string;
  needs: Basket;
  coins: number;
  xp: number;
}

export interface Town {
  version: 1;
  revision: number;
  generation: number;
  coins: number;
  xp: number;
  inventory: Record<Good, number>;
  activeDistrict: number;
  districts: District[];
  orders: Order[];
  recentResidents: string[];
  delivered: number;
  harvests: number;
  built: number;
  trade: TradeBoard | null;
  region: RegionState | null;
  journal: MayaJournalState;
  trail: TrailRecord;
  crew: CrewState;
}

export interface TradeStop {
  district: number;
  good: Good;
  quantity: number;
}
export interface TradeOffer {
  id: string;
  stops: [TradeStop, TradeStop];
  coins: number;
  xp: number;
  trainingRank: number;
  platformCost?: number;
}
export interface TradeBoard {
  round: number;
  offers: [TradeOffer, TradeOffer];
  selected: string | null;
  loaded: [number, number];
  platformCargo: [number, number];
}

export type TownAction =
  | CrewAction
  | JournalAction
  | CommonsAction
  | { type: 'sniffTrail'; district: number; serial: number; spot: number }
  | { type: 'build'; plot: number; kind: BuildingKind; district?: number }
  | { type: 'collect' | 'produce' | 'upgrade'; plot: number; district?: number }
  | {
      type: 'deliver';
      slot: number;
      id?: string;
      district?: number;
      expectedParcel?: boolean;
      reward?: 'coins' | 'exchange';
    }
  | { type: 'commissionWork'; chapter: number; kind: RegionalWork }
  | { type: 'sell'; good: Good; quantity: number }
  | { type: 'acceptCharter'; id: string }
  | { type: 'cancelCharter'; id: string }
  | { type: 'dispatchCharter'; id: string; investment?: PlatformMode }
  | { type: 'fundProject'; district: number; stage: number }
  | {
      type: 'hostGathering';
      district: number;
      round: number;
      kind: GatheringKind;
    }
  | { type: 'expand' }
  | { type: 'visit'; district: number };

export interface ActionResult {
  ok: boolean;
  message: string;
  harvest?: {
    good: Good;
    amount: number;
    cargo: number;
    platformCargo?: number;
  };
}

export const PLOTS_PER_DISTRICT = 6;

const VALUES: Record<Good, number> = {
  wheat: 10,
  apples: 16,
  bread: 24,
  milk: 22,
  cheese: 38,
};

export function salePrice(good: Good) {
  return Math.floor(VALUES[good] * 0.5);
}
export function getLevel(xp: number) {
  return Math.floor((Math.sqrt(9 + 0.4 * xp) - 1) / 2);
}

function threshold(level: number) {
  return 10 * (level - 1) * (level + 2);
}

export function levelProgress(xp: number) {
  const level = getLevel(xp);
  return {
    level,
    current: xp - threshold(level),
    required: threshold(level + 1) - threshold(level),
  };
}

const ADJACENT_NAMES = [
  'Clover',
  'Willow',
  'Briar',
  'Alder',
  'Rowan',
  'Juniper',
  'Moss',
  'Hazel',
  'Lark',
  'Fern',
  'Maple',
];
const LAND_FORMS = [
  'Meadow',
  'Crossing',
  'Hollow',
  'Reach',
  'Heights',
  'Grove',
  'Point',
  'Brook',
  'Quay',
];

export function districtName(id: number) {
  if (id === 0) return 'Riverbend';
  const index = id - 1;
  const base = ADJACENT_NAMES[index % ADJACENT_NAMES.length];
  const form =
    LAND_FORMS[
      (Math.floor(index / ADJACENT_NAMES.length) + index * 2) %
        LAND_FORMS.length
    ];
  const generation = Math.floor(
    index / (ADJACENT_NAMES.length * LAND_FORMS.length),
  );
  return `${base} ${form}${generation ? ' ' + (generation + 1) : ''}`;
}

export function expansionCost(town: Town) {
  return 270 + 110 * (town.districts.length - 1);
}

const SPECIALTIES: Good[] = ['apples', 'wheat', 'bread', 'milk', 'cheese'];

export function districtSpecialty(id: number): Good | null {
  return id === 0 ? null : SPECIALTIES[(id - 1) % SPECIALTIES.length];
}

export function upgradeCost(plot: Plot) {
  return Math.round(BUILDINGS[plot.kind].cost * (0.55 + plot.level * 0.25));
}

export function gatheringChoices(town: Town, district: District) {
  const kinds = district.plots.flatMap((plot) => (plot ? [plot.kind] : []));
  const available: GatheringKind[] = [];
  if (kinds.some((kind) => !workshop(kind))) available.push('growers');
  // The original wheat field feeds every bakery. A creamery also needs
  // a dairy somewhere in the connected town to use its fair repeatedly.
  if (
    kinds.includes('bakery') ||
    (kinds.includes('creamery') &&
      town.districts.some((d) => d.plots.some((p) => p?.kind === 'dairy')))
  )
    available.push('makers');
  available.push('lanterns');
  const offset =
    (district.gathering.round - 1 + district.id) % available.length;
  return [...available.slice(offset), ...available.slice(0, offset)].slice(
    0,
    2,
  );
}

export function getGathering(town: Town, districtId = town.activeDistrict) {
  const district = town.districts[districtId];
  const gathering = district.gathering;
  return {
    ...gathering,
    required: REQUIRED_GATHERING_POINTS,
    ready:
      gathering.active === null &&
      gathering.progress === REQUIRED_GATHERING_POINTS,
    choices: gathering.offered ?? gatheringChoices(town, district),
  };
}

export function irrigationBonusAt(plot: Plot) {
  return plot.irrigated && plot.readyAt !== null && plot.cycleMs
    ? plot.readyAt + plot.cycleMs
    : null;
}

export function irrigationBonus(plot: Plot, now: number): 0 | 1 {
  const at = irrigationBonusAt(plot);
  return at !== null && now >= at ? 1 : 0;
}

export function productionAmount(
  plot: Plot,
  district?: District,
  now?: number,
) {
  const base = BUILDINGS[plot.kind].yield + plot.level - 1;
  const specialty = workshop(plot.kind) ? 'makers' : 'growers';
  const training =
    district?.trainedGood === BUILDINGS[plot.kind].good
      ? district.trainingRank
      : 0;
  return (
    base +
    training +
    (district?.gathering.active === specialty ? 2 : 0) +
    (now === undefined ? 0 : irrigationBonus(plot, now))
  );
}

export function harvestCoins(district: District) {
  return (
    3 +
    2 * district.civicStage +
    (district.gathering.active === 'lanterns' ? LANTERN_COINS : 0)
  );
}

export function productionDuration(
  plot: Plot,
  district: District | number = 0,
  useWater = true,
) {
  const definition = BUILDINGS[plot.kind];
  const districtId = typeof district === 'number' ? district : district.id;
  const expressTier =
    typeof district !== 'number' && district.platform?.mode === 'express'
      ? district.platform.tier
      : 0;
  const localMultiplier =
    districtSpecialty(districtId) === definition.good ? 0.75 : 1;
  return Math.round(
    (definition.duration *
      localMultiplier *
      (1 - expressTier * 0.1) *
      (useWater &&
      typeof district !== 'number' &&
      district.network.water > 0 &&
      !workshop(plot.kind)
        ? 0.6
        : 1)) /
      (1 + Math.min(6, plot.level - 1) * 0.12),
  );
}

export function currentCycleDuration(plot: Plot, district: District) {
  return plot.cycleMs ?? productionDuration(plot, district, false);
}

export function startCycle(
  plot: Plot,
  district: District | number,
  now: number,
  useWater = true,
): Plot {
  const cycleMs = productionDuration(plot, district, useWater);
  const next: Plot = {
    kind: plot.kind,
    level: plot.level,
    readyAt: now + cycleMs,
    cycleMs,
  };
  if (
    useWater &&
    typeof district !== 'number' &&
    district.network.water > 0 &&
    !workshop(plot.kind)
  )
    next.irrigated = true;
  return next;
}

export function productionInputs(plot: Plot, district: District): Basket {
  const recipe = BUILDINGS[plot.kind].inputs;
  if (!district.network.supplies || !workshop(plot.kind)) return recipe;
  const good = plot.kind === 'bakery' ? 'wheat' : 'milk';
  return { ...recipe, [good]: (recipe[good] ?? 0) - 1 };
}

export function population(town: Town) {
  let residents = 0;
  for (const district of town.districts) {
    residents += 3;
    for (const plot of district.plots) {
      if (plot)
        residents += BUILDINGS[plot.kind].residents + (plot.level - 1) * 2;
    }
  }
  return residents;
}

export function parcelOrder(order: Order, district: District) {
  if (district.network.parcels < 1) return order;
  // Cover one unit of the largest requested line. Keep a contribution due
  // from the player's pantry, including for imported one-unit orders.
  const lines = Object.entries(order.needs) as [Good, number][];
  if (!lines.length || (lines.length === 1 && lines[0][1] === 1)) return order;
  const [good, quantity] = lines.reduce((largest, next) =>
    next[1] > largest[1] ? next : largest,
  );
  const needs = { ...order.needs };
  if (quantity === 1) delete needs[good];
  else needs[good] = quantity - 1;
  return { ...order, needs };
}

export function getOrders(town: Town, districtId = town.activeDistrict) {
  const district = town.districts[districtId];
  return district.network.parcels > 0
    ? town.orders.map((order) => parcelOrder(order, district))
    : town.orders;
}

export function canAfford(inventory: Record<Good, number>, needs: Basket) {
  return (Object.keys(needs) as Good[]).every(
    (good) => inventory[good] >= (needs[good] ?? 0),
  );
}

export function workshop(kind: BuildingKind) {
  return Object.keys(BUILDINGS[kind].inputs).length > 0;
}

export function createPlot(
  kind: BuildingKind,
  now: number,
  districtId: District | number = 0,
): Plot {
  const plot: Plot = { kind, level: 1, readyAt: null };
  return workshop(kind) ? plot : startCycle(plot, districtId, now, false);
}

export function makeOrder(
  slot: number,
  serial: number,
  good: Good,
  quantity: number,
  story: Pick<Order, 'resident' | 'title'>,
  extra?: Good,
): Order {
  const needs: Basket = { [good]: quantity };
  let value = VALUES[good] * quantity;
  if (extra && extra !== good) {
    needs[extra] = 1;
    value += VALUES[extra];
  }
  return {
    slot,
    id: `${slot}-${serial}`,
    resident: story.resident,
    title: story.title,
    needs,
    coins: value + 12,
    xp: 7 + Math.ceil(value / 5),
  };
}

export function createTown(now: number): Town {
  return {
    version: 1,
    revision: 0,
    generation: 0,
    coins: 240,
    xp: 0,
    inventory: { wheat: 2, apples: 2, bread: 0, milk: 0, cheese: 0 },
    activeDistrict: 0,
    districts: [
      {
        id: 0,
        terrain: 0,
        civicStage: 0,
        gathering: firstGathering(0),
        commons: null,
        trainedGood: null,
        trainingRank: 0,
        platform: null,
        network: emptyNetwork(),
        plots: [
          { kind: 'field', level: 1, readyAt: now },
          { kind: 'orchard', level: 1, readyAt: now + 9000 },
          createPlot('bakery', now),
          null,
          null,
          null,
        ],
      },
    ],
    orders: [
      makeOrder(0, 0, 'wheat', 3, SUPPER_REQUEST),
      makeOrder(1, 0, 'apples', 2, ORCHARD_REQUEST),
      makeOrder(2, 0, 'bread', 2, FERRY_REQUEST),
    ],
    recentResidents: [],
    delivered: 0,
    harvests: 0,
    built: 0,
    trade: null,
    region: null,
    journal: emptyJournal(),
    trail: emptyTrail(),
    crew: emptyCrew(now),
  };
}

export function availableGoods(districts: District[]) {
  const kinds = new Set<BuildingKind>();
  for (const district of districts) {
    for (const plot of district.plots) if (plot) kinds.add(plot.kind);
  }
  const outputs = new Set([...kinds].map((kind) => BUILDINGS[kind].good));
  return [...kinds]
    .filter((kind) =>
      (Object.keys(BUILDINGS[kind].inputs) as Good[]).every((input) =>
        outputs.has(input),
      ),
    )
    .map((kind) => BUILDINGS[kind].good);
}

export function nextTradeBoard(
  districts: District[],
  round: number,
): TradeBoard | null {
  const sustainable = new Set(availableGoods(districts));
  const ports = districts
    .map((district) => {
      const local = new Set<Good>();
      for (const plot of district.plots) {
        if (!plot) continue;
        const good = BUILDINGS[plot.kind].good;
        if (sustainable.has(good)) local.add(good);
      }
      return { district, goods: [...local] };
    })
    .filter((port) => port.goods.length);
  if (ports.length < 2) return null;

  // Each district takes a turn as the origin; the stride changes every lap.
  // Offer the reverse itinerary too so the player chooses which town to train.
  const turn = round - 1;
  const first = turn % ports.length;
  const lap = Math.floor(turn / ports.length);
  const second = (first + 1 + (lap % (ports.length - 1))) % ports.length;
  function route(from: number, to: number, variation: number): TradeOffer {
    const origin = ports[from];
    const destination = ports[to];
    const sourceGood =
      origin.goods[
        (lap + origin.district.id + variation) % origin.goods.length
      ];
    const trained = destination.district.trainedGood;
    // One direction favors deepening existing expertise; the other cycles
    // through local industries, giving developed districts a retraining offer.
    const destGood =
      variation === 0 && trained && destination.goods.includes(trained)
        ? trained
        : // Each district is the reverse destination exactly once per lap.
          // Advancing by one good per lap visits all m local industries in
          // m laps regardless of common factors between ports and goods.
          destination.goods[
            (lap + destination.district.id + 1 + variation) %
              destination.goods.length
          ];
    const scale = Math.min(3, lap);
    const stops: [TradeStop, TradeStop] = [
      {
        district: origin.district.id,
        good: sourceGood,
        quantity: 2 + ((turn + variation) % (2 + scale)),
      },
      {
        district: destination.district.id,
        good: destGood,
        quantity: 2 + ((lap + variation) % (2 + scale)),
      },
    ];
    const tradeValue = stops.reduce(
      (value, stop) => value + VALUES[stop.good] * stop.quantity,
      0,
    );
    const oldRank =
      trained === destGood ? destination.district.trainingRank : 0;
    const coins = Math.round(tradeValue * 0.85) + 16 + (oldRank === 3 ? 20 : 0);
    const trainingRank = Math.min(3, oldRank + 1);
    return {
      id: `charter-${round}-${variation}`,
      stops,
      coins,
      xp: 10 + Math.ceil(tradeValue / 8),
      trainingRank,
      ...(trainingRank === 3
        ? {
            platformCost: Math.min(100, Math.max(25, Math.round(coins * 0.45))),
          }
        : {}),
    };
  }
  return {
    round,
    selected: null,
    loaded: [0, 0],
    platformCargo: [0, 0],
    offers: [route(first, second, 0), route(second, first, 1)],
  };
}

export function getTradeBoard(town: Town) {
  return town.trade;
}

export function charterReady(board: TradeBoard) {
  const offer = board.offers.find(
    (candidate) => candidate.id === board.selected,
  );
  return Boolean(
    offer?.stops.every((stop, index) => board.loaded[index] >= stop.quantity),
  );
}

export function platformInvestments(town: Town, offer: TradeOffer) {
  const modes: PlatformMode[] = ['express', 'cooperative'];
  const cost = offer.platformCost;
  if (!cost || offer.trainingRank !== 3) return [];
  const installed = town.districts[offer.stops[1].district].platform;
  return modes.flatMap((mode) => {
    const same = installed?.mode === mode;
    if (same && installed.tier === 3) return [];
    // Switching services retains the constructed platform's physical tier.
    const tier = installed ? installed.tier + (same ? 1 : 0) : 1;
    const benefit =
      mode === 'express'
        ? `New production cycles in this district take ${tier * 10}% less time.`
        : `Local partners supply up to ${tier} extra cargo ${tier === 1 ? 'unit' : 'units'} with each local freight pickup.`;
    return [{ mode, tier, cost, coins: offer.coins - cost, benefit }];
  });
}

export function cargoForHarvest(
  town: Town,
  districtId: number,
  good: Good,
  amount: number,
) {
  const board = town.trade;
  const offer = board?.offers.find(
    (candidate) => candidate.id === board.selected,
  );
  const index =
    offer?.stops.findIndex(
      (stop) => stop.district === districtId && stop.good === good,
    ) ?? -1;
  if (!board || !offer || index < 0 || amount < 1)
    return { index, cargo: 0, platformCargo: 0 };
  const remaining = offer.stops[index].quantity - board.loaded[index];
  if (remaining === 0) return { index, cargo: 0, platformCargo: 0 };
  const platform = town.districts[districtId].platform;
  // A partner contribution must accompany at least one real harvested unit.
  const supplied =
    platform?.mode === 'cooperative'
      ? Math.min(platform.tier, remaining - 1)
      : 0;
  const cargo = Math.min(amount, remaining - supplied);
  return { index, cargo, platformCargo: supplied };
}

export function plotChangedDuringJob(
  before: Plot | null | undefined,
  after: Plot | null | undefined,
) {
  return (
    before?.kind !== after?.kind ||
    before?.level !== after?.level ||
    before?.readyAt !== after?.readyAt ||
    (before?.revision ?? 0) !== (after?.revision ?? 0)
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function whole(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function validPlot(value: unknown) {
  if (value === null) return true;
  return (
    record(value) &&
    typeof value.kind === 'string' &&
    Object.hasOwn(BUILDINGS, value.kind) &&
    whole(value.level) &&
    value.level > 0 &&
    (value.revision === undefined || whole(value.revision)) &&
    (whole(value.readyAt) || value.readyAt === null) &&
    (value.irrigated === undefined ||
      (value.irrigated === true &&
        value.cycleMs !== undefined &&
        value.kind !== 'bakery' &&
        value.kind !== 'creamery')) &&
    (value.cycleMs === undefined ||
      (whole(value.cycleMs) && value.cycleMs > 0 && value.readyAt !== null))
  );
}

function validOrder(value: unknown, index: number) {
  if (!record(value) || !record(value.needs)) return false;
  const needs = Object.entries(value.needs);
  return (
    value.slot === index &&
    typeof value.id === 'string' &&
    typeof value.resident === 'string' &&
    typeof value.title === 'string' &&
    whole(value.coins) &&
    whole(value.xp) &&
    needs.length > 0 &&
    needs.every(
      ([good, amount]) =>
        Object.hasOwn(GOODS, good) && whole(amount) && amount > 0,
    )
  );
}

function validTradeBoard(value: unknown, districts: District[]) {
  if (record(value) && value.platformCargo === undefined)
    value.platformCargo = [0, 0];
  if (
    !record(value) ||
    !whole(value.round) ||
    !value.round ||
    !Array.isArray(value.offers) ||
    value.offers.length !== 2 ||
    !Array.isArray(value.loaded) ||
    value.loaded.length !== 2 ||
    !value.loaded.every(whole) ||
    !Array.isArray(value.platformCargo) ||
    value.platformCargo.length !== 2
  )
    return false;
  const loaded = value.loaded;
  if (
    !value.platformCargo.every(
      (units, index) => whole(units) && (units === 0 || units < loaded[index]),
    )
  )
    return false;
  const ids = new Set<string>();
  for (const offer of value.offers) {
    if (
      !record(offer) ||
      typeof offer.id !== 'string' ||
      ids.has(offer.id) ||
      !whole(offer.coins) ||
      !whole(offer.xp) ||
      !whole(offer.trainingRank) ||
      offer.trainingRank < 1 ||
      offer.trainingRank > 3 ||
      (offer.platformCost !== undefined &&
        (!whole(offer.platformCost) ||
          offer.platformCost < 1 ||
          offer.platformCost >= offer.coins ||
          offer.trainingRank !== 3)) ||
      !Array.isArray(offer.stops) ||
      offer.stops.length !== 2
    )
      return false;
    ids.add(offer.id);
    for (const [i, stop] of offer.stops.entries()) {
      if (
        !record(stop) ||
        !whole(stop.district) ||
        !districts[stop.district] ||
        !whole(stop.quantity) ||
        !stop.quantity ||
        typeof stop.good !== 'string' ||
        !Object.hasOwn(GOODS, stop.good) ||
        !districts[stop.district].plots.some(
          (p) => p && BUILDINGS[p.kind].good === stop.good,
        ) ||
        (offer.id === value.selected && value.loaded[i] > stop.quantity)
      )
        return false;
    }
    if (offer.stops[0].district === offer.stops[1].district) return false;
  }
  if (value.selected === null)
    return value.loaded.every((amount) => amount === 0);
  return typeof value.selected === 'string' && ids.has(value.selected);
}

function validGathering(value: unknown) {
  if (
    !record(value) ||
    !whole(value.round) ||
    value.round < 1 ||
    !whole(value.progress) ||
    value.progress > REQUIRED_GATHERING_POINTS ||
    !whole(value.remaining)
  )
    return false;
  if (
    value.offered !== undefined &&
    (value.progress !== REQUIRED_GATHERING_POINTS ||
      !Array.isArray(value.offered) ||
      value.offered.length < 1 ||
      value.offered.length > 2 ||
      new Set(value.offered).size !== value.offered.length ||
      !value.offered.every(
        (kind) => typeof kind === 'string' && Object.hasOwn(GATHERINGS, kind),
      ))
  )
    return false;
  if (value.active === null) return value.remaining === 0;
  return (
    typeof value.active === 'string' &&
    Object.hasOwn(GATHERINGS, value.active) &&
    value.progress === 0 &&
    value.remaining > 0 &&
    value.remaining <= GATHERING_COLLECTIONS
  );
}

export function decodeTown(raw: string | null): Town | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value) || value.version !== 1 || !record(value.inventory))
      return null;
    // Old city walks already credited the town balances when completed.
    delete value.walks;
    delete value.pendingWalks;
    if (typeof value.generation === 'undefined') value.generation = 0;
    const counts = [
      'revision',
      'generation',
      'coins',
      'xp',
      'activeDistrict',
      'delivered',
      'harvests',
      'built',
    ];
    const inventory = value.inventory;
    if (
      !counts.every((key) => whole(value[key])) ||
      Object.keys(inventory).length !== Object.keys(GOODS).length ||
      !Object.keys(GOODS).every((good) => whole(inventory[good]))
    )
      return null;
    if (
      !Array.isArray(value.districts) ||
      !value.districts.length ||
      !value.districts[value.activeDistrict as number]
    )
      return null;
    for (const [index, district] of value.districts.entries()) {
      if (
        !record(district) ||
        district.id !== index ||
        !Array.isArray(district.plots) ||
        district.plots.length !== PLOTS_PER_DISTRICT ||
        !district.plots.every(validPlot)
      )
        return null;
      if (district.civicStage === undefined) district.civicStage = 0;
      if (!whole(district.civicStage)) return null;
      if (district.terrain === undefined) district.terrain = index % 3;
      if (!whole(district.terrain) || district.terrain > 3) return null;
      if (district.gathering === undefined)
        district.gathering = firstGathering(index);
      if (!validGathering(district.gathering)) return null;
      if (district.commons === undefined) district.commons = null;
      if (!validCommons(district.commons, index)) return null;
      if (district.trainedGood === undefined) district.trainedGood = null;
      if (district.trainingRank === undefined) district.trainingRank = 0;
      if (district.network === undefined) district.network = emptyNetwork();
      else if (record(district.network)) {
        if (district.network.ferry === undefined) district.network.ferry = 0;
        if (district.network.parcels === undefined)
          district.network.parcels = 0;
      }
      if (district.platform === undefined) district.platform = null;
      if (
        district.platform !== null &&
        (!record(district.platform) ||
          !['express', 'cooperative'].includes(
            String(district.platform.mode),
          ) ||
          !whole(district.platform.tier) ||
          district.platform.tier < 1 ||
          district.platform.tier > 3)
      )
        return null;
      if (
        !whole(district.trainingRank) ||
        district.trainingRank > 3 ||
        (district.trainingRank === 0) !== (district.trainedGood === null) ||
        (district.trainedGood !== null &&
          (typeof district.trainedGood !== 'string' ||
            !Object.hasOwn(GOODS, district.trainedGood)))
      )
        return null;
    }
    if (
      !Array.isArray(value.orders) ||
      value.orders.length !== 3 ||
      !value.orders.every(validOrder)
    )
      return null;
    if (value.recentResidents === undefined) value.recentResidents = [];
    if (
      !Array.isArray(value.recentResidents) ||
      value.recentResidents.length > 8 ||
      !value.recentResidents.every((name) => typeof name === 'string') ||
      new Set(value.recentResidents).size !== value.recentResidents.length
    )
      return null;
    const town = value as unknown as Town;
    if (value.crew === undefined)
      town.crew = emptyCrew(town.districts[0].plots[0]?.readyAt ?? 0);
    migrateCrew(town.crew);
    if (!validCrew(town.crew, town)) return null;
    if (value.trail === undefined) town.trail = emptyTrail();
    if (
      !validTrail(town.trail) ||
      (town.trail.last && !town.districts[town.trail.last.district])
    )
      return null;
    if (value.journal === undefined) town.journal = emptyJournal();
    if (!validJournal(town.journal, town.districts)) return null;
    for (const order of town.orders) {
      if (order.resident === 'Maya')
        order.resident = order.title === 'A treat for Mochi' ? 'Hazel' : 'Bea';
    }
    if (!validNetworks(town.districts)) return null;
    if (
      value.region === undefined ||
      (value.region === null &&
        town.districts.length > 1 &&
        town.districts.every((d) => d.network.active === null))
    )
      town.region = nextRegion(town.districts, 1, null);
    if (!validRegion(town.region, town.districts)) return null;
    normalizeRegionalGoals(town);
    if (value.trade == null)
      town.trade =
        town.districts.length > 1 ? nextTradeBoard(town.districts, 1) : null;
    else if (!validTradeBoard(value.trade, town.districts)) return null;
    return town;
  } catch {
    return null;
  }
}
