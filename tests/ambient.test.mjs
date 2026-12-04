import assert from 'node:assert/strict';
import test from 'node:test';
import { connections, nextItinerary } from '../lib/town/ambient.ts';
import { birdCourse } from '../lib/town/bird-motion.ts';
import { districtPaths } from '../lib/town/paths.ts';

function repeatableRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('repeated journeys between the same perches vary and resolve short aerial turns', () => {
  const lane = [
    [40, 35],
    [60, 35],
  ];
  for (const species of ['swallow', 'gull']) {
    const routes = new Set();
    const random = repeatableRandom(653);
    let direct = 0,
      sweeping = 0;
    for (let trip = 0; trip < 100; trip++) {
      const course = birdCourse(species, lane, 1.7, random);
      assert.deepEqual(course[0], lane[0]);
      assert.deepEqual(course.at(-1), lane.at(-1));
      assert.ok(
        course.every(([x, y]) => x >= 1 && x <= 98 && y >= 1 && y <= 98),
      );
      const deviation = Math.max(...course.map(([, y]) => Math.abs(y - 35)));
      if (deviation < 1) direct++;
      if (deviation > 2.25) sweeping++;
      // No two samples may span a visibly angular chord across a tight turn.
      for (let i = 1; i < course.length; i++)
        assert.ok(
          Math.hypot(
            course[i][0] - course[i - 1][0],
            course[i][1] - course[i - 1][1],
          ) < 2.7,
        );
      routes.add(JSON.stringify(course));
    }
    assert.ok(direct >= 20 && sweeping >= 10);
    assert.equal(routes.size, 100);
  }
});

test('a swimming or foraging group varies its landing inside its own habitat', () => {
  for (const [species, network, start] of [
    ['swan', districtPaths[0].water, 24],
    ['ducks', districtPaths[0].water, 12],
    ['pheasant', districtPaths[0].pasture, 0],
  ]) {
    const graph = connections(network);
    const trip = nextItinerary(
      network,
      graph,
      start,
      [],
      new Map(),
      species,
      '',
      1.7,
      repeatableRandom(45),
    );
    const lane = trip.nodes.map((i) => network.points[i]);
    const [x, y] = [0, 1].map((axis) => lane.map((p) => p[axis]));
    const random = repeatableRandom(28);
    const stops = new Set();
    for (let i = 0; i < 20; i++) {
      const course = birdCourse(species, lane, 1.7, random);
      assert.deepEqual(course[0], lane[0]);
      for (const point of course) {
        assert.ok(point[0] >= Math.min(...x) && point[0] <= Math.max(...x));
        assert.ok(point[1] >= Math.min(...y) && point[1] <= Math.max(...y));
      }
      stops.add(JSON.stringify(course.at(-1)));
    }
    assert.equal(stops.size, 20);
  }
});

test('both three-perch landscapes admit different future flights from every perch', () => {
  for (const terrain of [1, 2]) {
    const sky = districtPaths[terrain].sky;
    const graph = connections(sky);
    const routes = new Set();
    const count = Object.keys(sky.stops).length;
    const recent = [];
    const random = repeatableRandom(145 + terrain);
    const traffic = new Map();
    let current = Number(Object.keys(sky.stops)[0]);
    for (let flight = 0; flight < 180; flight++) {
      const trip = nextItinerary(
        sky,
        graph,
        current,
        recent,
        traffic,
        'swallow',
        'perch',
        1.7,
        random,
      );
      assert.ok(trip);
      assert.notEqual(trip.destination, current);
      assert.equal(trip.nodes[0], current);
      assert.equal(trip.nodes.at(-1), trip.destination);
      for (let i = 1; i < trip.nodes.length; i++)
        assert.ok(graph.get(trip.nodes[i - 1]).includes(trip.nodes[i]));
      routes.add(current + '>' + trip.destination);
      recent.push(current);
      if (recent.length > 3) recent.shift();
      current = trip.destination;
    }
    assert.equal(routes.size, count * (count - 1));
  }
});

test('a sheep chooses an unoccupied grazing spot on a connected route', () => {
  const pasture = districtPaths[1].pasture;
  const graph = connections(pasture);
  const reserved = Number(Object.keys(pasture.stops)[1]);
  const traffic = new Map([
    ['other sheep', { network: pasture, destination: reserved }],
  ]);
  const random = repeatableRandom(188);
  for (let turn = 0; turn < 60; turn++) {
    const result = nextItinerary(
      pasture,
      graph,
      0,
      [],
      traffic,
      'sheep',
      'grass',
      1.7,
      random,
    );
    assert.ok(result);
    assert.notEqual(result.destination, reserved);
  }
});
