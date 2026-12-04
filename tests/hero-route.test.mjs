import assert from 'node:assert/strict';
import test from 'node:test';
import { districtPaths } from '../lib/town/paths.ts';
import { heroFootpaths, heroSitePoint } from '../lib/town/hero-spots.ts';
import {
  heroTravelMs,
  nearestWalkPoint,
  planHeroRoute,
  sampleHeroRoute,
  walkLaneStep,
} from '../lib/town/hero-route.ts';

const footpaths = {
  points: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [2, 30],
    [14, 30],
  ],
  lanes: [
    [0, 1, 2, 3],
    [4, 5],
  ],
  stops: {},
};
const near = (actual, expected) => {
  assert.ok(
    Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) < 0.0001,
    `expected ${actual} to match ${expected}`,
  );
};

test('two points on one painted segment join directly, including when commanded mid-stride', () => {
  const route = planHeroRoute(footpaths, [3, 0], [8, 1], 1.5);
  assert.deepEqual(route.points, [
    [3, 0],
    [8, 0],
  ]);
  near(sampleHeroRoute(route, 0.5).point, [5.5, 0]);
  assert.equal(sampleHeroRoute(route, 0.5).facing, 1);
  const reverse = planHeroRoute(
    footpaths,
    sampleHeroRoute(route, 0.5).point,
    [2, 0],
    1.5,
  );
  assert.deepEqual(reverse.points, [
    [5.5, 0],
    [2, 0],
  ]);
  assert.equal(sampleHeroRoute(reverse, 0.1).facing, -1);
});

test('a player-directed facility visit takes the winding road and its last gate approach', () => {
  const route = planHeroRoute(footpaths, [0, 0], [1, 11], 1, true);
  assert.deepEqual(route.points, [
    [0, 0],
    [10, 0],
    [10, 10],
    [1, 10],
    [1, 11],
  ]);
  near(sampleHeroRoute(route, 0).point, [0, 0]);
  near(sampleHeroRoute(route, 1).point, [1, 11]);
  assert.equal(route.length, 30);
  const fieldTap = planHeroRoute(footpaths, [0, 0], [1, 11], 1);
  near(fieldTap.points.at(-1), [1, 10]);
  near(nearestWalkPoint(footpaths, [1, 11], 1), [1, 10]);
});

test('unreachable islands do not create shortcuts through water or across blocked ground', () => {
  const route = planHeroRoute(footpaths, [0, 0], [9, 30], 1, true);
  assert.deepEqual(route.points, [[0, 0]]);
  assert.equal(route.length, 0);
  assert.equal(heroTravelMs(route), 0);
});

test('steering follows the connected lane in the requested direction and stops at its end', () => {
  near(walkLaneStep(footpaths, [8, 0], [1, 0], 1), [10, 0]);
  near(walkLaneStep(footpaths, [10, 0], [0, 1], 1), [10, 3.5]);
  near(walkLaneStep(footpaths, [8, 0], [-1, 0], 1), [4.5, 0]);
  near(walkLaneStep(footpaths, [10, 10], [0, 1], 1), [10, 10]);
  const headings = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ];
  const aspects = [1.5, 1672 / 941, 1752 / 897, 1672 / 941];
  for (const [i, network] of heroFootpaths.entries()) {
    for (const from of network.points) {
      for (const direction of headings) {
        const to = walkLaneStep(network, from, direction, aspects[i]);
        const route = planHeroRoute(network, from, to, aspects[i]);
        near(route.points.at(-1), to);
        assert.ok(
          route.length <= 3.5001,
          `step took ${route.length} from ${from.join(',')} to ${to.join(',')}`,
        );
      }
    }
  }
});

test('routes on all four district paintings use connected pedestrian lanes and finish on the requested foot', () => {
  for (const [index, map] of districtPaths.entries()) {
    const aspect = [1.5, 1672 / 941, 1752 / 897, 1672 / 941][index];
    const start = map.people.points[0];
    for (const key of Object.keys(map.people.stops)) {
      const end = map.people.points[Number(key)];
      const route = planHeroRoute(map.people, start, end, aspect);
      near(route.points[0], start);
      near(route.points.at(-1), end);
      const elapsed = heroTravelMs(route);
      assert.ok(elapsed >= 0 && elapsed <= 3200);
      for (let i = 0; i <= 20; i++) {
        const sample = sampleHeroRoute(route, i / 20);
        near(nearestWalkPoint(map.people, sample.point, aspect), sample.point);
      }
    }
  }
});

test('every plot gate and public work has a connected painted approach after district rotations', () => {
  const targets = [
    'market',
    'civic',
    'gathering',
    'station',
    'works',
    ...Array.from({ length: 6 }, (_, plot) => ({ plot })),
  ];
  for (const [terrain, paths] of heroFootpaths.entries()) {
    const aspect = [1.5, 1672 / 941, 1752 / 897, 1672 / 941][terrain];
    for (const district of [terrain, terrain + 12]) {
      let from = paths.points[0];
      for (const target of targets) {
        const foot = heroSitePoint(terrain, district, target);
        near(nearestWalkPoint(paths, foot, aspect), foot);
        const route = planHeroRoute(paths, from, foot, aspect, true);
        near(route.points.at(-1), foot);
        for (let i = 0; i <= 32; i++) {
          const sample = sampleHeroRoute(route, i / 32).point;
          near(nearestWalkPoint(paths, sample, aspect), sample);
        }
        from = foot;
      }
    }
  }
});
