import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyAction,
  BUILDINGS,
  canAfford,
  canUseRegionalWork,
  charterReady,
  createTown,
  currentCycleDuration,
  decodeTown,
  expansionCost,
  getGathering,
  getLevel,
  getOrders,
  irrigationBonus,
  irrigationBonusAt,
  productionAmount,
  networkDelivery,
  getRegion,
  networkCapacity,
  productionDuration,
  productionInputs,
} from '../lib/town/simulation.ts';

const start = 1_700_000_000_000;
const DAY = 86_400_000;
const take = (town, action, time = start) => {
  const result = applyAction(town, action, time);
  assert.ok(result.ok, result.message);
  return result.town;
};

function firstChapter() {
  let town = take(createTown(start), { type: 'deliver', slot: 1 });
  town = take(town, { type: 'expand' });
  // Riverbend's field and orchard count only in Riverbend. Resident deliveries
  // belong to the visited district even with a town-wide shared pantry.
  town = take(town, { type: 'collect', plot: 0, district: 0 }, start + 30000);
  town = take(town, { type: 'collect', plot: 1, district: 0 }, start + 30000);
  town = take(town, { type: 'collect', plot: 5, district: 1 }, start + 30000);
  const premature = applyAction(
    town,
    { type: 'commissionWork', chapter: 1, kind: 'canal' },
    start,
  );
  assert.equal(premature.town, town);
  assert.ok(!premature.ok);
  for (let i = 0; i < 2; i++) {
    const order = town.orders.find((o) => canAfford(town.inventory, o.needs));
    assert.ok(order);
    town = take(
      town,
      { type: 'deliver', slot: order.slot, id: order.id },
      start + 30000,
    );
  }
  assert.ok(getRegion(town).ready);
  return town;
}

test('regional commissions change actual production in both settlements and gatherings send supplies across the working link', () => {
  const ready = firstChapter();
  const canal = take(ready, {
    type: 'commissionWork',
    chapter: 1,
    kind: 'canal',
  });
  const guild = take(ready, {
    type: 'commissionWork',
    chapter: 1,
    kind: 'guild',
  });
  assert.notDeepEqual(canal.region.goals, guild.region.goals);
  for (const branch of [canal, guild]) {
    assert.deepEqual(decodeTown(JSON.stringify(branch)), branch);
    assert.equal(branch.region.chapter, 2);
    assert.equal(branch.districts[0].network.partner, 1);
    assert.equal(branch.districts[1].network.partner, 0);
    assert.equal(
      applyAction(
        branch,
        { type: 'commissionWork', chapter: 1, kind: 'guild' },
        start,
      ).town,
      branch,
    );
  }
  const date = start + 21 * DAY;
  const next = take(canal, { type: 'collect', district: 1, plot: 5 }, date);
  assert.equal(next.districts[1].network.water, 0);
  assert.equal(
    next.districts[1].plots[5].readyAt - date,
    Math.round(
      0.6 * productionDuration(guild.districts[1].plots[5], guild.districts[1]),
    ),
  );
  assert.equal(next.districts[0].network.water, 1);
  const event = getGathering(next, 0);
  assert.ok(event.ready);
  const sent = take(
    next,
    {
      type: 'hostGathering',
      district: 0,
      round: event.round,
      kind: event.choices[0],
    },
    date,
  );
  assert.equal(sent.districts[1].network.water, 1);
  const startedCycle = next.districts[1].plots[5];
  assert.equal(
    currentCycleDuration(startedCycle, next.districts[1]),
    startedCycle.readyAt - date,
  );
  assert.equal(
    currentCycleDuration(startedCycle, sent.districts[1]),
    startedCycle.readyAt - date,
  );
  assert.equal(
    sent.districts[1].plots[5].readyAt,
    next.districts[1].plots[5].readyAt,
  );
  assert.deepEqual(
    productionInputs(guild.districts[0].plots[2], guild.districts[0]),
    { wheat: 1 },
  );
  const stocked = { ...guild, inventory: { ...guild.inventory, wheat: 1 } };
  const started = take(
    stocked,
    { type: 'produce', district: 0, plot: 2 },
    date,
  );
  assert.equal(started.inventory.wheat, 0);
  assert.equal(started.districts[0].network.supplies, 0);
  assert.deepEqual(
    productionInputs(started.districts[0].plots[2], started.districts[0]),
    { wheat: 2 },
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 32, 1024].map(networkCapacity),
    [0, 1, 2, 3, 4, 32, 1024],
  );
});

test('legacy towns acquire achievable atlas chapters, and corrupt links or impossible saved progress are rejected', () => {
  const ready = firstChapter();
  const legacy = structuredClone(ready);
  delete legacy.region;
  legacy.districts.forEach((d) => delete d.network);
  const upgraded = decodeTown(JSON.stringify(legacy));
  assert.equal(upgraded.region.chapter, 1);
  assert.deepEqual(
    upgraded.region.goals.map((g) => g.progress),
    [0, 0],
  );
  assert.deepEqual(upgraded.trade, ready.trade);
  const worked = take(ready, {
    type: 'commissionWork',
    chapter: 1,
    kind: 'guild',
  });
  for (const mutate of [
    (t) => (t.districts[0].network.partner = 0),
    (t) => (t.districts[0].network.partner = 2),
    (t) => (t.districts[1].network.supplies = 8),
    (t) => (t.districts[1].network.guild = 0),
    (t) => (t.region.goals[0].progress = 99),
    (t) => (t.region.goals[0].kind = 'guess'),
    (t) => (t.region.lastWork.chapter = 0),
    (t) => (t.region.goals[1].district = t.region.goals[0].district),
  ]) {
    const bad = structuredClone(worked);
    mutate(bad);
    assert.equal(decodeTown(JSON.stringify(bad)), null);
  }
});

function season(policy) {
  let town = createTown(start);
  let time = start;
  const stats = {
    sessions: 0,
    actions: 0,
    chapters: 0,
    waterMs: 0,
    ingredients: 0,
    parcelsUsed: 0,
    output: 0,
    longestAbsence: 0,
    freight: 0,
    maximumAtlasBytes: 0,
  };
  const goalKinds = new Set(),
    links = new Set(),
    chapterDays = new Set(),
    services = new Set();
  let lastDay = 0;
  function act(action) {
    const { district, plot } = action;
    const d = town.districts[district],
      p = d?.plots[plot];
    if (
      action.type === 'collect' &&
      d.network.water &&
      !['bakery', 'creamery'].includes(p.kind)
    ) {
      stats.waterMs +=
        productionDuration(p, { ...d, network: { ...d.network, water: 0 } }) -
        productionDuration(p, d);
    }
    if (action.type === 'produce' && d.network.supplies) stats.ingredients++;
    const r = applyAction(town, action, time);
    assert.ok(r.ok, r.message);
    if (r.harvest) stats.output += r.harvest.amount;
    if (action.type === 'deliver') {
      const id = action.district ?? town.activeDistrict;
      stats.parcelsUsed +=
        town.districts[id].network.parcels -
        r.town.districts[id].network.parcels;
    }
    town = r.town;
    stats.actions++;
  }
  for (let day = 0; day < 42; day++) {
    if (![0, 1, 3, 6].includes(day % 7) || (day >= 10 && day < 19)) continue;
    time = start + day * DAY;
    stats.longestAbsence = Math.max(stats.longestAbsence, day - lastDay);
    lastDay = day;
    const encoded = JSON.stringify(town);
    town = decodeTown(encoded);
    assert.ok(town);
    assert.equal(JSON.stringify(town), encoded);
    stats.sessions++;
    // Short weekday sessions, longer weekend visits. Each step is one UI action.
    const budget = [40, 28, 36, 56][[0, 1, 3, 6].indexOf(day % 7)];
    for (let i = 0; i < budget; i++) {
      time += 3000 + ((i * 7 + day) % 9) * 1000;
      const region = getRegion(town);
      if (region) {
        stats.maximumAtlasBytes = Math.max(
          stats.maximumAtlasBytes,
          JSON.stringify(town.region).length,
        );
        for (const g of region.goals) goalKinds.add(g.kind);
      }
      if (region?.ready) {
        const kind =
          policy === 'carrier'
            ? region.choices.some((c) => c.kind === 'ferry')
              ? 'ferry'
              : 'canal'
            : policy === 'mixed'
              ? region.chapter % 3 === 0
                ? 'guild'
                : 'canal'
              : policy;
        stats.chapters++;
        services.add(kind);
        links.add(
          region.goals
            .map((g) => g.district)
            .sort((a, b) => a - b)
            .join('/'),
        );
        chapterDays.add(day);
        act({ type: 'commissionWork', chapter: region.chapter, kind });
        continue;
      }
      if (
        town.districts.length < Math.min(6, 2 + Math.floor(day / 6)) &&
        town.coins >= expansionCost(town)
      ) {
        act({ type: 'expand' });
        continue;
      }
      const builds = town.districts.flatMap((d) => {
        const plot = d.plots.indexOf(null);
        if (plot < 0) return [];
        const preferences =
          policy === 'carrier' && d.id > 0
            ? ['field', 'orchard', 'dairy']
            : ['field', 'bakery', 'orchard', 'dairy', 'creamery'];
        const variety = preferences.find(
          (kind) =>
            !d.plots.some((p) => p?.kind === kind) &&
            BUILDINGS[kind].level <= getLevel(town.xp) &&
            town.coins >= BUILDINGS[kind].cost,
        );
        const needed =
          variety ??
          (policy === 'carrier' &&
          d.id > 0 &&
          town.coins >= BUILDINGS.field.cost
            ? 'field'
            : null);
        return needed
          ? [{ type: 'build', district: d.id, plot, kind: needed }]
          : [];
      });
      if (builds.length && i % 8 === 3) {
        act(builds[0]);
        continue;
      }
      const board = town.trade,
        offer = board?.offers.find((o) => o.id === board.selected);
      if (offer && charterReady(board)) {
        act({ type: 'dispatchCharter', id: offer.id });
        stats.freight++;
        continue;
      }
      if (board && !offer && i % 12 === 2) {
        act({ type: 'acceptCharter', id: board.offers[(day + i) % 2].id });
        continue;
      }
      // Rank legal actions. Support chapter goals without stopping ordinary
      // production, orders, shipments and visits. Both policies share this code.
      const candidates = [];
      function offerAction(action, score) {
        candidates.push({ action, score });
      }
      for (const d of town.districts) {
        const goal = region?.goals.find(
          (g) => g.district === d.id && g.progress < g.required,
        )?.kind;
        const gathering = getGathering(town, d.id);
        if (gathering.ready)
          offerAction(
            {
              type: 'hostGathering',
              district: d.id,
              kind: gathering.choices[0],
              round: gathering.round,
            },
            goal === 'gather' ? 110 : 70,
          );
        for (const [plot, p] of d.plots.entries()) {
          if (!p) continue;
          const item = BUILDINGS[p.kind],
            crafted = ['bakery', 'creamery'].includes(p.kind);
          const freight = offer?.stops.some(
            (s, j) =>
              s.district === d.id &&
              s.good === item.good &&
              board.loaded[j] < s.quantity,
          );
          const targeted = goal === (crafted ? 'craft' : 'harvest');
          const stockBonus = 18 - Math.min(18, town.inventory[item.good]);
          const score =
            32 +
            stockBonus +
            (targeted ? 45 : 0) +
            (freight ? 20 : 0) +
            (goal === 'gather' ? 9 : 0);
          if (p.readyAt !== null && p.readyAt <= time)
            offerAction({ type: 'collect', district: d.id, plot }, score);
          else if (
            p.readyAt === null &&
            canAfford(town.inventory, productionInputs(p, d))
          )
            offerAction({ type: 'produce', district: d.id, plot }, score + 3);
        }
      }
      for (const o of getOrders(town))
        if (canAfford(town.inventory, o.needs)) {
          const g = region?.goals.find(
            (g) => g.kind === 'deliver' && g.progress < g.required,
          );
          if (g && g.district !== town.activeDistrict)
            offerAction({ type: 'visit', district: g.district }, 115);
          else
            offerAction(
              { type: 'deliver', slot: o.slot, id: o.id },
              g ? 115 : 43,
            );
        }
      for (const [good, amount] of Object.entries(town.inventory))
        if (amount > 12)
          offerAction({ type: 'sell', good, quantity: amount - 8 }, 50);
      candidates.sort((a, b) => b.score - a.score);
      if (candidates.length) act(candidates[0].action);
    }
  }
  return {
    ...stats,
    districts: town.districts.length,
    level: getLevel(town.xp),
    goalKinds: goalKinds.size,
    linkedPairs: links.size,
    chapterDays: chapterDays.size,
    services: [...services],
    works: town.districts.map((d) => [d.network.canal, d.network.guild]),
    saveBytes: JSON.stringify(town).length,
  };
}

test('six simulated weeks preserve progress across absences and give irrigation and workshop policies different lasting outcomes', (t) => {
  const canal = season('canal'),
    guild = season('guild'),
    mixed = season('mixed');
  t.diagnostic(JSON.stringify({ canal, guild, mixed }));
  for (const r of [canal, guild, mixed]) {
    assert.equal(r.goalKinds, 4);
    assert.ok(r.longestAbsence >= 9);
    assert.ok(r.chapters >= 12);
    assert.ok(r.chapterDays >= 8);
    assert.ok(r.linkedPairs >= 5);
    assert.equal(r.districts, 6);
    assert.ok(r.maximumAtlasBytes < 450);
    assert.ok(r.freight > 0);
  }
  assert.ok(canal.waterMs > 60000 && canal.ingredients === 0);
  assert.ok(guild.ingredients >= 10 && guild.waterMs === 0);
  assert.ok(mixed.waterMs > 0 && mixed.ingredients > 0);
  assert.notDeepEqual(canal.works, guild.works);
});

test('fixed districts see every feasible local agenda even when settlement and activity counts share factors', () => {
  for (const count of [2, 3, 4, 5, 6, 7, 12, 32]) {
    for (const policy of ['canal', 'guild', 'switch']) {
      let town = createTown(start);
      town.coins = 100_000_000;
      while (town.districts.length < count)
        town = take(town, { type: 'expand' });
      const histories = Array.from({ length: count }, () => []);
      for (let i = 0; i < 30 * count; i++) {
        const region = getRegion(town);
        for (const goal of region.goals)
          histories[goal.district].push(goal.kind);
        // Examine agenda generation and balancing independently of action pacing.
        town = {
          ...town,
          region: {
            ...town.region,
            goals: town.region.goals.map((g) => ({
              ...g,
              progress: g.required,
            })),
          },
        };
        town = take(town, {
          type: 'commissionWork',
          chapter: region.chapter,
          kind: policy === 'switch' ? (i % 3 ? 'guild' : 'canal') : policy,
        });
      }
      for (const [id, history] of histories.entries()) {
        const feasible = id === 0 ? 4 : 3;
        // In any 2M successive local invitations, all M activities are offered.
        for (let i = 0; i <= history.length - 2 * feasible; i++) {
          assert.equal(
            new Set(history.slice(i, i + 2 * feasible)).size,
            feasible,
            `district ${id} of ${count}, ${policy}, local chapter ${i}`,
          );
        }
      }
      const funded = town.districts.map(
        (d) => d.network.canal + d.network.guild,
      );
      assert.ok(Math.max(...funded) - Math.min(...funded) <= 2);
      assert.ok(decodeTown(JSON.stringify(town)));
    }
  }
});

test('specialized late-game hubs only offer usable public works, and ferry parcels fund real visiting resident orders', () => {
  const fixtures = (left, right) => {
    // A third owned field supplies the fully specialized workshop pair.
    const town = take({ ...firstChapter(), coins: 10000 }, { type: 'expand' });
    for (const [i, k] of [left, right].entries()) {
      const d = town.districts[i];
      d.plots = Array.from({ length: 6 }, () => ({
        kind: k,
        level: 7,
        readyAt: k === 'bakery' ? null : start,
      }));
      d.platform = { mode: 'express', tier: 3 };
    }
    return town;
  };
  const cases = [
    ['field', 'orchard', ['canal', 'ferry']],
    ['bakery', 'bakery', ['guild', 'ferry']],
    ['field', 'bakery', ['canal', 'guild', 'ferry']],
  ];
  for (const [left, right, expected] of cases) {
    const old = fixtures(left, right);
    assert.deepEqual(
      getRegion(old).choices.map((x) => x.kind),
      expected,
    );
    const impossible = left === 'bakery' ? 'canal' : 'guild';
    if (!expected.includes(impossible)) {
      const rejected = applyAction(
        old,
        { type: 'commissionWork', chapter: 1, kind: impossible },
        start + 21 * DAY,
      );
      assert.ok(!rejected.ok);
      assert.equal(rejected.town, old);
    }
    const t = take(
      old,
      { type: 'commissionWork', chapter: 1, kind: 'ferry' },
      start + 21 * DAY,
    );
    assert.equal(t.districts[0].network.parcels, 1);
    assert.equal(t.districts[1].network.parcels, 1);
    const canonical = {
      slot: 0,
      id: 'ferry-test',
      resident: 'Maya',
      title: 'Farm supper',
      needs: { wheat: 2, apples: 3 },
      coins: 90,
      xp: 12,
    };
    const saved = {
      ...t,
      trade: null,
      orders: [canonical, ...t.orders.slice(1)],
      inventory: { ...t.inventory, wheat: 2, apples: 2 },
      activeDistrict: 0,
    };
    // Between seasons the parcel and its location persist. The player is one
    // apple short of the original price and can deliver at either ferry hub.
    const branch = decodeTown(JSON.stringify(saved));
    assert.ok(branch);
    assert.deepEqual(getOrders(branch)[0].needs, { wheat: 2, apples: 2 });
    assert.deepEqual(branch.orders[0].needs, canonical.needs);
    assert.equal(
      applyAction(
        branch,
        { type: 'deliver', slot: 0, id: canonical.id, expectedParcel: false },
        start,
      ).town,
      branch,
    );
    const smallOrder = { ...canonical, needs: { wheat: 1, apples: 1 } };
    const small = {
      ...branch,
      orders: [smallOrder, ...branch.orders.slice(1)],
    };
    assert.deepEqual(getOrders(small)[0].needs, { apples: 1 });
    const single = {
      ...branch,
      orders: [
        { ...smallOrder, needs: { wheat: 1 } },
        ...branch.orders.slice(1),
      ],
    };
    const singleDone = take(single, {
      type: 'deliver',
      slot: 0,
      id: canonical.id,
    });
    assert.equal(singleDone.districts[0].network.parcels, 1);
    assert.equal(singleDone.inventory.wheat, single.inventory.wheat - 1);
    const done = take(
      branch,
      { type: 'deliver', slot: 0, id: canonical.id },
      start + 42 * DAY,
    );
    assert.equal(done.coins, branch.coins + canonical.coins);
    assert.equal(done.inventory.wheat, 0);
    assert.equal(done.inventory.apples, 0);
    assert.equal(done.districts[0].network.parcels, 0);
    assert.equal(done.districts[1].network.parcels, 1);
    assert.equal(
      applyAction(
        done,
        { type: 'deliver', slot: 0, id: canonical.id },
        start + 42 * DAY,
      ).town,
      done,
    );
    // Hosting at the other end replenishes the first end across the river.
    const local = {
      ...done,
      districts: done.districts.map((d, i) =>
        i === 1
          ? {
              ...d,
              gathering: { round: 4, progress: 5, remaining: 0, active: null },
            }
          : d,
      ),
    };
    const invite = getGathering(local, 1);
    const refilled = take(
      local,
      {
        type: 'hostGathering',
        district: 1,
        kind: invite.choices[0],
        round: invite.round,
      },
      start + 42 * DAY,
    );
    assert.equal(refilled.districts[0].network.parcels, 1);
    assert.ok(decodeTown(JSON.stringify(refilled)));
  }
});

test('a six-week farming cooperative can spend ferry parcels in normal play as its districts fill up', (t) => {
  const carrier = season('carrier');
  t.diagnostic(JSON.stringify(carrier));
  assert.equal(carrier.districts, 6);
  assert.ok(carrier.chapters >= 12);
  assert.ok(carrier.services.includes('ferry'));
  assert.ok(carrier.parcelsUsed >= 10);
  assert.ok(carrier.longestAbsence >= 9);
});

function commissionOnFixedMap(kind, rank) {
  let town = firstChapter();
  for (let chapter = 1; chapter <= rank; chapter++) {
    const before = town.districts.map(
      (d) => d.network[kind === 'canal' ? 'water' : 'supplies'],
    );
    town = {
      ...town,
      region: {
        ...town.region,
        goals: town.region.goals.map((g) => ({ ...g, progress: g.required })),
      },
    };
    town = take(town, { type: 'commissionWork', kind, chapter });
    town.districts.forEach((d, i) => {
      assert.equal(d.network[kind], chapter);
      assert.equal(networkCapacity(d.network[kind]), chapter);
      assert.equal(
        d.network[kind === 'canal' ? 'water' : 'supplies'],
        before[i] + 1,
      );
    });
  }
  return town;
}

test('each repeated public work expands full reservoirs and a paid-for irrigated batch earns exactly one extra good after another cycle', () => {
  const town = commissionOnFixedMap('canal', 7);
  assert.equal(networkDelivery(7), 4);
  const at = start + DAY;
  const started = take(town, { type: 'collect', district: 0, plot: 0 }, at);
  const plot = started.districts[0].plots[0],
    d = started.districts[0];
  assert.equal(plot.irrigated, true);
  assert.equal(d.network.water, 6);
  const bonusAt = irrigationBonusAt(plot);
  assert.equal(bonusAt, at + 2 * plot.cycleMs);
  assert.equal(irrigationBonus(plot, bonusAt - 1), 0);
  assert.equal(irrigationBonus(plot, bonusAt), 1);
  assert.equal(irrigationBonus(plot, bonusAt + 365 * DAY), 1);
  const before = JSON.stringify(started);
  const timely = applyAction(
    decodeTown(before),
    { type: 'collect', district: 0, plot: 0 },
    plot.readyAt,
  );
  const later = applyAction(
    decodeTown(before),
    { type: 'collect', district: 0, plot: 0 },
    bonusAt,
  );
  const returning = applyAction(
    decodeTown(before),
    { type: 'collect', district: 0, plot: 0 },
    at + 365 * DAY,
  );
  assert.equal(later.harvest.amount, timely.harvest.amount + 1);
  assert.equal(returning.harvest.amount, later.harvest.amount);
  assert.equal(
    returning.town.inventory.wheat - started.inventory.wheat,
    productionAmount(plot, d, at + 365 * DAY),
  );
  assert.equal(
    applyAction(
      returning.town,
      { type: 'collect', district: 0, plot: 0 },
      at + 365 * DAY,
    ).ok,
    false,
  );
  const legacy = JSON.parse(before);
  delete legacy.districts[0].plots[0].irrigated;
  const old = decodeTown(JSON.stringify(legacy));
  assert.equal(irrigationBonus(old.districts[0].plots[0], at + 365 * DAY), 0);
});

test('fourteen short daily visits obtain extra stored harvests from canals and ingredient savings from guilds', (t) => {
  function fortnight(kind) {
    let town = commissionOnFixedMap(kind, 6);
    const result = {
      days: 0,
      raw: 0,
      extra: 0,
      extraAfterAbsence: 0,
      discounted: 0,
      hosted: 0,
    };
    for (let day = 0; day < 14; day++) {
      const open = start + (day + 1) * DAY;
      town = decodeTown(JSON.stringify(town));
      const sessionMinutes = 1 + (day % 3);
      for (const [district, plot] of [
        [0, 0],
        [1, 5],
      ]) {
        const p = town.districts[district].plots[plot];
        const bonus = irrigationBonus(p, open);
        const picked = applyAction(
          town,
          { type: 'collect', district, plot },
          open,
        );
        assert.ok(picked.ok);
        result.raw += picked.harvest.amount;
        result.extra += bonus;
        if (bonus && p.readyAt < open - DAY / 2) result.extraAfterAbsence++;
        town = picked.town;
      }
      result.discounted += Number(town.districts[0].network.supplies > 0);
      town = take(
        town,
        { type: 'produce', district: 0, plot: 2 },
        open + 15000,
      );
      town = take(
        town,
        { type: 'collect', district: 0, plot: 2 },
        open + 60000 * sessionMinutes,
      );
      for (const district of [0, 1]) {
        const g = getGathering(town, district);
        if (g.ready) {
          town = take(
            town,
            {
              type: 'hostGathering',
              district,
              round: g.round,
              kind: g.choices[0],
            },
            open + 60000 * sessionMinutes,
          );
          result.hosted++;
        }
      }
      result.days++;
    }
    return result;
  }
  const canal = fortnight('canal'),
    guild = fortnight('guild');
  t.diagnostic(JSON.stringify({ canal, guild }));
  assert.equal(canal.days, 14);
  assert.equal(canal.extra, canal.extraAfterAbsence);
  assert.ok(canal.extra >= 10);
  assert.equal(canal.raw, guild.raw + canal.extra);
  assert.ok(guild.discounted >= 5);
  assert.equal(guild.extra, 0);
  assert.equal(canal.discounted, 0);
});

test('guilds require a real recipe even when three full farming hubs each own a creamery', () => {
  const town = take({ ...firstChapter(), coins: 10000 }, { type: 'expand' });
  town.xp = 1000;
  for (const d of town.districts) {
    d.plots = Array.from({ length: 6 }, (_, i) =>
      i === 5
        ? { kind: 'creamery', level: 1, readyAt: null }
        : { kind: 'field', level: 1, readyAt: start },
    );
  }
  town.trade = null;
  const choices = (t) => getRegion(t).choices.map((c) => c.kind);
  assert.deepEqual(choices(town), ['canal', 'ferry']);
  assert.equal(canUseRegionalWork(town, 0, 'guild'), false);
  assert.equal(
    applyAction(
      town,
      { type: 'commissionWork', chapter: 1, kind: 'guild' },
      start,
    ).town,
    town,
  );
  // Finite pantry stock lets a real shop start once. A ferry stays available
  // because the town lacks a continuing milk supply.
  const stocked = { ...town, inventory: { ...town.inventory, milk: 1 } };
  assert.deepEqual(choices(stocked), ['canal', 'guild', 'ferry']);
  const funded = take(stocked, {
    type: 'commissionWork',
    chapter: 1,
    kind: 'guild',
  });
  const producing = take(funded, { type: 'produce', district: 0, plot: 5 });
  assert.equal(producing.inventory.milk, 0);
  // One free plot elsewhere can sustain the creamery if a dairy is affordable.
  const open = structuredClone(town);
  open.districts[2].plots[0] = null;
  open.coins = BUILDINGS.dairy.cost - 1;
  assert.deepEqual(choices(open), ['canal', 'ferry']);
  open.coins++;
  assert.deepEqual(choices(open), ['canal', 'guild']);
  const dairy = take(open, {
    type: 'build',
    kind: 'dairy',
    district: 2,
    plot: 0,
  });
  assert.equal(canUseRegionalWork(dairy, 0, 'guild'), true);
  assert.deepEqual(choices(dairy), ['canal', 'guild']);
});

test('portable saves repair inaccessible local goals while retaining valid progress, partner and commission history', () => {
  const town = take(firstChapter(), {
    type: 'commissionWork',
    chapter: 1,
    kind: 'canal',
  });
  const [invalid, valid] = town.region.goals;
  const district = town.districts[invalid.district];
  district.plots = Array.from({ length: 6 }, () => ({
    kind: 'field',
    level: 1,
    readyAt: start,
  }));
  invalid.kind = 'craft';
  invalid.required = 4;
  invalid.progress = 2;
  valid.kind = 'deliver';
  valid.progress = 1;
  town.trade = null;
  const repaired = decodeTown(JSON.stringify(town));
  assert.ok(repaired);
  assert.deepEqual(repaired.region.goals[0], { ...invalid, kind: 'harvest' });
  assert.deepEqual(repaired.region.goals[1], valid);
  assert.deepEqual(repaired.region.lastWork, town.region.lastWork);
  assert.deepEqual(decodeTown(JSON.stringify(repaired)), repaired);
  // The only creamery's underway batch and two jugs already in storage suffice
  // for both remaining collections, even without an owned dairy.
  district.plots[5] = { kind: 'creamery', level: 1, readyAt: start };
  town.inventory.milk = 2;
  const reachable = decodeTown(JSON.stringify(town));
  assert.deepEqual(reachable.region.goals[0], invalid);
});
