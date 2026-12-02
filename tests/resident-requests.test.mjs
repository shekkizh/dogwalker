import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  createTown,
  decodeTown,
  getOrders,
} from '../lib/town/simulation.ts';
import { getResidentRequest } from '../lib/town/resident-requests.ts';

const now = 1_700_000_000_000;

function deliver(town, slot, reward) {
  const result = applyAction(
    town,
    { type: 'deliver', slot, id: town.orders[slot].id, reward },
    now,
  );
  assert.ok(result.ok, result.message);
  return result.town;
}

test('Ravi can pay for apples or share bread for Iona’s ferry trip', () => {
  const start = createTown(now);
  const picnic = start.orders[1];
  const { exchange, site } = getResidentRequest(picnic);
  assert.equal(site, 'gathering');
  assert.equal(getResidentRequest(start.orders[2]).site, 'station');
  assert.equal(getResidentRequest(start.orders[0]).exchange, null);

  const cash = deliver(start, 1, 'coins');
  const basket = deliver(start, 1, 'exchange');
  assert.equal(cash.coins, start.coins + picnic.coins);
  assert.equal(basket.coins, start.coins + exchange.coins);
  assert.ok(basket.coins < cash.coins);
  assert.equal(basket.xp, cash.xp);
  assert.equal(basket.delivered, cash.delivered);
  assert.deepEqual(basket.inventory, {
    ...cash.inventory,
    bread: cash.inventory.bread + 1,
  });
  assert.equal(basket.inventory.apples, 0);
  assert.equal(basket.orders[2].resident, 'Iona');
  assert.equal(basket.orders[2].needs.bread - basket.inventory.bread, 1);
  assert.deepEqual(basket.orders, cash.orders);
  assert.deepEqual(decodeTown(JSON.stringify(basket)), basket);
  for (const action of [
    { slot: 1, id: picnic.id, reward: 'exchange' },
    { slot: 1, reward: 'exchange' },
    { slot: 1, id: basket.orders[1].id, reward: 'typo' },
  ]) {
    const stale = applyAction(basket, { type: 'deliver', ...action }, now);
    assert.equal(stale.ok, false);
    assert.equal(stale.town, basket);
  }
});

test('bartering uses the quoted market parcel and keeps a contribution due', () => {
  const town = createTown(now);
  town.districts[0].network.parcels = 1;
  town.inventory.apples = 1;
  const offer = getOrders(town)[1];
  assert.equal(offer.needs.apples, 1);
  const { exchange } = getResidentRequest(offer);
  const action = { type: 'deliver', slot: 1, id: offer.id, reward: 'exchange' };
  assert.equal(
    applyAction(town, { ...action, expectedParcel: false }, now).town,
    town,
  );
  const result = applyAction(town, { ...action, expectedParcel: true }, now);
  assert.ok(result.ok);
  assert.equal(result.town.coins, town.coins + exchange.coins);
  assert.equal(result.town.inventory.apples, 0);
  assert.equal(result.town.inventory[exchange.good], exchange.quantity);
  assert.equal(result.town.districts[0].network.parcels, 0);
});

test('repeated visits to the same board slot rotate through work the town can supply', () => {
  let town = createTown(now);
  town.inventory.wheat += 3;
  town = deliver(town, 0);
  const mill = town.orders[0];
  assert.equal(mill.resident, 'Otis');
  assert.equal(getResidentRequest(mill).exchange.good, 'bread');

  for (const slot of [1, 0, 2]) {
    const primaryGoods = new Set();
    for (let turn = 0; turn < 12; turn++) {
      const previous = Object.keys(town.orders[slot].needs)[0];
      town.inventory = { wheat: 50, apples: 50, bread: 50, milk: 0, cheese: 0 };
      town = deliver(town, slot);
      const order = town.orders[slot];
      const primary = Object.keys(order.needs)[0];
      const { exchange } = getResidentRequest(order);
      assert.notEqual(primary, previous);
      assert.equal(order.needs[exchange.good], undefined);
      primaryGoods.add(primary);
      assert.match(
        Object.keys(town.orders[0].needs).join(','),
        /^(wheat|apples)$/,
      );
    }
    assert.deepEqual(
      primaryGoods,
      new Set(slot ? ['wheat', 'apples', 'bread'] : ['wheat', 'apples']),
    );
  }
});

test('a pantry exchange matches the quote when a ferry parcel covers a whole ingredient line', () => {
  const town = createTown(now);
  const order = town.orders[1];
  order.needs = { bread: 1, apples: 1 };
  assert.equal(getResidentRequest(order).exchange.good, 'wheat');
  town.districts[0].network.parcels = 1;
  const quote = getOrders(town)[1];
  assert.deepEqual(quote.needs, { apples: 1 });
  const { exchange } = getResidentRequest(quote);
  assert.equal(exchange.good, 'bread');
  const next = deliver(town, 1, 'exchange');
  assert.equal(next.coins, town.coins + exchange.coins);
  assert.deepEqual(next.inventory, { ...town.inventory, apples: 1, bread: 1 });
  assert.equal(next.districts[0].network.parcels, 0);
});

test('Iona’s bread delivery opens a passage, and one lasting chart can coexist with an active outing', () => {
  const start = createTown(now);
  // A personal outing from an older save is at its local delivery step.
  start.journal.active = {
    plan: { theme: 'compass', from: 0, to: 0 },
    attempt: 1,
    step: 0,
  };
  start.journal.attempts = 1;
  const before = decodeTown(JSON.stringify(start));
  assert.ok(before);
  assert.equal(before.journal.ferry, undefined);
  assert.equal(
    applyAction(before, { type: 'chartLanding', mark: 'ring' }, now).ok,
    false,
  );
  assert.equal(
    applyAction(before, { type: 'deliver', slot: 2 }, now).ok,
    false,
  );
  before.inventory.bread = 2;
  const ticket = deliver(before, 2, 'exchange');
  assert.equal(ticket.journal.ferry, 'invited');
  assert.equal(ticket.journal.active.step, 1);
  assert.equal(ticket.inventory.apples, before.inventory.apples + 2);
  assert.equal(
    applyAction(ticket, { type: 'chartLanding', mark: 'typo' }, now).ok,
    false,
  );
  for (const mark of ['ring', 'tide']) {
    const result = applyAction(ticket, { type: 'chartLanding', mark }, now);
    assert.ok(result.ok);
    assert.deepEqual(decodeTown(JSON.stringify(result.town)), result.town);
    assert.deepEqual(result.town, {
      ...ticket,
      revision: ticket.revision + 1,
      journal: { ...ticket.journal, ferry: mark },
    });
    assert.equal(
      applyAction(result.town, { type: 'chartLanding', mark }, now).ok,
      false,
    );
  }
  assert.equal(
    decodeTown(
      JSON.stringify({
        ...ticket,
        journal: { ...ticket.journal, ferry: 'typo' },
      }),
    ),
    null,
  );
});

test('Iona retires the bread invitation after granting passage and keeps her other requests', () => {
  let town = createTown(now);
  const opening = town.orders[2];
  town.inventory.bread = 2;
  town = deliver(town, 2);
  const otherIonaStories = new Set();
  for (let turn = 0; turn < 60; turn++) {
    if (turn === 30) {
      const chart = applyAction(
        town,
        { type: 'chartLanding', mark: 'tide' },
        now,
      );
      assert.ok(chart.ok);
      town = chart.town;
    }
    town.inventory = { wheat: 50, apples: 50, bread: 50, milk: 0, cheese: 0 };
    const slot = turn % 3;
    town = deliver(town, slot);
    const offer = town.orders[slot];
    assert.notEqual(offer.title, opening.title);
    if (offer.resident === 'Iona') otherIonaStories.add(offer.title);
  }
  assert.ok(otherIonaStories.has('The orchard landing'));

  // A saved board from before retirement can still hold this exact request.
  town.orders[2] = { ...opening, id: town.orders[2].id, coins: 68 };
  const old = decodeTown(JSON.stringify(town));
  assert.ok(old);
  const paid = deliver(old, 2, 'coins');
  assert.equal(paid.coins, old.coins + 68);
  assert.equal(paid.inventory.bread, old.inventory.bread - 2);
  assert.equal(paid.journal.ferry, 'tide');
});

test('a returning player keeps their pending requests and meets the traveling cast through ordinary deliveries', () => {
  const legacy = createTown(now);
  delete legacy.recentResidents;
  legacy.orders[1].resident = 'June';
  legacy.orders[1].coins = 57;
  let town = decodeTown(JSON.stringify(legacy));
  assert.deepEqual(town.orders, legacy.orders);
  const saved = town.orders[1];
  assert.equal(getResidentRequest(saved).exchange, null);
  assert.equal(getResidentRequest(saved).site, 'market');
  assert.equal(deliver(town, 1).coins, legacy.coins + 57);

  const cast = new Set();
  for (let i = 0; i < 24; i++) {
    town.inventory = { wheat: 50, apples: 50, bread: 50, milk: 0, cheese: 0 };
    const slot = i % 3;
    const previous = town.orders.map((o) => o.resident);
    town = deliver(town, slot);
    const order = town.orders[slot];
    cast.add(order.resident);
    assert.ok(!previous.includes(order.resident));
    assert.ok(getResidentRequest(order).exchange);
    assert.equal(town.recentResidents[0], previous[slot]);
    assert.ok(town.recentResidents.length <= 8);
    assert.deepEqual(decodeTown(JSON.stringify(town)), town);
  }
  for (const name of [
    'Iona',
    'Ravi',
    'Nell',
    'Kit',
    'Marisol',
    'Bram',
    'Zuri',
    'Finn',
  ])
    assert.ok(cast.has(name), name);
  assert.equal(
    decodeTown(JSON.stringify({ ...town, recentResidents: ['Ravi', 'Ravi'] })),
    null,
  );
});
