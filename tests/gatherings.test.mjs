import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  createTown,
  getGathering,
  decodeTown,
  productionAmount,
  harvestCoins,
} from '../lib/town/simulation.ts';

const origin = 1000000;
function act(town, action, time = origin) {
  const result = applyAction(town, action, time);
  assert.ok(result.ok, result.message);
  return result.town;
}
function readyTown() {
  let town = createTown(origin);
  town = act(town, { type: 'collect', plot: 0 });
  return act(town, { type: 'produce', plot: 2 });
}
function host(town, kind) {
  return act(town, {
    type: 'hostGathering',
    district: town.activeDistrict,
    round: getGathering(town).round,
    kind,
  });
}

test('choosing a gathering changes actual harvests and collection receipts until the fourth local collection', () => {
  const ready = readyTown();
  assert.deepEqual(getGathering(ready).choices, ['growers', 'makers']);
  assert.equal(getGathering(ready).ready, true);
  const growers = host(ready, 'growers');
  const makers = host(ready, 'makers');
  assert.equal(makers.coins, ready.coins);
  assert.deepEqual(makers.inventory, ready.inventory);
  assert.equal(
    productionAmount(growers.districts[0].plots[0], growers.districts[0]),
    5,
  );
  assert.equal(
    productionAmount(makers.districts[0].plots[2], makers.districts[0]),
    4,
  );
  const grown = applyAction(
    growers,
    { type: 'collect', plot: 0 },
    origin + 20000,
  );
  const made = applyAction(
    makers,
    { type: 'collect', plot: 2 },
    origin + 20000,
  );
  assert.deepEqual(grown.harvest, { good: 'wheat', amount: 5, cargo: 0 });
  assert.deepEqual(made.harvest, { good: 'bread', amount: 4, cargo: 0 });
  assert.equal(grown.town.inventory.wheat, growers.inventory.wheat + 5);
  assert.equal(made.town.inventory.bread, makers.inventory.bread + 4);
  assert.equal(getGathering(grown.town).remaining, 3);
  assert.equal(
    getGathering(act(made.town, { type: 'collect', plot: 1 }, origin + 20000))
      .remaining,
    2,
  );
  assert.equal(
    applyAction(grown.town, { type: 'collect', plot: 0 }, origin + 20000).ok,
    false,
  );
  assert.equal(
    applyAction(
      grown.town,
      { type: 'hostGathering', district: 0, round: 1, kind: 'makers' },
      origin,
    ).ok,
    false,
  );

  let town = grown.town;
  for (let i = 2; i <= 4; i++)
    town = act(town, { type: 'collect', plot: 0 }, origin + i * 20000);
  assert.equal(getGathering(town).round, 2);
  assert.equal(getGathering(town).active, null);
  assert.equal(
    productionAmount(town.districts[0].plots[0], town.districts[0]),
    3,
  );
  for (let i = 5; i <= 9; i++)
    town = act(town, { type: 'collect', plot: 0 }, origin + i * 20000);
  assert.deepEqual(getGathering(town).choices, ['makers', 'lanterns']);
  assert.equal(
    applyAction(
      town,
      { type: 'hostGathering', district: 0, round: 1, kind: 'makers' },
      origin,
    ).ok,
    false,
  );
  const lanterns = host(town, 'lanterns');
  assert.equal(harvestCoins(lanterns.districts[0]), 21);
  assert.equal(
    act(lanterns, { type: 'collect', plot: 1 }, origin + 181000).coins,
    lanterns.coins + 21,
  );
});

test('district schedules survive reload, old saves migrate, and idle time or other districts never use charges', () => {
  const old = readyTown();
  delete old.districts[0].gathering;
  const migrated = decodeTown(JSON.stringify(old));
  assert.equal(getGathering(migrated).round, 1);
  assert.equal(getGathering(migrated).progress, 3);

  let town = host(readyTown(), 'makers');
  town = act(town, { type: 'deliver', slot: 1 });
  town = act(town, { type: 'expand' });
  assert.equal(getGathering(town).active, null);
  town = act(town, { type: 'collect', plot: 5 }, origin + 86400000);
  assert.deepEqual(decodeTown(JSON.stringify(town)), town);
  assert.equal(getGathering(town, 0).remaining, 4);
  assert.equal(getGathering(town, 1).progress, 1);
});

test('single-producer districts offer achievable choices and preserve their invitations through later construction', () => {
  let town = act(createTown(origin), { type: 'deliver', slot: 1 });
  town = act(town, { type: 'expand' });
  for (let i = 0; i < 5; i++)
    town = act(town, { type: 'collect', plot: 5 }, origin + i * 28000);
  const offer = getGathering(town);
  assert.equal(offer.ready, true);
  assert.deepEqual(
    [...offer.choices].sort((a, b) => a.localeCompare(b)),
    ['growers', 'lanterns'],
  );
  // The local apple harvest pays for the new workshop without borrowing coins.
  town = act(town, { type: 'sell', good: 'apples', quantity: 10 });
  town = act(town, { type: 'collect', plot: 0, district: 0 }, origin + 150000);
  town = act(town, { type: 'deliver', slot: 0 });
  town = act(town, { type: 'build', plot: 0, kind: 'bakery' }, origin + 150000);
  assert.deepEqual(getGathering(town).choices, offer.choices);
  assert.equal(
    applyAction(
      town,
      { type: 'hostGathering', district: 1, round: 1, kind: 'makers' },
      origin,
    ).ok,
    false,
  );
});

test('gatherings keep renewing through forty cycles with no terminal level or required purchases', () => {
  let town = createTown(origin);
  let now = origin;
  const history = new Set();
  for (let round = 1; round <= 40; round++) {
    while (!getGathering(town).ready) {
      now += 18000;
      town = act(town, { type: 'collect', plot: 0 }, now);
    }
    const offer = getGathering(town);
    assert.equal(offer.round, round);
    const choice = offer.choices[0];
    history.add(choice);
    town = host(town, choice);
    for (let i = 0; i < 4; i++) {
      now += 18000;
      town = act(town, { type: 'collect', plot: 0 }, now);
    }
  }
  assert.equal(history.size, 3);
  assert.equal(getGathering(town).round, 41);
});

test('new lands use four terrains while old saves retain their original scenery', () => {
  let town = { ...createTown(origin), coins: 10000 };
  for (let i = 0; i < 5; i++) town = act(town, { type: 'expand' });
  assert.deepEqual(
    town.districts.map((d) => d.terrain),
    [0, 1, 2, 3, 0, 1],
  );
  const legacy = {
    ...town,
    districts: town.districts.map(
      ({ terrain: _terrain, ...district }) => district,
    ),
  };
  const migrated = decodeTown(JSON.stringify(legacy));
  assert.deepEqual(
    migrated.districts.map((d) => d.terrain),
    [0, 1, 2, 0, 1, 2],
  );
  assert.equal(act(migrated, { type: 'expand' }).districts[6].terrain, 2);
  assert.deepEqual(decodeTown(JSON.stringify(town)), town);
  town.districts[3].terrain = 4;
  assert.equal(decodeTown(JSON.stringify(town)), null);
});
