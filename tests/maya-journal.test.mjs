import assert from 'node:assert/strict';
import test from 'node:test';
import { mochiTrail } from '../lib/town/mochi-trail.ts';
import {
  BUILDINGS,
  applyAction,
  canAfford,
  createTown,
  decodeTown,
  expansionCost,
  getGathering,
  getMayaJournal,
  getOrders,
  getLevel,
  productionInputs,
} from '../lib/town/simulation.ts';

const start = 1_700_000_000_000;
function game() {
  let town = createTown(start),
    now = start;
  return {
    get town() {
      return town;
    },
    get now() {
      return now;
    },
    take(action, delta = 60000) {
      now += delta;
      const result = applyAction(town, action, now);
      assert.ok(result.ok, result.message);
      town = result.town;
      return result;
    },
    reload() {
      const raw = JSON.stringify(town);
      town = decodeTown(raw);
      assert.ok(town);
      assert.equal(JSON.stringify(town), raw);
    },
    refuse(action, delta = 0) {
      const r = applyAction(town, action, now + delta);
      assert.equal(r.ok, false);
      assert.equal(r.town, town);
    },
  };
}
function view(g) {
  return getMayaJournal(g.town);
}
function startRoute(g, theme) {
  const offer = view(g).offers.find((o) => o.keepsake === theme);
  assert.ok(offer);
  g.take({ type: 'startOuting', id: offer.id });
  return view(g).active.outing;
}

test('Maya chooses a real story, only its current local action counts, and a claimed reward cannot replay', () => {
  const g = game();
  assert.deepEqual(
    view(g).offers.map((o) => o.title),
    ['The crooked loaf', 'Mochi and the windfall'],
  );
  const route = startRoute(g, 'wheat');
  g.refuse({ type: 'claimOuting', id: route.id });
  g.take({ type: 'deliver', slot: 1 });
  g.take({ type: 'expand' });
  g.take({ type: 'collect', district: 1, plot: 5 });
  assert.equal(view(g).active.stepIndex, 0);
  g.take({ type: 'collect', district: 0, plot: 0 });
  g.refuse({ type: 'collect', district: 0, plot: 0 }, 1);
  assert.equal(view(g).active.stepIndex, 1);
  g.take({ type: 'produce', district: 0, plot: 2 });
  assert.equal(view(g).active.stepIndex, 1);
  g.reload();
  g.take({ type: 'collect', district: 0, plot: 2 }, 365 * 86400000);
  const order0 = g.town.orders[0];
  g.take({ type: 'deliver', district: 1, slot: 0, id: order0.id });
  assert.equal(view(g).active.stepIndex, 2);
  const selected = getOrders(g.town).find((o) =>
    canAfford(g.town.inventory, o.needs),
  );
  g.take({
    type: 'deliver',
    district: 0,
    slot: selected.slot,
    id: selected.id,
  });
  g.refuse({
    type: 'deliver',
    district: 0,
    slot: selected.slot,
    id: selected.id,
  });
  assert.equal(view(g).active.ready, false);
  const handoff = { type: 'deliverOuting', district: 0, id: route.id };
  g.refuse(handoff);
  g.take({ type: 'visit', district: 0 });
  assert.equal(g.town.inventory.bread, 0);
  g.refuse(handoff);
  collectGood(g, 'bread', 0);
  const baked = g.town;
  g.refuse({ ...handoff, id: route.id + '-old' });
  assert.equal(
    g.take(handoff).message,
    'Delivered a loaf to Bea! Maya’s journal page is ready to save.',
  );
  assert.equal(g.town.inventory.bread, baked.inventory.bread - 1);
  assert.equal(g.town.coins, baked.coins);
  assert.equal(g.town.delivered, baked.delivered);
  assert.deepEqual(g.town.orders, baked.orders);
  g.refuse(handoff);
  assert.equal(view(g).active.ready, true);
  g.reload();
  const before = g.town;
  g.take({ type: 'claimOuting', id: route.id });
  assert.equal(g.town.coins, before.coins + route.coins);
  assert.equal(g.town.xp, before.xp + route.xp);
  assert.equal(g.town.journal.wearing, 'wheat');
  assert.equal(view(g).completed, 1);
  g.refuse({ type: 'claimOuting', id: route.id });
  g.refuse({ type: 'wearKeepsake', id: 'bell' });
  g.take({ type: 'wearKeepsake', id: null });
  g.reload();
  assert.equal(g.town.journal.wearing, null);
  g.take({ type: 'wearKeepsake', id: 'wheat' });
  assert.ok(
    view(g)
      .keepsakes.find((k) => k.id === 'wheat')
      .memory.includes('crooked'),
  );
});

test('a picnic delivery never counts as Bea’s loaf and her handoff is always available at the market', () => {
  const g = game();
  const outing = startRoute(g, 'wheat');
  collectGood(g, 'wheat', 0);
  collectGood(g, 'bread', 0);
  g.take({ type: 'deliver', slot: 1 });
  const before = g.town;
  const step = view(g).active.outing.steps[view(g).active.stepIndex];
  assert.equal(step.kind, 'handoff');
  assert.equal(step.label, 'Bring a loaf to Bea');
  g.take({ type: 'deliverOuting', district: step.district, id: outing.id });
  assert.equal(g.town.inventory.bread, before.inventory.bread - 1);
  assert.deepEqual(g.town.orders, before.orders);
  assert.ok(view(g).active.ready);
});

test('saved bakery follow-ups keep their former next step and can still claim an already finished page', () => {
  const legacy = createTown(start);
  legacy.journal = {
    ...legacy.journal,
    completed: 1,
    attempts: 2,
    ranks: { ...legacy.journal.ranks, wheat: 1 },
    active: { plan: { theme: 'wheat', from: 0, to: 0 }, attempt: 2, step: 1 },
  };
  const oldOuting = decodeTown(JSON.stringify(legacy));
  const waiting = getMayaJournal(oldOuting).active;
  assert.equal(waiting.outing.steps[waiting.stepIndex].kind, 'gather');
  legacy.journal.active.step = 2;
  const finished = decodeTown(JSON.stringify(legacy));
  const earned = getMayaJournal(finished).active;
  assert.ok(earned.ready);
  assert.ok(
    applyAction(finished, { type: 'claimOuting', id: earned.outing.id }, start)
      .ok,
  );
});

function investigation(town, correct = true) {
  const trail = mochiTrail(town);
  const chosen = correct
    ? trail.correct
    : trail.choices.find((spot) => spot.node !== trail.correct.node);
  return {
    type: 'sniffTrail',
    district: town.activeDistrict,
    serial: trail.serial,
    spot: chosen.node,
  };
}

test('a local journal scent stays available between ordinary trails and an incorrect or stale clue cannot complete it', () => {
  const g = game();
  const first = startRoute(g, 'leaf');
  g.take({ type: 'abandonOuting', id: first.id });
  const route = startRoute(g, 'leaf');
  assert.notEqual(first.id, route.id);
  g.refuse({ type: 'abandonOuting', id: first.id });
  g.take(investigation(g.town));
  assert.equal(mochiTrail(g.town).remaining, 2);
  g.take({ type: 'deliver', slot: 1 });
  g.take({ type: 'collect', district: 0, plot: 0 });
  g.take({ type: 'expand' });
  g.take(investigation(g.town));
  assert.equal(view(g).active.stepIndex, 0);
  g.take({ type: 'collect', district: 0, plot: 1 });
  assert.equal(view(g).active.stepIndex, 1);
  assert.equal(mochiTrail(g.town).remaining, 1);
  g.take({ type: 'visit', district: 0 });
  g.reload();
  const resumed = view(g).active;
  assert.equal(resumed.outing.steps[resumed.stepIndex].kind, 'scent');
  assert.equal(mochiTrail(g.town).remaining, 0);
  g.refuse(investigation(g.town, false));
  const clue = investigation(g.town);
  const before = g.town;
  g.take(clue);
  g.refuse(clue);
  assert.equal(g.town.xp, before.xp);
  assert.equal(g.town.trail.finds, before.trail.finds + 1);
  assert.ok(view(g).active.ready);
  assert.equal(mochiTrail(g.town).remaining, 1);
  g.refuse({ type: 'claimOuting', id: first.id });
  g.take({ type: 'claimOuting', id: route.id });
  assert.equal(g.town.journal.wearing, 'leaf');
});

test('older saves keep their orders, amounts and world while Maya transfers her own requests to residents', () => {
  const legacy = createTown(start);
  delete legacy.journal;
  legacy.orders[0].resident = 'Maya';
  legacy.orders[1].resident = 'Maya';
  legacy.orders[1].title = 'A treat for Mochi';
  const migrated = decodeTown(JSON.stringify(legacy));
  assert.equal(migrated.journal.completed, 0);
  assert.deepEqual(
    migrated.orders,
    legacy.orders.map((o, i) => ({
      ...o,
      resident: i === 0 ? 'Bea' : i === 1 ? 'Hazel' : o.resident,
    })),
  );
  assert.equal(migrated.revision, legacy.revision);
  assert.equal(migrated.coins, legacy.coins);
  const bad = structuredClone(migrated);
  bad.journal.wearing = 'wheel';
  assert.equal(decodeTown(JSON.stringify(bad)), null);
  const g = game();
  startRoute(g, 'wheat');
  const corrupt = structuredClone(g.town);
  corrupt.journal.active.step = 900;
  assert.equal(decodeTown(JSON.stringify(corrupt)), null);
  corrupt.journal.active.step = 0;
  corrupt.journal.active.plan.to = 33;
  assert.equal(decodeTown(JSON.stringify(corrupt)), null);
});

function collectGood(g, good, district) {
  const candidates =
    district === undefined ? g.town.districts : [g.town.districts[district]];
  const d = candidates.find((d) =>
    d.plots.some((p) => p && BUILDINGS[p.kind].good === good),
  );
  assert.ok(d, `No ${good} in district ${district}`);
  const plot = d.plots.findIndex((p) => p && BUILDINGS[p.kind].good === good);
  const p = d.plots[plot];
  if (p.readyAt === null) {
    const inputs = productionInputs(p, d);
    for (const [input, amount] of Object.entries(inputs))
      while (g.town.inventory[input] < amount) collectGood(g, input);
    g.take({ type: 'produce', district: d.id, plot });
  }
  g.take({ type: 'collect', district: d.id, plot });
}
function raiseCoins(g, cost) {
  while (g.town.coins < cost) {
    collectGood(g, 'wheat');
    g.take({ type: 'sell', good: 'wheat', quantity: g.town.inventory.wheat });
  }
}
function complete(g, step) {
  if (step.kind === 'collect') return collectGood(g, step.good, step.district);
  if (step.kind === 'handoff') {
    g.take({ type: 'visit', district: step.district });
    if (!g.town.inventory.bread) collectGood(g, 'bread', step.district);
    g.take({
      type: 'deliverOuting',
      id: view(g).active.outing.id,
      district: step.district,
    });
    return;
  }
  if (step.kind === 'scent') {
    g.take({ type: 'visit', district: step.district });
    g.take(investigation(g.town));
    return;
  }
  if (step.kind === 'deliver') {
    g.take({ type: 'visit', district: step.district });
    const order =
      getOrders(g.town).find((o) => canAfford(g.town.inventory, o.needs)) ??
      getOrders(g.town)[0];
    for (const [good, amount] of Object.entries(order.needs))
      while (g.town.inventory[good] < amount) collectGood(g, good);
    g.take({ type: 'deliver', slot: order.slot, id: order.id });
    return;
  }
  while (!getGathering(g.town, step.district).ready) {
    const d = g.town.districts[step.district],
      p = d.plots.find(
        (p) => p && p.kind !== 'bakery' && p.kind !== 'creamery',
      );
    collectGood(g, BUILDINGS[p.kind].good, d.id);
  }
  const event = getGathering(g.town, step.district);
  g.take({
    type: 'hostGathering',
    district: step.district,
    round: event.round,
    kind: event.choices[0],
  });
}

test('a 120-outing campaign unlocks evolving stories, wardrobe choices and different districts with bounded save history', (t) => {
  const g = game();
  raiseCoins(g, expansionCost(g.town));
  g.take({ type: 'expand' });
  raiseCoins(g, 450);
  g.take({ type: 'build', district: 0, plot: 3, kind: 'dairy' });
  assert.ok(getLevel(g.town.xp) >= 3);
  g.take({ type: 'build', district: 1, plot: 0, kind: 'creamery' });
  raiseCoins(g, expansionCost(g.town));
  g.take({ type: 'expand' });
  const titles = new Set(),
    places = new Set(),
    keepsakes = new Set();
  let longest = 0;
  for (let i = 0; i < 120; i++) {
    const [offer, other] = view(g).offers;
    assert.notEqual(offer.keepsake, other.keepsake);
    g.take({ type: 'startOuting', id: offer.id });
    titles.add(offer.title);
    keepsakes.add(offer.keepsake);
    const route = view(g).active.outing;
    if (offer.keepsake === 'wheat')
      assert.equal(route.steps.at(-1).kind, 'handoff');
    for (let step = 0; step < route.steps.length; step++) {
      const current = view(g).active;
      assert.equal(current.stepIndex, step);
      places.add(route.steps[step].district);
      complete(g, route.steps[step]);
    }
    assert.ok(view(g).active.ready);
    longest = Math.max(longest, JSON.stringify(g.town.journal).length);
    g.take({ type: 'claimOuting', id: route.id });
    if (i % 7 === 0) g.reload();
    if (i === 5) g.take({ type: 'wearKeepsake', id: 'leaf' });
    if (i >= 5) assert.equal(g.town.journal.wearing, 'leaf');
  }
  t.diagnostic(
    JSON.stringify({
      completed: g.town.journal.completed,
      titles: titles.size,
      districts: places.size,
      keepsakes: keepsakes.size,
      maxJournalBytes: longest,
    }),
  );
  assert.ok(
    view(g).keepsakes.every(
      (k) =>
        k.pages.length === 3 && new Set(k.pages.map((p) => p.title)).size === 3,
    ),
  );
  assert.equal(titles.size, 18);
  assert.equal(keepsakes.size, 6);
  assert.equal(places.size, 3);
  assert.equal(g.town.journal.completed, 120);
  assert.ok(longest < 320);
});
