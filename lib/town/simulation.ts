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
}

export interface District {
  id: number;
  plots: (Plot | null)[];
  civicStage: number;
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
  delivered: number;
  harvests: number;
  built: number;
  walks: number;
  pendingWalks: string[];
}

export type TownAction =
  | { type: 'build'; plot: number; kind: BuildingKind; district?: number }
  | { type: 'collect' | 'produce' | 'upgrade'; plot: number; district?: number }
  | { type: 'deliver'; slot: number; id?: string }
  | { type: 'sell'; good: Good; quantity: number }
  | { type: 'fundProject'; district: number; stage: number }
  | { type: 'beginWalk'; token: string }
  | { type: 'walkReward'; token: string }
  | { type: 'expand' }
  | { type: 'visit'; district: number };

export interface ActionResult {
  ok: boolean;
  message: string;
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
const REQUESTS: Record<Good, [string, string][]> = {
  wheat: [
    ['Maya', 'The morning market'],
    ['Otis', 'Flour for the mill'],
    ['Alma', 'A basket for the inn'],
  ],
  apples: [
    ['June', 'Orchard picnic'],
    ['Maya', 'A treat for Mochi'],
    ['Hazel', 'Sunday apple pie'],
  ],
  bread: [
    ['Theo', 'Bread for the ferry'],
    ['Bea', 'A breakfast basket'],
    ['June', 'The supper table'],
  ],
  milk: [
    ['Alma', 'Milk for the inn'],
    ['Hazel', 'The ice cream cart'],
    ['Bea', 'Morning coffee'],
  ],
  cheese: [
    ['Otis', 'A ploughman’s lunch'],
    ['Theo', 'Cheese for the ferry'],
    ['June', 'The picnic hamper'],
  ],
};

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

const CIVIC_PROJECTS: { title: string; description: string; needs: Basket }[] =
  [
    {
      title: 'Riverside market',
      description:
        'Fit out the waterside stalls so growers can sell their harvest.',
      needs: { wheat: 3, apples: 2 },
    },
    {
      title: 'Festival pavilion',
      description:
        'Give local musicians a summer stage and stock the picnic tables.',
      needs: { wheat: 4, bread: 2 },
    },
    {
      title: 'Town conservatory',
      description:
        'Raise a glasshouse where the gardeners can share their seedlings.',
      needs: { apples: 4, bread: 3 },
    },
    {
      title: 'Harvest fair',
      description: 'Bring the growers together for the district harvest fair.',
      needs: { wheat: 6, apples: 4 },
    },
    {
      title: 'Lantern parade',
      description: 'Help the bakers feed the families along the lantern walk.',
      needs: { bread: 4, milk: 2 },
    },
    {
      title: 'Winter garden',
      description:
        'Plant an all-season garden and prepare lunch for the volunteers.',
      needs: { apples: 4, cheese: 2 },
    },
  ];

export function getCivicProject(town: Town, districtId = town.activeDistrict) {
  const completed = town.districts[districtId].civicStage;
  const projectIndex = completed < 3 ? completed : 3 + ((completed - 3) % 3);
  const tier = Math.max(0, Math.floor((completed - 3) / 3));
  const definition = CIVIC_PROJECTS[projectIndex];
  const needs: Basket = {};
  for (const good of Object.keys(definition.needs) as Good[]) {
    needs[good] = (definition.needs[good] ?? 0) + tier;
  }
  return {
    title: definition.title,
    description: definition.description,
    needs,
    stage: completed + 1,
    level: Math.min(6, completed + 2),
    cost: 65 + 35 * completed,
    xp: 20 + completed * 2,
    harvestBonus: (completed + 1) * 2,
  };
}

export function upgradeCost(plot: Plot) {
  return Math.round(BUILDINGS[plot.kind].cost * (0.55 + plot.level * 0.25));
}

export function productionAmount(plot: Plot) {
  return BUILDINGS[plot.kind].yield + plot.level - 1;
}

export function productionDuration(plot: Plot, districtId = 0) {
  const definition = BUILDINGS[plot.kind];
  const localMultiplier =
    districtSpecialty(districtId) === definition.good ? 0.75 : 1;
  return Math.round(
    (definition.duration * localMultiplier) /
      (1 + Math.min(6, plot.level - 1) * 0.12),
  );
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

export function getOrders(town: Town) {
  return town.orders;
}

export function canAfford(inventory: Record<Good, number>, needs: Basket) {
  return (Object.keys(needs) as Good[]).every(
    (good) => inventory[good] >= (needs[good] ?? 0),
  );
}

function workshop(kind: BuildingKind) {
  return Object.keys(BUILDINGS[kind].inputs).length > 0;
}

function createPlot(kind: BuildingKind, now: number, districtId = 0): Plot {
  const plot: Plot = { kind, level: 1, readyAt: null };
  if (!workshop(kind))
    plot.readyAt = now + productionDuration(plot, districtId);
  return plot;
}

function makeOrder(
  slot: number,
  serial: number,
  good: Good,
  quantity: number,
  variant: number,
  extra?: Good,
): Order {
  const [resident, title] = REQUESTS[good][variant % REQUESTS[good].length];
  const needs: Basket = { [good]: quantity };
  let value = VALUES[good] * quantity;
  if (extra && extra !== good) {
    needs[extra] = 1;
    value += VALUES[extra];
  }
  return {
    slot,
    id: `${slot}-${serial}`,
    resident,
    title,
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
        civicStage: 0,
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
      makeOrder(0, 0, 'wheat', 3, 0),
      makeOrder(1, 0, 'apples', 2, 0),
      makeOrder(2, 0, 'bread', 2, 0),
    ],
    delivered: 0,
    harvests: 0,
    built: 0,
    walks: 0,
    pendingWalks: [],
  };
}

function availableGoods(town: Town) {
  const kinds = new Set<BuildingKind>();
  for (const district of town.districts) {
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

function refillOrder(town: Town, slot: number) {
  const serial = town.delivered + 1;
  const goods = availableGoods(town);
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
  const offers = REQUESTS[good];
  const first = (Math.floor(serial / goods.length) + slot) % offers.length;
  const activeTitles = new Set(town.orders.map((order) => order.title));
  const choicesByTitle = offers.map((_, i) => (first + i) % offers.length);
  const variant =
    choicesByTitle.find((i) => !activeTitles.has(offers[i][1])) ?? first;
  return makeOrder(slot, serial, good, quantity, variant, extra);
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

function commit(town: Town, patch: Partial<Town>, message: string): Transition {
  return {
    ok: true,
    town: { ...town, ...patch, revision: town.revision + 1 },
    message,
  };
}

function replacePlot(
  town: Town,
  districtId: number,
  index: number,
  plot: Plot,
) {
  const districts = town.districts.slice();
  const plots = districts[districtId].plots.slice();
  plots[index] = plot;
  districts[districtId] = { ...districts[districtId], plots };
  return districts;
}

export function applyAction(
  town: Town,
  action: TownAction,
  now: number,
): Transition {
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
    const districts = town.districts.slice();
    districts[action.district] = { ...district, civicStage: project.stage };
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
  if (action.type === 'beginWalk') {
    if (!action.token || action.token.length > 80)
      return reject(town, 'Start a new walk.');
    if (town.pendingWalks.includes(action.token))
      return { ok: true, town, message: 'Walk started.' };
    // Keep abandoned walks from accumulating in a long-running town.
    return commit(
      town,
      { pendingWalks: [...town.pendingWalks.slice(-15), action.token] },
      'Walk started.',
    );
  }
  if (action.type === 'walkReward') {
    if (!town.pendingWalks.includes(action.token))
      return reject(town, 'This walk has no pending town reward.');
    return commit(
      town,
      {
        pendingWalks: town.pendingWalks.filter(
          (token) => token !== action.token,
        ),
        walks: town.walks + 1,
        xp: town.xp + 14,
        coins: town.coins + 35,
      },
      'Good walk! +35 town coins · +14 XP',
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
    return commit(
      town,
      {
        coins: town.coins - cost,
        xp: town.xp + 24,
        activeDistrict: id,
        districts: [...town.districts, { id, civicStage: 0, plots }],
      },
      `${districtName(id)} is yours. Its first harvest is ready!`,
    );
  }

  if (action.type === 'deliver') {
    const order = town.orders[action.slot];
    if (!order || (action.id && order.id !== action.id))
      return reject(town, 'This order has already been filled.');
    if (!canAfford(town.inventory, order.needs))
      return reject(town, 'Gather the requested goods first.');
    const orders = town.orders.slice();
    orders[action.slot] = refillOrder(town, action.slot);
    return commit(
      town,
      {
        inventory: changeBasket(town.inventory, order.needs, -1),
        orders,
        coins: town.coins + order.coins,
        xp: town.xp + order.xp,
        delivered: town.delivered + 1,
      },
      `Delivered to ${order.resident}! +${order.coins} coins · +${order.xp} XP`,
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
          createPlot(action.kind, now, districtId),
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
        districts: replacePlot(town, districtId, action.plot, improved),
        coins: town.coins - cost,
        xp: town.xp + 8,
      },
      `${recipe.name} upgraded to level ${improved.level}.`,
    );
  }

  if (action.type === 'collect') {
    if (plot.readyAt === null || plot.readyAt > now)
      return reject(town, 'This harvest is still growing.');
    const count = productionAmount(plot);
    const next = {
      ...plot,
      readyAt: workshop(plot.kind)
        ? null
        : now + productionDuration(plot, districtId),
    };
    const coins = 3 + district.civicStage * 2;
    return commit(
      town,
      {
        inventory: {
          ...town.inventory,
          [recipe.good]: town.inventory[recipe.good] + count,
        },
        districts: replacePlot(town, districtId, action.plot, next),
        xp: town.xp + 4,
        coins: town.coins + coins,
        harvests: town.harvests + 1,
      },
      `+${count} ${GOODS[recipe.good].toLowerCase()} · +${coins} coins · +4 XP`,
    );
  }

  if (plot.readyAt !== null)
    return reject(town, 'Production is already underway.');
  if (!canAfford(town.inventory, recipe.inputs))
    return reject(town, 'Gather the recipe ingredients first.');
  return commit(
    town,
    {
      inventory: changeBasket(town.inventory, recipe.inputs, -1),
      districts: replacePlot(town, districtId, action.plot, {
        ...plot,
        readyAt: now + productionDuration(plot, districtId),
      }),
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
    (whole(value.readyAt) || value.readyAt === null)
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

export function decodeTown(raw: string | null): Town | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value) || value.version !== 1 || !record(value.inventory))
      return null;
    if (typeof value.walks === 'undefined') value.walks = 0;
    if (typeof value.pendingWalks === 'undefined') value.pendingWalks = [];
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
      'walks',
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
    }
    if (
      !Array.isArray(value.orders) ||
      value.orders.length !== 3 ||
      !value.orders.every(validOrder)
    )
      return null;
    if (
      !Array.isArray(value.pendingWalks) ||
      !value.pendingWalks.every((t) => typeof t === 'string' && t.length <= 80)
    )
      return null;
    return value as unknown as Town;
  } catch {
    return null;
  }
}
