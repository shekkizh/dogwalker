import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, createTown, decodeTown } from '../lib/town/simulation.ts';
import { getCommons } from '../lib/town/commons.ts';
import { heroJob } from '../lib/town/hero-jobs.ts';

const now = 1_700_000_000_000;
const take = (town, action) => {
  const result = applyAction(town, action, now);
  assert.ok(result.ok, result.message);
  return result.town;
};
const supplySupper = () =>
  take(take(createTown(now), { type: 'collect', plot: 0 }), {
    type: 'deliver',
    slot: 0,
    id: '0-0',
  });
const joinSupper = () =>
  take(supplySupper(), { type: 'joinCommons', district: 0 });

test('only the first wheat delivery stocks Riverbend, including in towns saved before greens', () => {
  const newTown = createTown(now);
  const legacy = (town) => {
    const saved = structuredClone(town);
    for (const district of saved.districts) delete district.commons;
    return decodeTown(JSON.stringify(saved));
  };
  assert.equal(getCommons(legacy(newTown)).stage, 'supper');
  const filledPicnic = take(newTown, { type: 'deliver', slot: 1, id: '1-0' });
  assert.equal(getCommons(legacy(filledPicnic)).stage, 'supper');
  assert.equal(
    applyAction(
      filledPicnic,
      { type: 'openCommons', district: 0, kind: 'kitchen' },
      now,
    ).ok,
    false,
  );
  const town = take(take(filledPicnic, { type: 'collect', plot: 0 }), {
    type: 'deliver',
    slot: 0,
    id: '0-0',
  });
  assert.equal(getCommons(town).stage, 'invited');
  assert.equal(getCommons(legacy(town)).stage, 'invited');
  assert.deepEqual(legacy(town), town);
});

test('Maya must attend the supper on the green before choosing what will stay', () => {
  const first = createTown(now);
  const join = { type: 'joinCommons', district: 0 };
  const open = { type: 'openCommons', district: 0, kind: 'garden' };
  assert.equal(applyAction(first, join, now).town, first);
  const invited = supplySupper();
  assert.equal(applyAction(invited, open, now).town, invited);
  assert.deepEqual(heroJob(invited, join), {
    target: 'gathering',
    activity: 'celebrate',
    label: 'Sharing supper with Bea',
    destination: 'Village green',
  });
  const joined = take(invited, join);
  assert.equal(joined.coins, invited.coins);
  assert.equal(joined.xp, invited.xp);
  assert.deepEqual(joined.inventory, invited.inventory);
  assert.equal(getCommons(decodeTown(JSON.stringify(joined))).stage, 'choose');
  assert.equal(applyAction(joined, join, now).town, joined);
  const opened = take(joined, open);
  assert.equal(applyAction(opened, join, now).town, opened);
});

for (const kind of ['kitchen', 'garden']) {
  test(`${kind} supports two different neighbors, their shared ending, and revisits without an economic payout`, () => {
    const start = joinSupper();
    const opening = { type: 'openCommons', district: 0, kind };
    let town = take(start, opening);
    assert.equal(heroJob(start, opening).target, 'gathering');
    assert.deepEqual(getCommons(town).place, {
      kind,
      memories: [false, false],
      visits: 0,
      last: null,
    });
    assert.equal(
      applyAction(
        town,
        { ...opening, kind: kind === 'garden' ? 'kitchen' : 'garden' },
        now,
      ).ok,
      false,
    );
    const visit = (choice, visits) => ({
      type: 'visitCommons',
      district: 0,
      kind,
      choice,
      visits,
    });
    const first = heroJob(town, visit(0, 0)),
      second = heroJob(town, visit(1, 0));
    if (kind === 'garden') {
      assert.equal(first.target, 'station');
      assert.equal(second.target, 'market');
    } else {
      assert.equal(first.target, 'gathering');
      assert.equal(second.target, 'gathering');
      assert.notEqual(first.activity, second.activity);
    }
    const A = applyAction(town, visit(0, 0), now);
    assert.equal(
      A.message,
      getCommons(town).chapter.venues[kind].choices[0].memory,
    );
    const replay = applyAction(A.town, visit(0, 0), now);
    assert.equal(replay.ok, false);
    assert.equal(replay.town, A.town);
    assert.equal(applyAction(A.town, visit(1, 0), now).ok, false);
    const B = applyAction(A.town, visit(1, 1), now);
    assert.ok(B.ok);
    assert.ok(
      B.message.includes(getCommons(town).chapter.venues[kind].together),
    );
    assert.equal(
      applyAction(B.town, visit(1, 2), now).message,
      getCommons(town).chapter.venues[kind].choices[1].again,
    );
    town = B.town;
    for (let i = 2; i < 120; i++) town = take(town, visit(i % 2, i));
    assert.deepEqual(decodeTown(JSON.stringify(town)), town);
    assert.deepEqual(getCommons(town).place, {
      kind,
      visits: 120,
      memories: [true, true],
      last: 1,
    });
    assert.equal(town.coins, start.coins);
    assert.equal(town.xp, start.xp);
    assert.deepEqual(town.inventory, start.inventory);
    assert.equal(JSON.stringify(getCommons(town).place).length < 80, true);
  });
}

test('a later district requires its own basket, accepts it once and can house a different place', () => {
  let town = take(joinSupper(), {
    type: 'openCommons',
    district: 0,
    kind: 'garden',
  });
  town = take(town, { type: 'expand' });
  assert.equal(getCommons(town).stage, 'contribute');
  assert.equal(
    applyAction(
      town,
      { type: 'openCommons', district: 1, kind: 'kitchen' },
      now,
    ).ok,
    false,
  );
  const stock = { type: 'stockCommons', district: 1 };
  const low = { ...town, inventory: { ...town.inventory, apples: 1 } };
  assert.equal(applyAction(low, stock, now).town, low);
  assert.equal(applyAction(town, { ...stock, district: 0 }, now).ok, false);
  const balance = town.inventory.apples;
  town = take(town, stock);
  assert.equal(town.inventory.apples, balance - 2);
  assert.equal(applyAction(town, stock, now).town, town);
  town = decodeTown(JSON.stringify(town));
  assert.equal(getCommons(town).stage, 'invited');
  const join = { type: 'joinCommons', district: 1 };
  assert.equal(heroJob(town, join).label, 'Count the pips with Ravi');
  const away = take(town, { type: 'visit', district: 0 });
  assert.equal(applyAction(away, join, now).town, away);
  town = take(town, join);
  assert.equal(applyAction(town, stock, now).town, town);
  assert.equal(getCommons(town).stage, 'choose');
  town = take(town, { type: 'openCommons', district: 1, kind: 'kitchen' });
  const staleVisit = {
    type: 'visitCommons',
    district: 1,
    kind: 'kitchen',
    visits: 0,
    choice: 0,
  };
  town = take(town, { type: 'visit', district: 0 });
  assert.equal(applyAction(town, staleVisit, now).town, town);
  assert.equal(getCommons(town, 0).place.kind, 'garden');
  assert.equal(getCommons(town, 1).place.kind, 'kitchen');
});

test('invalid imports cannot invent memories or a half-open place', () => {
  const town = supplySupper();
  const place = { kind: 'kitchen', memories: [true, true], visits: 2, last: 0 };
  for (const invalid of [
    'stocked',
    {},
    { ...place, visits: 1 },
    { ...place, last: null },
    { ...place, last: 2 },
    { ...place, kind: 'toString' },
    { ...place, memories: [false, true] },
  ]) {
    town.districts[0].commons = invalid;
    assert.equal(decodeTown(JSON.stringify(town)), null);
  }
});

test('each landscape gives its local cast two distinct projects and pays the selected pantry gift once', () => {
  const venues = new Set();
  const residents = new Set();
  let original = createTown(now);
  for (let district = 1; district <= 4; district++) {
    original = take({ ...original, coins: 100000 }, { type: 'expand' });
    const chapter = getCommons(original).chapter;
    const stock = { type: 'stockCommons', district };
    const town = {
      ...original,
      inventory: { ...original.inventory, [chapter.good]: chapter.amount },
    };
    const prepared = take(town, stock);
    assert.equal(prepared.inventory[chapter.good], 0);
    const invited = take(prepared, { type: 'joinCommons', district });
    for (const kind of ['kitchen', 'garden']) {
      let open = take(invited, { type: 'openCommons', district, kind });
      const venue = getCommons(open).chapter.venues[kind];
      venues.add(venue.name);
      for (const [choice, visit] of venue.choices.entries()) {
        const action = {
          type: 'visitCommons',
          district,
          kind,
          choice,
          visits: choice,
        };
        const job = heroJob(open, action);
        assert.equal(job.target, visit.target);
        assert.equal(job.activity, visit.activity);
        residents.add(visit.resident);
        open = take(open, action);
        assert.equal(applyAction(open, action, now).ok, false);
      }
      const { good, amount } = venue.gift;
      assert.equal(open.inventory[good], invited.inventory[good] + amount);
      const restored = decodeTown(JSON.stringify(open));
      assert.equal(getCommons(restored).chapter.venues[kind].name, venue.name);
      const again = take(restored, {
        type: 'visitCommons',
        district,
        kind,
        choice: 1,
        visits: 2,
      });
      assert.deepEqual(again.inventory, open.inventory);
    }
  }
  assert.equal(venues.size, 8);
  assert.equal(residents.size, 8);
});

test('returning players can finish the original venue already opened in an expansion', () => {
  const town = take({ ...createTown(now), coins: 500 }, { type: 'expand' });
  town.districts[1].commons = {
    kind: 'garden',
    visits: 1,
    memories: [true, false],
    last: 0,
  };
  const restored = decodeTown(JSON.stringify(town));
  assert.equal(
    getCommons(restored).chapter.venues.garden.name,
    'Lantern garden',
  );
  const result = applyAction(
    restored,
    { type: 'visitCommons', district: 1, kind: 'garden', visits: 1, choice: 1 },
    now,
  );
  assert.ok(result.ok);
  assert.match(result.message, /Hazel ties flowers to Theo/);
  assert.deepEqual(result.town.inventory, restored.inventory);
});
