import {
  BUILDINGS,
  GATHERINGS,
  GATHERING_COLLECTIONS,
  GOODS,
  PLOTS_PER_DISTRICT,
  REQUIRED_GATHERING_POINTS,
  availableGoods,
  canAfford,
  cargoForHarvest,
  charterReady,
  createPlot,
  districtName,
  expansionCost,
  firstGathering,
  gatheringChoices,
  getGathering,
  getLevel,
  harvestCoins,
  makeOrder,
  nextTradeBoard,
  parcelOrder,
  platformInvestments,
  productionAmount,
  productionInputs,
  salePrice,
  startCycle,
  type ActionResult,
  type Basket,
  type District,
  type GatheringState,
  type Good,
  type Plot,
  type Town,
  type TownAction,
  upgradeCost,
  workshop,
} from './town-state.ts';
import { journalAction, progressOuting } from './journal-actions.ts';
import {
  REGIONAL_WORKS,
  WORK_STOCK,
  emptyNetwork,
  getRegion,
  networkCapacity,
  networkDelivery,
  nextRegion,
  regionalProgress,
} from './region.ts';
import { civicGrantDue, mayaReservedFor } from './crew.ts';
import { changeCrew } from './crew-actions.ts';
import { getCivicProject } from './civic.ts';
import { changeCommons } from './commons-actions.ts';
import { finishTrail } from './mochi-trail.ts';
import {
  getResidentRequest,
  isIonasFerry,
  nextResidentRequest,
} from './resident-requests.ts';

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
  // The first wheat harvest leaves enough for a grower's request after supper.
  // Once the board is open, vary the work in the slot the player just filled.
  const previous = Object.keys(town.orders[slot].needs)[0];
  const different = eligible.filter((good) => good !== previous);
  const rotation =
    (serial === 1 && slot === 0) || !different.length ? eligible : different;
  const otherRequests = new Set(
    town.orders
      .filter((order) => order.slot !== slot)
      .map((order) => Object.keys(order.needs)[0]),
  );
  const missing = rotation.filter((good) => !otherRequests.has(good));
  const choices = missing.length ? missing : rotation;
  const good = choices[(Math.floor(serial / 2) + slot) % choices.length];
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
    Boolean(town.journal.ferry),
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
    action.type === 'chartLanding' ||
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
    const local = town.districts[action.district ?? town.activeDistrict];
    const fulfilled = parcelOrder(order, local);
    const exchange =
      action.reward === 'exchange'
        ? getResidentRequest(fulfilled).exchange
        : null;
    if (action.reward === 'exchange' && (!exchange || action.id !== order.id))
      return reject(
        town,
        'Review this resident’s current exchange before delivering.',
      );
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
        journal:
          isIonasFerry(order) && !town.journal.ferry
            ? { ...town.journal, ferry: 'invited' }
            : town.journal,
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
