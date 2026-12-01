import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  createTown,
  decodeTown,
  platformInvestments,
  productionDuration,
  cargoForHarvest,
} from '../lib/town/simulation.ts';

const now = 1700000000000;
const kinds = ['field', 'orchard', 'bakery', 'dairy', 'creamery'];
function take(town, action, time = now) {
  const result = applyAction(town, action, time);
  assert.ok(result.ok, result.message);
  return result.town;
}

// Set up an owned world, then exercise the normal dispatch transition. The
// manifest-loading journey itself has a separate real-harvest regression.
function network(n, k) {
  const town = createTown(now);
  town.districts = Array.from({ length: n }, (_, id) => ({
    ...town.districts[0],
    id,
    terrain: id % 4,
    plots: Array.from({ length: 6 }, (_, i) =>
      i < k ? { kind: kinds[i], level: 1, readyAt: now } : null,
    ),
  }));
  return decodeTown(JSON.stringify(town));
}
function packed(town, offer) {
  return {
    ...town,
    trade: {
      ...town.trade,
      selected: offer.id,
      loaded: offer.stops.map((stop) => stop.quantity),
      platformCargo: [0, 0],
    },
  };
}

test('every productive district can train and ship every local good within district count × goods offers', () => {
  for (const n of [2, 3, 4, 5, 6, 7, 11, 32])
    for (let k = 1; k <= 5; k++) {
      let town = network(n, k);
      const destinations = Array.from({ length: n }, () => new Set());
      const sources = Array.from({ length: n }, () => new Set());
      for (let i = 0; i < n * k; i++) {
        for (const offer of town.trade.offers) {
          const [from, to] = offer.stops;
          destinations[to.district].add(to.good);
          sources[from.district].add(from.good);
        }
        const offer = town.trade.offers[0];
        town = take(packed(town, offer), {
          type: 'dispatchCharter',
          id: offer.id,
        });
      }
      for (let d = 0; d < n; d++) {
        assert.equal(
          destinations[d].size,
          k,
          `district ${d}/${n}, ${k} training goods`,
        );
        assert.equal(
          sources[d].size,
          k,
          `district ${d}/${n}, ${k} export goods`,
        );
      }
    }
});

test('two starter districts expose Riverbend wheat, apples and bread training without building more shops', () => {
  let town = createTown(now);
  town = take(town, { type: 'deliver', slot: 1 });
  town = take(town, { type: 'expand' });
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    for (const offer of town.trade.offers) {
      const to = offer.stops[1];
      if (to.district === 0) seen.add(to.good);
    }
    const keep = town.trade.offers[0];
    town = take(packed(town, keep), { type: 'dispatchCharter', id: keep.id });
  }
  assert.deepEqual(seen, new Set(['bread', 'apples', 'wheat']));
});

function matureDistrict() {
  let town = network(2, 1);
  for (let i = 0; i < 4; i++) {
    const offer = town.trade.offers.find(
      (item) => item.stops[1].district === 0,
    );
    if (offer.trainingRank === 3) return { town: packed(town, offer), offer };
    town = take(packed(town, offer), { type: 'dispatchCharter', id: offer.id });
  }
  throw new Error('Expected mastery');
}
function masterDispatch(town, mode) {
  const offer = town.trade.offers.find((item) => item.stops[1].district === 0);
  return take(packed(town, offer), {
    type: 'dispatchCharter',
    id: offer.id,
    investment: mode,
  });
}

test('mastery offers full pay or a durable service, with upgrades, conversion and a bounded price', () => {
  const { town, offer } = matureDistrict();
  const options = platformInvestments(town, offer);
  assert.deepEqual(
    options.map((o) => o.mode),
    ['express', 'cooperative'],
  );
  const cash = masterDispatch(town, undefined);
  let express = masterDispatch(town, 'express');
  assert.equal(cash.coins - express.coins, options[0].cost);
  assert.ok(options[0].cost >= 25 && options[0].cost <= 100);
  assert.equal(cash.xp, express.xp);
  assert.equal(cash.districts[0].platform, null);
  assert.deepEqual(express.districts[0].platform, { mode: 'express', tier: 1 });
  const p = express.districts[0].plots[0];
  const cycle = productionDuration(p, express.districts[0]);
  assert.equal(
    cycle,
    Math.round(productionDuration(p, cash.districts[0]) * 0.9),
  );
  const harvested = take(express, { type: 'collect', district: 0, plot: 0 });
  assert.equal(harvested.districts[0].plots[0].readyAt, now + cycle);
  express = masterDispatch(masterDispatch(express, 'express'), 'express');
  assert.equal(express.districts[0].platform.tier, 3);
  const next = express.trade.offers.find((o) => o.stops[1].district === 0);
  assert.deepEqual(
    platformInvestments(express, next).map((o) => o.mode),
    ['cooperative'],
  );
  const changed = masterDispatch(express, 'cooperative');
  assert.deepEqual(changed.districts[0].platform, {
    mode: 'cooperative',
    tier: 3,
  });
  assert.deepEqual(decodeTown(JSON.stringify(changed)), changed);
  assert.equal(
    productionDuration(p, changed.districts[0]),
    productionDuration(p, cash.districts[0]),
  );
});

test('cooperative partners supply real freight capacity and cancellation refunds only the grower’s own goods', () => {
  const { town } = matureDistrict();
  let coop = masterDispatch(town, 'cooperative');
  const offer = coop.trade.offers.find((o) => o.stops[0].district === 0);
  coop = take(coop, { type: 'acceptCharter', id: offer.id });
  const available = coop.inventory.wheat;
  const plot = coop.districts[0].plots[0];
  const preview = cargoForHarvest(
    coop,
    0,
    'wheat',
    3 + coop.districts[0].trainingRank,
  );
  const result = applyAction(
    coop,
    { type: 'collect', plot: 0, district: 0 },
    plot.readyAt,
  );
  const { cargo, platformCargo, amount } = result.harvest;
  assert.equal(platformCargo, 1);
  assert.equal(preview.cargo, cargo);
  assert.equal(result.town.trade.loaded[0], cargo + platformCargo);
  assert.equal(result.town.inventory.wheat, available + amount - cargo);
  const restored = decodeTown(JSON.stringify(result.town));
  assert.deepEqual(restored.trade.platformCargo, [1, 0]);
  const canceled = take(restored, { type: 'cancelCharter', id: offer.id });
  assert.equal(canceled.inventory.wheat, available + amount);
  assert.deepEqual(canceled.trade.platformCargo, [0, 0]);
  assert.equal(
    applyAction(canceled, { type: 'cancelCharter', id: offer.id }, now).ok,
    false,
  );

  const old = structuredClone(town);
  delete old.trade.platformCargo;
  old.trade.offers.forEach((o) => delete o.platformCost);
  old.districts.forEach((d) => delete d.platform);
  const migrated = decodeTown(JSON.stringify(old));
  assert.deepEqual(migrated.trade.offers, old.trade.offers);
  assert.deepEqual(migrated.trade.loaded, old.trade.loaded);
  assert.deepEqual(platformInvestments(migrated, migrated.trade.offers[0]), []);
  assert.equal(
    applyAction(
      migrated,
      {
        type: 'dispatchCharter',
        id: migrated.trade.selected,
        investment: 'express',
      },
      now,
    ).ok,
    false,
  );
});
