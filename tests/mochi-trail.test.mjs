import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, createTown, decodeTown } from '../lib/town/simulation.ts';
import { mochiTrail, trailCollection } from '../lib/town/mochi-trail.ts';
import { districtPaths } from '../lib/town/paths.ts';

const start = 1700000000000;

test('a scent has two real destinations in every landscape as the town grows', () => {
  const town = createTown(start);
  for (let terrain = 0; terrain < districtPaths.length; terrain++) {
    town.districts[0].terrain = terrain;
    const destinations = new Set();
    for (let serial = 0; serial < 24; serial++) {
      town.trail.finds = serial;
      const trail = mochiTrail(town);
      assert.equal(new Set(trail.choices.map((s) => s.name)).size, 2);
      for (const spot of trail.choices) {
        assert.deepEqual(
          spot.point,
          districtPaths[terrain].people.points[spot.node],
        );
      }
      destinations.add(trail.correct.node);
    }
    assert.ok(destinations.size >= 2);
  }
});

test('a scent rewards once and two completed jobs open the next clue across visits', () => {
  let town = createTown(start);
  const trail = mochiTrail(town);
  const action = {
    type: 'sniffTrail',
    district: 0,
    serial: trail.serial,
    spot: trail.correct.node,
  };
  const miss = trail.choices.find((s) => s.node !== trail.correct.node);
  assert.equal(
    applyAction(town, { ...action, spot: miss.node }, start).town,
    town,
  );
  const found = applyAction(town, action, start);
  assert.ok(found.ok);
  assert.equal(found.town.xp, town.xp + 3);
  assert.deepEqual(found.town.inventory, town.inventory);
  town = decodeTown(JSON.stringify(found.town));
  assert.ok(town);
  assert.equal(mochiTrail(town).remaining, 2);
  assert.equal(applyAction(town, action, start).ok, false);
  for (const plot of [0, 1]) {
    const result = applyAction(
      town,
      { type: 'collect', district: 0, plot },
      start + 10000,
    );
    assert.ok(result.ok, result.message);
    town = result.town;
  }
  assert.equal(mochiTrail(town).remaining, 0);
  assert.notEqual(mochiTrail(town).correct.node, trail.correct.node);
  assert.equal(applyAction(town, action, start + 2000).ok, false);
  town.trail.last.district = 789;
  assert.equal(decodeTown(JSON.stringify(town)), null);
});

test('older saves carry their last known find into a bounded collection', () => {
  const town = createTown(start);
  town.trail = { finds: 1, unlockAt: 0, last: { kind: 'green', district: 0 } };
  const older = decodeTown(JSON.stringify(town));
  assert.deepEqual(trailCollection(older.trail), [town.trail.last]);
  const trail = mochiTrail(older);
  const result = applyAction(
    older,
    {
      type: 'sniffTrail',
      district: 0,
      serial: 1,
      spot: trail.correct.node,
    },
    start + 1000,
  );
  assert.ok(result.ok);
  const reloaded = decodeTown(JSON.stringify(result.town));
  const bird = { kind: 'bench', district: 0 };
  assert.deepEqual(trailCollection(reloaded.trail), [town.trail.last, bird]);
  assert.deepEqual(reloaded.trail.last, bird);
  for (const invalid of [
    [bird, bird],
    [bird, { kind: ['bench'], district: 0 }],
    [{ kind: 'missing', district: 0 }],
    [{ kind: 'green', district: 5 }],
    [],
  ]) {
    const save = {
      ...reloaded,
      trail: { ...reloaded.trail, collection: invalid },
    };
    assert.equal(decodeTown(JSON.stringify(save)), null);
  }
});
