import { getCivicProject } from './civic.ts';
import {
  getResidentRequest,
  nextResidentRequest,
  SUPPER_REQUEST,
  ORCHARD_REQUEST,
  FERRY_REQUEST,
} from './resident-requests.ts';
export { getCivicProject } from './civic.ts';
import {
  changeCrew,
  civicGrantDue,
  emptyCrew,
  mayaReservedFor,
  migrateCrew,
  validCrew,
  type CrewAction,
  type CrewState,
} from './crew.ts';
import {
  changeCommons,
  validCommons,
  type CommonsAction,
  type CommonsState,
} from './commons.ts';
import {
  emptyTrail,
  validTrail,
  finishTrail,
  type TrailRecord,
} from './mochi-trail.ts';
import {
  emptyJournal,
  journalAction,
  progressOuting,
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
  regionalProgress,
  REGIONAL_WORKS,
  normalizeRegionalGoals,
  validNetworks,
  validRegion,
  WORK_STOCK,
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

interface GatheringState {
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
const REQUIRED_GATHERING_POINTS = 5;
const GATHERING_COLLECTIONS = 4;

function firstGathering(districtId: number): GatheringState {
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

function gatheringChoices(town: Town, district: District) {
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

function startCycle(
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

function parcelOrder(order: Order, district: District) {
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

function workshop(kind: BuildingKind) {
  return Object.keys(BUILDINGS[kind].inputs).length > 0;
}

function createPlot(
  kind: BuildingKind,
  now: number,
  districtId: District | number = 0,
): Plot {
  const plot: Plot = { kind, level: 1, readyAt: null };
  return workshop(kind) ? plot : startCycle(plot, districtId, now, false);
}

function makeOrder(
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

function availableGoods(districts: District[]) {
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

function nextTradeBoard(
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

function loadCargo(town: Town, districtId: number, good: Good, amount: number) {
  const { index, cargo, platformCargo } = cargoForHarvest(
    town,
    districtId,
    good,
    amount,
  );
  const current = town.trade;
  if (!current || !cargo) return { board: current, cargo, platformCargo };
  const loaded: [number, number] = [...current.loaded];
  const partners: [number, number] = [...current.platformCargo];
  loaded[index] += cargo + platformCargo;
  partners[index] += platformCargo;
  return {
    board: { ...current, loaded, platformCargo: partners },
    cargo,
    platformCargo,
  };
}

function refillOrder(
  town: Town,
  slot: number,
  district: District,
  recentResidents: string[],
) {
  const serial = town.delivered + 1;
  const sustainable = availableGoods(town.districts);
  // An older or hand-authored workshop-only map can exhaust its stored ingredients.
  // A wheat-field request still has a construction path in its next district.
  const goods: Good[] = sustainable.length ? sustainable : ['wheat'];
  // Keep one simple grower's order on the board, and spread demand across
  // goods. A player can reserve milk for cheese without stalling every order.
  const eligible =
    slot === 0
      ? goods.filter(
          (good) => good === 'wheat' || good === 'apples' || good === 'milk',
        )
      : goods;
  const otherRequests = new Set(
    town.orders
      .filter((order) => order.slot !== slot)
      .map((order) => Object.keys(order.needs)[0]),
  );
  const missing = eligible.filter((good) => !otherRequests.has(good));
  const choices = missing.length ? missing : eligible;
  const good = choices[(serial + slot * 2) % choices.length];
  const scale = Math.min(8, Math.floor(getLevel(town.xp) / 3));
  const quantity = 2 + ((Math.floor(serial / 2) + slot) % (2 + scale));
  const extra =
    scale && slot !== 0 && serial % 3 === 0
      ? goods[(goods.indexOf(good) + 1) % goods.length]
      : undefined;
  const story = nextResidentRequest(
    good,
    serial,
    slot,
    district,
    town.orders,
    recentResidents,
  );
  return makeOrder(slot, serial, good, quantity, story, extra);
}

function changeBasket(
  inventory: Town['inventory'],
  basket: Basket,
  sign: number,
) {
  const next = { ...inventory };
  for (const good of Object.keys(basket) as Good[]) {
    next[good] += sign * (basket[good] ?? 0);
  }
  return next;
}

interface Transition extends ActionResult {
  town: Town;
}

function reject(town: Town, message: string): Transition {
  return { town, ok: false, message };
}

function commit(
  town: Town,
  patch: Partial<Town>,
  message: string,
  harvest?: ActionResult['harvest'],
): Transition {
  return {
    ok: true,
    town: { ...town, ...patch, revision: town.revision + 1 },
    message,
    harvest,
  };
}

type LocalWork = 'build' | 'upgrade' | 'collect' | 'produce' | 'fundProject';
function advanceGathering(
  town: Town,
  district: District,
  work: LocalWork,
): GatheringState {
  const gathering = district.gathering;
  if (gathering.active) {
    if (work !== 'collect') return gathering;
    const remaining = gathering.remaining - 1;
    return remaining
      ? { ...gathering, remaining }
      : { round: gathering.round + 1, active: null, progress: 0, remaining: 0 };
  }
  const points = work === 'collect' || work === 'produce' ? 1 : 2;
  const progress = Math.min(
    REQUIRED_GATHERING_POINTS,
    gathering.progress + points,
  );
  if (progress === REQUIRED_GATHERING_POINTS) {
    return {
      ...gathering,
      progress,
      offered: gathering.offered ?? gatheringChoices(town, district),
    };
  }
  return { ...gathering, progress };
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

function completeCivicStage(town: Town, districtId: number) {
  const districts = town.districts.slice();
  const district = districts[districtId];
  districts[districtId] = {
    ...district,
    civicStage: district.civicStage + 1,
    gathering: advanceGathering(town, district, 'fundProject'),
  };
  return districts;
}

function replacePlot(
  town: Town,
  districtId: number,
  index: number,
  plot: Plot,
  work: LocalWork,
) {
  const districts = town.districts.slice();
  const plots = districts[districtId].plots.slice();
  // An idle workshop can start and finish an entire batch while another tab
  // is asleep, returning to exactly the same kind, level and null deadline.
  const revision = (plots[index]?.revision ?? 0) + 1;
  plots[index] = { ...plot, revision };
  const district = { ...districts[districtId], plots };
  districts[districtId] = {
    ...district,
    gathering: advanceGathering(town, district, work),
  };
  return districts;
}

export function applyAction(
  town: Town,
  action: TownAction,
  now: number,
): Transition {
  const result = transitionTown(town, action, now);
  progressOuting(town, result, action);
  if (!result.ok || result.town === town || !town.region) return result;
  const next = regionalProgress(town, action);
  if (next !== town.region && next) {
    result.town.region = next;
    if (next.goals.every((goal) => goal.progress === goal.required))
      result.message += ' Your region is ready to commission a public work.';
  }
  return result;
}

function transitionTown(
  town: Town,
  action: TownAction,
  now: number,
): Transition {
  const reserved = mayaReservedFor(town, action);
  if (reserved)
    return reject(
      town,
      `Maya is working on “${reserved}”. Open Crew shifts on the Village board to advance time or withdraw.`,
    );
  if (
    action.type === 'chooseCrewPriority' ||
    action.type === 'hireCrew' ||
    action.type === 'assignCrew' ||
    action.type === 'releaseCrew' ||
    action.type === 'advanceCrew' ||
    action.type === 'takeOffice' ||
    action.type === 'issueDirective'
  ) {
    const { patch, message } = changeCrew(town, action);
    if (!patch) return reject(town, message);
    if (patch.crew && civicGrantDue(town.crew, patch.crew)) {
      const project = getCivicProject(town, 0);
      const bulletin = `${message} A council grant completed the ${project.title.toLowerCase()} in Riverbend. Local harvests now pay ${3 + project.harvestBonus} coins.`;
      return commit(
        town,
        {
          ...patch,
          crew: { ...patch.crew, bulletin },
          districts: completeCivicStage(town, 0),
        },
        bulletin,
      );
    }
    return commit(town, patch, message);
  }
  if (
    action.type === 'stockCommons' ||
    action.type === 'joinCommons' ||
    action.type === 'openCommons' ||
    action.type === 'visitCommons'
  ) {
    const { patch, message } = changeCommons(town, action);
    return patch ? commit(town, patch, message) : reject(town, message);
  }
  if (
    action.type === 'startOuting' ||
    action.type === 'deliverOuting' ||
    action.type === 'abandonOuting' ||
    action.type === 'claimOuting' ||
    action.type === 'wearKeepsake'
  )
    return journalAction(town, action);
  if (action.type === 'sniffTrail') {
    const find = finishTrail(town, action);
    if (!find) return reject(town, 'That scent has faded.');
    return commit(
      town,
      {
        trail: find.trail,
        coins: town.coins + find.coins,
        xp: town.xp + find.xp,
      },
      find.message,
    );
  }
  if (action.type === 'commissionWork') {
    const region = getRegion(town);
    if (
      !region?.ready ||
      action.chapter !== region.chapter ||
      !region.choices.some((choice) => choice.kind === action.kind)
    )
      return reject(
        town,
        'Complete both current chapter goals before commissioning a public work.',
      );
    const districts = town.districts.slice();
    const [a, b] = region.goals.map((goal) => goal.district);
    for (const [id, partner] of [
      [a, b],
      [b, a],
    ]) {
      const district = districts[id];
      const network = district.network;
      const rank = network[action.kind] + 1;
      const stock = WORK_STOCK[action.kind];
      districts[id] = {
        ...district,
        network: {
          ...network,
          [action.kind]: rank,
          [stock]: Math.min(networkCapacity(rank), network[stock] + 1),
          active: action.kind,
          partner,
        },
      };
    }
    const lastWork = {
      chapter: region.chapter,
      kind: action.kind,
      districts: [a, b] as [number, number],
    };
    return commit(
      town,
      {
        districts,
        region: nextRegion(districts, region.chapter + 1, lastWork),
      },
      `${REGIONAL_WORKS[action.kind].name} opened between ${districtName(a)} and ${districtName(b)}. Their gatherings now send ${WORK_STOCK[action.kind]} to each other.`,
    );
  }
  if (
    action.type === 'acceptCharter' ||
    action.type === 'cancelCharter' ||
    action.type === 'dispatchCharter'
  ) {
    const board = town.trade;
    const offer = board?.offers.find((candidate) => candidate.id === action.id);
    if (!board || !offer)
      return reject(town, 'Review the current regional charters.');
    if (action.type === 'acceptCharter') {
      if (board.selected)
        return reject(town, 'Finish or cancel your active charter first.');
      return commit(
        town,
        { trade: { ...board, selected: offer.id } },
        'Charter accepted. Matching local harvests will load the cargo.',
      );
    }
    if (board.selected !== offer.id)
      return reject(town, 'This charter is no longer active.');
    if (action.type === 'cancelCharter') {
      const inventory = { ...town.inventory };
      offer.stops.forEach((stop, index) => {
        inventory[stop.good] +=
          board.loaded[index] - board.platformCargo[index];
      });
      return commit(
        town,
        {
          inventory,
          trade: {
            ...board,
            selected: null,
            loaded: [0, 0],
            platformCargo: [0, 0],
          },
        },
        'Charter canceled. Reserved cargo returned to storage.',
      );
    }
    if (!charterReady(board))
      return reject(
        town,
        'Collect the remaining cargo in each listed district.',
      );
    const investment = action.investment
      ? platformInvestments(town, offer).find(
          (option) => option.mode === action.investment,
        )
      : undefined;
    if (action.investment && !investment)
      return reject(town, 'Review the available freight platform services.');
    const payout = investment?.coins ?? offer.coins;
    const destination = offer.stops[1];
    const districts = town.districts.slice();
    districts[destination.district] = {
      ...districts[destination.district],
      trainedGood: destination.good,
      trainingRank: offer.trainingRank,
      platform: investment
        ? { mode: investment.mode, tier: investment.tier }
        : districts[destination.district].platform,
    };
    return commit(
      town,
      {
        districts,
        coins: town.coins + payout,
        xp: town.xp + offer.xp,
        trade: nextTradeBoard(districts, board.round + 1),
      },
      `Charter delivered! +${payout} coins · +${offer.xp} XP. ${districtName(destination.district)} produces +${offer.trainingRank} ${GOODS[destination.good].toLowerCase()} per batch.${investment ? ` Freight platform service updated. ${investment.benefit}` : ''}`,
    );
  }
  if (action.type === 'hostGathering') {
    const district = town.districts[action.district];
    if (!district) return reject(town, 'Choose a district you own.');
    const offer = getGathering(town, action.district);
    if (
      !offer.ready ||
      offer.round !== action.round ||
      !offer.choices.includes(action.kind)
    ) {
      return reject(
        town,
        'Check the current gathering choices in this district.',
      );
    }
    const districts = town.districts.slice();
    districts[action.district] = {
      ...district,
      gathering: {
        round: offer.round,
        progress: 0,
        active: action.kind,
        remaining: GATHERING_COLLECTIONS,
      },
    };
    let delivery = '';
    const { active, partner } = district.network;
    if (active && partner !== null) {
      const receiving = districts[partner];
      const stock = WORK_STOCK[active];
      const amount = Math.min(
        networkDelivery(district.network[active]),
        networkCapacity(receiving.network[active]) - receiving.network[stock],
      );
      if (amount > 0) {
        districts[partner] = {
          ...receiving,
          network: {
            ...receiving.network,
            [stock]: receiving.network[stock] + amount,
          },
        };
        delivery = ` Sent ${amount} ${WORK_STOCK[active]} to ${districtName(partner)}.`;
      }
    }
    return commit(
      town,
      { districts },
      `${GATHERINGS[action.kind].name} is underway in ${districtName(action.district)}!${delivery}`,
    );
  }
  if (action.type === 'sell') {
    if (
      !Object.hasOwn(GOODS, action.good) ||
      !Number.isSafeInteger(action.quantity) ||
      action.quantity <= 0 ||
      town.inventory[action.good] < action.quantity
    )
      return reject(town, 'Choose goods from your inventory.');
    const proceeds = salePrice(action.good) * action.quantity;
    return commit(
      town,
      {
        coins: town.coins + proceeds,
        inventory: {
          ...town.inventory,
          [action.good]: town.inventory[action.good] - action.quantity,
        },
      },
      `Sold ${action.quantity} ${GOODS[action.good].toLowerCase()} for ${proceeds} coins.`,
    );
  }
  if (action.type === 'fundProject') {
    const district = town.districts[action.district];
    if (!district) return reject(town, 'Choose a district you own.');
    const project = getCivicProject(town, action.district);
    if (project.stage !== action.stage)
      return reject(town, 'This project has already been funded.');
    if (getLevel(town.xp) < project.level)
      return reject(town, `Reach level ${project.level} to fund this project.`);
    if (town.coins < project.cost || !canAfford(town.inventory, project.needs))
      return reject(town, 'Gather the project goods and coins first.');
    const districts = completeCivicStage(town, action.district);
    return commit(
      town,
      {
        coins: town.coins - project.cost,
        xp: town.xp + project.xp,
        inventory: changeBasket(town.inventory, project.needs, -1),
        districts,
      },
      `${project.title} complete! Harvests here now pay ${3 + project.harvestBonus} coins.`,
    );
  }
  if (action.type === 'visit') {
    if (!town.districts[action.district])
      return reject(town, 'Claim this district to visit.');
    if (action.district === town.activeDistrict)
      return { town, ok: true, message: districtName(action.district) };
    return commit(
      town,
      { activeDistrict: action.district },
      `Welcome to ${districtName(action.district)}.`,
    );
  }

  if (action.type === 'expand') {
    const cost = expansionCost(town);
    if (town.coins < cost)
      return reject(town, `Earn ${cost - town.coins} more coins to expand.`);
    const id = town.districts.length;
    const plots: District['plots'] = Array(PLOTS_PER_DISTRICT).fill(null);
    const kind = id % 2 ? 'orchard' : 'field';
    plots[(id * 5) % PLOTS_PER_DISTRICT] = {
      ...createPlot(kind, now),
      readyAt: now,
    };
    const districts: District[] = [
      ...town.districts,
      {
        id,
        terrain: (id % 4) as District['terrain'],
        civicStage: 0,
        plots,
        gathering: firstGathering(id),
        commons: null,
        trainedGood: null,
        trainingRank: 0,
        platform: null,
        network: emptyNetwork(),
      },
    ];
    return commit(
      town,
      {
        coins: town.coins - cost,
        xp: town.xp + 24,
        activeDistrict: id,
        districts,
        trade: town.trade ?? nextTradeBoard(districts, 1),
        region: town.region ?? nextRegion(districts, 1, null),
      },
      `${districtName(id)} is yours. Its first harvest is ready!`,
    );
  }

  if (action.type === 'deliver') {
    if (action.district !== undefined && !town.districts[action.district])
      return reject(town, 'Visit a district you own to fill its orders.');
    const order = town.orders[action.slot];
    if (!order || (action.id && order.id !== action.id))
      return reject(town, 'This order has already been filled.');
    if (
      action.reward !== undefined &&
      action.reward !== 'coins' &&
      action.reward !== 'exchange'
    )
      return reject(town, 'Choose one of the rewards this resident offers.');
    const exchange =
      action.reward === 'exchange' ? getResidentRequest(order).exchange : null;
    if (action.reward === 'exchange' && (!exchange || action.id !== order.id))
      return reject(
        town,
        'Review this resident’s current exchange before delivering.',
      );
    const local = town.districts[action.district ?? town.activeDistrict];
    const fulfilled = parcelOrder(order, local);
    const parcels = fulfilled !== order;
    if (
      action.expectedParcel !== undefined &&
      action.expectedParcel !== parcels
    )
      return reject(
        town,
        'The available ferry parcels changed. Review the goods for this order.',
      );
    let districts = town.districts;
    if (!canAfford(town.inventory, fulfilled.needs))
      return reject(town, 'Gather the requested goods first.');
    if (parcels) {
      districts = districts.slice();
      districts[local.id] = {
        ...local,
        network: { ...local.network, parcels: local.network.parcels - 1 },
      };
    }
    const orders = town.orders.slice();
    const recentResidents = [
      order.resident,
      ...town.recentResidents.filter((name) => name !== order.resident),
    ].slice(0, 8);
    orders[action.slot] = refillOrder(
      town,
      action.slot,
      local,
      recentResidents,
    );
    const inventory = changeBasket(town.inventory, fulfilled.needs, -1);
    const coins = exchange?.coins ?? order.coins;
    if (exchange) inventory[exchange.good] += exchange.quantity;
    return commit(
      town,
      {
        inventory,
        districts,
        orders,
        coins: town.coins + coins,
        xp: town.xp + order.xp,
        recentResidents,
        delivered: town.delivered + 1,
      },
      `Delivered to ${order.resident}! +${coins} coins${exchange ? ` · +${exchange.quantity} ${exchange.good}` : ''} · +${order.xp} XP${parcels ? ' · 1 ferry parcel used' : ''}`,
    );
  }

  const districtId = action.district ?? town.activeDistrict;
  const district = town.districts[districtId];
  if (
    !district ||
    !Number.isInteger(action.plot) ||
    action.plot < 0 ||
    action.plot >= district.plots.length
  ) {
    return reject(town, 'Choose a town plot.');
  }
  const plot = district.plots[action.plot];

  if (action.type === 'build') {
    if (plot) return reject(town, 'This plot is already occupied.');
    const recipe = BUILDINGS[action.kind];
    if (!recipe) return reject(town, 'Choose a building.');
    if (getLevel(town.xp) < recipe.level)
      return reject(town, `Reach level ${recipe.level} to build here.`);
    if (town.coins < recipe.cost)
      return reject(
        town,
        `Earn ${recipe.cost - town.coins} more coins to build.`,
      );
    return commit(
      town,
      {
        districts: replacePlot(
          town,
          districtId,
          action.plot,
          createPlot(action.kind, now, district),
          'build',
        ),
        coins: town.coins - recipe.cost,
        xp: town.xp + 12,
        built: town.built + 1,
      },
      `${recipe.name} built. +12 XP`,
    );
  }

  if (!plot) return reject(town, 'Build on this plot first.');
  const recipe = BUILDINGS[plot.kind];

  if (action.type === 'upgrade') {
    const cost = upgradeCost(plot);
    if (town.coins < cost)
      return reject(town, `Earn ${cost - town.coins} more coins to upgrade.`);
    const improved = { ...plot, level: plot.level + 1 };
    return commit(
      town,
      {
        districts: replacePlot(
          town,
          districtId,
          action.plot,
          improved,
          'upgrade',
        ),
        coins: town.coins - cost,
        xp: town.xp + 8,
      },
      `${recipe.name} upgraded to level ${improved.level}.`,
    );
  }

  if (action.type === 'collect') {
    if (plot.readyAt === null || plot.readyAt > now)
      return reject(town, 'This harvest is still growing.');
    const count = productionAmount(plot, district, now);
    const { board, cargo, platformCargo } = loadCargo(
      town,
      districtId,
      recipe.good,
      count,
    );
    const next: Plot = workshop(plot.kind)
      ? { kind: plot.kind, level: plot.level, readyAt: null }
      : startCycle(plot, district, now);
    const coins = harvestCoins(district);
    const districts = replacePlot(
      town,
      districtId,
      action.plot,
      next,
      'collect',
    );
    if (!workshop(plot.kind) && district.network.water > 0) {
      districts[districtId].network = {
        ...district.network,
        water: district.network.water - 1,
      };
    }
    return commit(
      town,
      {
        inventory: {
          ...town.inventory,
          [recipe.good]: town.inventory[recipe.good] + count - cargo,
        },
        trade: board,
        districts,
        xp: town.xp + 4,
        coins: town.coins + coins,
        harvests: town.harvests + 1,
      },
      cargo
        ? `Harvested ${count} ${GOODS[recipe.good].toLowerCase()} · ${cargo} freight${platformCargo ? ` + ${platformCargo} from partners` : ''}, ${count - cargo} storage · +${coins} coins · +4 XP`
        : `+${count} ${GOODS[recipe.good].toLowerCase()} · +${coins} coins · +4 XP`,
      {
        good: recipe.good,
        amount: count,
        cargo,
        ...(platformCargo ? { platformCargo } : {}),
      },
    );
  }

  if (plot.readyAt !== null)
    return reject(town, 'Production is already underway.');
  const inputs = productionInputs(plot, district);
  if (!canAfford(town.inventory, inputs))
    return reject(town, 'Gather the recipe ingredients first.');
  const districts = replacePlot(
    town,
    districtId,
    action.plot,
    startCycle(plot, district, now),
    'produce',
  );
  if (district.network.supplies > 0) {
    districts[districtId].network = {
      ...district.network,
      supplies: district.network.supplies - 1,
    };
  }
  return commit(
    town,
    {
      inventory: changeBasket(town.inventory, inputs, -1),
      districts,
    },
    `${recipe.name} started making ${GOODS[recipe.good].toLowerCase()}.`,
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
