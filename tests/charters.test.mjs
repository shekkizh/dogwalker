import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  GOODS,
  applyAction,
  createTown,
  decodeTown,
  getTradeBoard,
  charterReady,
  productionAmount,
  productionDuration,
  platformInvestments,
  canAfford,
  getLevel,
  expansionCost,
  getGathering,
} from '../lib/town/simulation.ts';

const start = 1000000;
function act(town, action, now = start) {
  const result = applyAction(town, action, now);
  assert.ok(result.ok, result.message);
  return result.town;
}

function twoDistricts() {
  let town = createTown(start);
  town = act(town, { type: 'collect', plot: 0 });
  town = act(town, { type: 'deliver', slot: 0 });
  return act(town, { type: 'expand' });
}

test('charters reserve only local harvests, refund once and train a district after a fully loaded dispatch', () => {
  let town = twoDistricts();
  const board = getTradeBoard(town);
  const offer = board.offers[0];
  assert.deepEqual(offer.stops, [
    { district: 0, good: 'wheat', quantity: 2 },
    { district: 1, good: 'apples', quantity: 2 },
  ]);
  town = act(town, { type: 'acceptCharter', id: offer.id });
  assert.equal(
    applyAction(town, { type: 'acceptCharter', id: board.offers[1].id }, start)
      .ok,
    false,
  );
  assert.equal(
    applyAction(town, { type: 'dispatchCharter', id: offer.id }, start).ok,
    false,
  );
  // An apple harvested in the wrong district stays in the pantry.
  town = act(town, { type: 'collect', district: 0, plot: 1 }, start + 20000);
  assert.deepEqual(town.trade.loaded, [0, 0]);
  const result = applyAction(
    town,
    { type: 'collect', district: 0, plot: 0 },
    start + 20000,
  );
  assert.deepEqual(result.harvest, { good: 'wheat', amount: 3, cargo: 2 });
  assert.equal(result.town.inventory.wheat, town.inventory.wheat + 1);
  assert.deepEqual(result.town.trade.loaded, [2, 0]);
  town = decodeTown(JSON.stringify(result.town));
  const canceled = act(town, { type: 'cancelCharter', id: offer.id });
  assert.equal(canceled.inventory.wheat, town.inventory.wheat + 2);
  assert.equal(
    applyAction(canceled, { type: 'cancelCharter', id: offer.id }, start).ok,
    false,
  );
  town = act(town, { type: 'collect', district: 1, plot: 5 }, start + 20000);
  assert.equal(charterReady(town.trade), true);
  const before = town.coins;
  town = act(town, { type: 'dispatchCharter', id: offer.id });
  assert.equal(town.coins, before + offer.coins);
  assert.equal(town.trade.round, 2);
  assert.equal(town.districts[1].trainedGood, 'apples');
  assert.equal(
    productionAmount(town.districts[1].plots[5], town.districts[1]),
    3,
  );
  assert.equal(
    applyAction(town, { type: 'dispatchCharter', id: offer.id }, start).ok,
    false,
  );
});

test('regional board migrates old towns and rejects invalid imported loading records', () => {
  const source = twoDistricts();
  const legacy = structuredClone(source);
  delete legacy.trade;
  for (const district of legacy.districts) {
    delete district.trainedGood;
    delete district.trainingRank;
  }
  assert.deepEqual(decodeTown(JSON.stringify(legacy)), source);
  for (const mutate of [
    (t) => (t.trade.loaded[0] = 2),
    (t) => (t.trade.selected = 'unknown-charter'),
    (t) => (t.trade.offers[0].stops[0].district = 4),
    (t) => (t.districts[1].trainingRank = 3),
  ]) {
    const bad = structuredClone(source);
    mutate(bad);
    assert.equal(decodeTown(JSON.stringify(bad)), null);
  }
});

function campaign(policy) {
  let town = createTown(start);
  let clock = start;
  const destinationVisits = new Set();
  const routesOffered = new Set();
  const output = {
    shipments: 0,
    reserved: 0,
    payout: 0,
    invested: 0,
    partnerCargo: 0,
    training: 0,
    bread: 0,
    breadBonus: 0,
    retrained: 0,
    mastered: 0,
    cargoGoods: new Set(),
    hosted: 0,
  };
  const take = (action) => {
    town = act(town, action, clock);
  };
  for (let turn = 0; turn < 1200; turn++) {
    clock += 3000;
    // Both schedules share a fixed 60-minute horizon, four-district footprint,
    // production and selling rules, and one collection opportunity per turn.
    // Only the charter selection rule differs.
    const board = town.trade;
    const selected = board?.offers.find((o) => o.id === board.selected);
    if (board && !selected) {
      const ranked = board.offers
        .map((o) => {
          const dest = o.stops[1];
          routesOffered.add(o.stops.map((s) => s.district).join('→'));
          const prior = town.districts[dest.district];
          const breadGain =
            (dest.good === 'bread' ? o.trainingRank : 0) -
            (prior.trainedGood === 'bread' ? prior.trainingRank : 0);
          const wait = o.stops.map((stop) => {
            const d = town.districts[stop.district];
            return Math.min(
              ...d.plots
                .filter((p) => p && BUILDINGS[p.kind].good === stop.good)
                .map((p) => {
                  const cycle = productionDuration(p, d);
                  const ready = p.readyAt ?? clock + cycle;
                  const batches = Math.ceil(
                    stop.quantity /
                      (productionAmount(p, d) +
                        (d.platform?.mode === 'cooperative'
                          ? d.platform.tier
                          : 0)),
                  );
                  return Math.max(0, ready - clock) + (batches - 1) * cycle;
                }),
            );
          });
          // A broker values the payout against when both stops can load,
          // allowing two collection clicks and a dispatch (one turn each).
          const cash = o.coins / (9 + Math.max(...wait) / 1000);
          return {
            o,
            score: policy === 'baker' ? 100 * breadGain + cash : cash,
          };
        })
        .sort((a, b) => b.score - a.score);
      take({ type: 'acceptCharter', id: ranked[0].o.id });
    } else if (board && selected && charterReady(board)) {
      const destination = selected.stops[1];
      const prior = town.districts[destination.district];
      output.shipments++;
      // The bakery reinvests in faster cycles; the carrier pools loads
      // with local partners. Both take cash once the chosen service is built.
      const investment = platformInvestments(town, selected).find(
        (choice) =>
          choice.mode === (policy === 'baker' ? 'express' : 'cooperative'),
      );
      output.payout += investment?.coins ?? selected.coins;
      output.invested += investment?.cost ?? 0;
      if (prior.trainedGood && prior.trainedGood !== destination.good)
        output.retrained++;
      if (selected.trainingRank === 3) output.mastered++;
      destinationVisits.add(destination.district);
      take({
        type: 'dispatchCharter',
        id: selected.id,
        investment: investment?.mode,
      });
      const trained = town.districts[destination.district];
      assert.equal(trained.trainedGood, destination.good);
      const expectedRank =
        prior.trainedGood === destination.good
          ? Math.min(prior.trainingRank + 1, 3)
          : 1;
      assert.equal(trained.trainingRank, expectedRank);
      if (prior.trainingRank && prior.trainedGood !== destination.good) {
        const oldSite = prior.plots.find(
          (p) => p && BUILDINGS[p.kind].good === prior.trainedGood,
        );
        assert.equal(
          productionAmount(oldSite, prior) - productionAmount(oldSite, trained),
          prior.trainingRank,
        );
      }
    }

    const wanted = town.trade?.offers.find((o) => o.id === town.trade.selected);
    const pick = [];
    for (const d of town.districts)
      for (const [index, p] of d.plots.entries()) {
        if (!p || p.readyAt === null || p.readyAt > clock) continue;
        const good = BUILDINGS[p.kind].good;
        const needed = wanted?.stops.some(
          (s, i) =>
            s.district === d.id &&
            s.good === good &&
            town.trade.loaded[i] < s.quantity,
        );
        // Actual freight gets first collection, followed by scarce pantry stock.
        pick.push({
          district: d.id,
          plot: index,
          good,
          score:
            (needed ? 1000 : 0) -
            town.inventory[good] +
            (clock - p.readyAt) / 100000,
        });
      }
    pick.sort((a, b) => b.score - a.score);
    if (pick.length) {
      const { district, plot, good } = pick[0];
      const d = town.districts[district];
      if (d.trainedGood === good) output.training += d.trainingRank;
      const receipt = applyAction(
        town,
        { type: 'collect', district, plot },
        clock,
      );
      town = receipt.town;
      if (good === 'bread') {
        output.bread += receipt.harvest.amount;
        if (d.trainedGood === 'bread') output.breadBonus += d.trainingRank;
      }
      output.reserved += receipt.harvest.cargo;
      output.partnerCargo += receipt.harvest.platformCargo ?? 0;
      if (receipt.harvest.cargo) output.cargoGoods.add(good);
    }
    for (const d of town.districts) {
      const g = getGathering(town, d.id);
      if (g.ready) {
        take({
          type: 'hostGathering',
          district: d.id,
          round: g.round,
          kind: g.choices[0],
        });
        output.hosted++;
      }
      for (const [plot, p] of d.plots.entries()) {
        if (
          p &&
          p.readyAt === null &&
          canAfford(town.inventory, BUILDINGS[p.kind].inputs)
        )
          take({ type: 'produce', district: d.id, plot });
      }
    }
    for (const order of town.orders) {
      if (canAfford(town.inventory, order.needs))
        take({ type: 'deliver', slot: order.slot, id: order.id });
    }
    for (const good of Object.keys(GOODS)) {
      if (town.inventory[good] > 10)
        take({ type: 'sell', good, quantity: town.inventory[good] - 10 });
    }
    if (town.districts.length < 4 && town.coins >= expansionCost(town)) {
      take({ type: 'expand' });
      continue;
    }
    // First ensure dairy is available before buying any creamery.
    for (const d of town.districts) {
      const free = d.plots.indexOf(null);
      if (free < 0) continue;
      const wants = ['field', 'dairy', 'orchard', 'bakery', 'creamery'].find(
        (k) =>
          getLevel(town.xp) >= BUILDINGS[k].level &&
          !d.plots.some((p) => p?.kind === k),
      );
      if (wants && town.coins >= BUILDINGS[wants].cost) {
        take({ type: 'build', plot: free, district: d.id, kind: wants });
        break;
      }
    }
  }
  return {
    ...output,
    cargoGoods: [...output.cargoGoods].sort((a, b) => a.localeCompare(b)),
    locations: destinationVisits.size,
    routesOffered: routesOffered.size,
    coins: town.coins,
    deliveries: town.delivered,
    districts: town.districts.length,
    harvests: town.harvests,
    level: getLevel(town.xp),
    bytes: JSON.stringify(town.trade).length,
  };
}

test('two equal-length regional campaigns support different shipping and production strategies', (t) => {
  const specialist = campaign('baker');
  const broker = campaign('broker');
  t.diagnostic(JSON.stringify({ specialist, broker }));
  for (const result of [specialist, broker]) {
    assert.equal(result.districts, 4);
    assert.equal(result.routesOffered, 12);
    assert.ok(result.locations >= 2);
    assert.equal(result.cargoGoods.length, 5);
    assert.ok(result.shipments >= 40);
    assert.ok(result.hosted > 10);
    assert.ok(result.deliveries >= 50);
    assert.ok(result.bytes < 1000);
    assert.ok(result.training > 0);
    assert.ok(result.retrained > 0);
    assert.ok(result.mastered > 0);
  }
  assert.ok(specialist.breadBonus > broker.breadBonus);
  assert.ok(specialist.bread > broker.bread);
  assert.ok(broker.payout > specialist.payout);
});
