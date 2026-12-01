import assert from 'node:assert/strict';
import test from 'node:test';
import { connections, nextItinerary } from '../lib/town/ambient.ts';
import { districtPaths } from '../lib/town/paths.ts';

function repeatableRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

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
