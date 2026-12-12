import test from 'node:test';
import assert from 'node:assert/strict';
import {
  current,
  finish,
  fresh,
  pathTo,
  position,
  restore,
} from '../lib/crossing/game.ts';
import {
  baskets,
  captainTargets,
  chapters,
  ending,
} from '../lib/crossing/story.ts';

// The board has an outer ring and five spokes. Keep this oracle independent of
// the engine's edge list, traversal helpers, route replay and star calculation.
const trails = [
  [1, 3, 4, 6, 7],
  [0, 2, 7],
  [1, 3],
  [0, 2, 4],
  [0, 3, 5],
  [4, 6],
  [0, 5, 7],
  [0, 1, 6],
];

function openTrails(chapter, at, moves) {
  const closed = chapter.gates[moves % 2 === 0 ? 1 : 0];
  return trails[at].filter(
    (to) => !closed.includes(at < to ? 10 * at + to : 10 * to + at),
  );
}

function perfectRoute(chapter, perk) {
  const { stops, target } = chapter;
  const mask = (type) =>
    stops.reduce(
      (bits, stop, i) => (stop.type === type ? bits | (1 << i) : bits),
      0,
    );
  const required = mask('friend') | mask('clue');
  const bread = mask('food');
  const allowance = target + (perk === 0 ? 1 : 0);
  const queue = [
    { at: 0, seen: 0, moves: 0, fetches: perk === 1 ? 2 : 1, route: [] },
  ];
  const visited = new Set();
  for (const { at, seen, moves, fetches, route } of queue) {
    const id = [at, seen, moves, fetches].join();
    if (visited.has(id) || moves > allowance + 2) continue;
    visited.add(id);
    const limit = allowance + (seen & bread ? 2 : 0);
    if (
      (seen & required) === required &&
      stops[at].type === 'finish' &&
      moves <= limit
    )
      return route;
    for (const to of openTrails(chapter, at, moves)) {
      queue.push({
        at: to,
        seen: seen | (1 << to),
        moves: moves + 1,
        fetches,
        route: route.concat(to),
      });
    }
    if (!fetches) continue;
    for (const to of trails[at]) {
      if (stops[to].type !== 'clue' || seen & (1 << to)) continue;
      queue.push({
        at,
        seen: seen | (1 << to),
        moves,
        fetches: fetches - 1,
        route: route.concat(-to),
      });
    }
  }
  assert.fail('No three-star route for ' + chapter.name + ' with perk ' + perk);
}

const roundTrip = (game) => restore(JSON.stringify(game));

function play(choice, initial = fresh()) {
  let game = initial;
  for (const [index, chapter] of chapters.entries()) {
    const perk = index ? choice : undefined;
    assert.equal(current(game).fetches, perk === 1 ? 2 : 1);
    assert.equal(current(game).limit, chapter.target + (perk === 0 ? 1 : 0));
    const route = perfectRoute(chapter, perk);
    for (const step of route) {
      const before = current(game);
      assert.ok(
        step < 0 ? before.canFetch(-step) : before.canWalk(step),
        chapter.name + ' step ' + step,
      );
      game = { ...game, route: game.route.concat(step) };
      assert.deepEqual(roundTrip(game), game);
    }
    const result = current(game);
    assert.equal(result.clues, 3);
    assert.equal(result.friends, 2);
    assert.ok(result.moves <= result.limit);
    assert.equal(result.done, true);
    assert.equal(result.score, 3);
    game = finish(game, choice);
    assert.deepEqual(game.completed[index], { choice, route });
    assert.deepEqual(game.route, []);
    assert.deepEqual(roundTrip(game), game);
  }
  assert.deepEqual(
    game.best,
    chapters.map(() => 3),
  );
  return game;
}

test('both perks can earn every star and unlock both endings across replays', () => {
  const first = play(0);
  assert.deepEqual(first.endings, [0]);
  const second = play(1, { ...first, completed: [] });
  assert.deepEqual(second.endings, [0, 1]);
  const repeat = play(1, { ...second, completed: [] });
  assert.deepEqual(repeat.endings, [0, 1]);
  assert.equal(ending.length, 2);
  assert.notDeepEqual(ending[0], ending[1]);
});

test('every puzzle has three clues and an answer expressible with the available options', () => {
  for (const { stops, at, puzzle, choices } of chapters) {
    assert.equal(stops.length, trails.length);
    assert.equal(at.length, trails.length);
    assert.equal(choices.length, 2);
    assert.equal(stops.filter((s) => s.type === 'clue').length, 3);
    assert.equal(stops.filter((s) => s.type === 'friend').length, 2);
    assert.equal(stops.filter((s) => s.type === 'finish').length, 1);
    assert.equal(stops.filter((s) => s.type === 'food').length, 1);
    assert.ok(puzzle.answer.length);
    for (const i of puzzle.answer) assert.ok(puzzle.options[i]);
  }
});

test('every path preview is shortest and legal on each successive gate phase', () => {
  for (const [index, chapter] of chapters.entries()) {
    for (const start of trails.keys()) {
      for (const phase of [0, 1]) {
        // Expand a whole layer of destinations at a time. A node visited on
        // the opposite phase must be allowed back into the frontier.
        const distances = new Map([[start, 0]]);
        let frontier = new Set([start]);
        for (
          let d = 1;
          distances.size < trails.length && d <= 2 * trails.length;
          d++
        ) {
          const next = new Set();
          for (const at of frontier) {
            for (const to of openTrails(chapter, at, phase + d - 1)) {
              next.add(to);
              if (!distances.has(to)) distances.set(to, d);
            }
          }
          frontier = next;
        }
        assert.equal(distances.size, trails.length);
        for (const [goal, distance] of distances) {
          const path = pathTo(index, start, phase, goal);
          assert.equal(path.length, distance);
          let at = start;
          for (const [step, to] of path.entries()) {
            assert.ok(openTrails(chapter, at, phase + step).includes(to));
            at = to;
          }
          assert.equal(at, goal);
        }
      }
    }
  }
});

test('Mochi fetches clues through a closed gate without advancing the gates or moving Maya', () => {
  const start = position(1, [], 1);
  assert.ok(!start.canWalk(1));
  assert.ok(start.canFetch(1));
  assert.ok(!start.canFetch(3));
  const fetched = position(1, [-1], 1);
  assert.deepEqual(fetched.closed, start.closed);
  assert.equal(fetched.here, 0);
  assert.equal(fetched.moves, 0);
  assert.equal(fetched.clues, 1);
  assert.ok(!fetched.canFetch(1));
  assert.ok(fetched.canFetch(6));
  assert.equal(position(1, [-1, -6], 1).fetches, 0);
  assert.ok(!position(1, [-1], 0).canFetch(6));
  assert.notDeepEqual(position(1, [-1, 4], 1).closed, start.closed);
});

test('revisits award bread, clues, and friendship only once and late arrivals can finish', () => {
  const start = fresh();
  assert.equal(finish(start, 1), start);
  const detour = position(0, [4, 0, 4, 0, 1, 2, 1, 2]);
  assert.equal(detour.limit, chapters[0].target + 2);
  assert.equal(detour.friends, 1);
  assert.equal(detour.clues, 1);
  assert.equal(detour.done, false);
  const late = { ...start, route: [7, 0, 7, 0, 3, 2, 3, 0, 4, 5] };
  assert.deepEqual(roundTrip(late), late);
  assert.equal(current(late).score, 1);
  assert.equal(finish(late, 0).best[0], 1);
  const previous = { ...late, best: [3, 0, 0, 0] };
  assert.equal(finish(previous, 0).best[0], 3);
  assert.deepEqual(previous.completed, []);
});

test('invalid saves cannot skip chapters, bypass gates or spend unearned fetches', () => {
  const blank = fresh();
  for (const raw of [null, '', 'undefined', '{', 'null', '[]', '{}'])
    assert.deepEqual(restore(raw), blank);
  const trip = { choice: 0, route: perfectRoute(chapters[0]) };
  const bad = [
    { best: [0] },
    { best: [0, 0, 4, 0] },
    { best: [-1, 0, 0, 0] },
    { best: [0, 1.5, 0, 0] },
    { endings: [2] },
    { endings: [0, 1, 0] },
    { endings: '1' },
    { completed: '1' },
    { completed: [{ ...trip, choice: 2 }] },
    { completed: [{ choice: 0, route: [3] }] },
    { completed: [{ choice: 0, route: '3' }] },
    { completed: [trip], route: [1] },
    { completed: [trip], route: [-1, -6] },
    { completed: [{ ...trip, choice: 1 }], route: [-1, -1] },
    ...[null, false, 0, ''].map((value) => ({ completed: [value] })),
    ...[
      '3',
      [8],
      [-8],
      [1.5],
      ['3'],
      [null],
      [0],
      [2],
      [-2],
      [-1],
      [3, 3],
      [3, -2, -4],
    ].map((route) => ({ route })),
  ];
  for (const patch of bad)
    assert.deepEqual(
      roundTrip({ ...blank, ...patch }),
      blank,
      JSON.stringify(patch),
    );
  const won = play(0);
  assert.deepEqual(roundTrip({ ...won, route: [1] }), blank);
  assert.deepEqual(
    roundTrip({ ...won, completed: won.completed.concat(trip) }),
    blank,
  );
});

test('record targets are achievable together and slower three-star finishes preserve them', () => {
  const game = play(1);
  assert.deepEqual(game.records, captainTargets);
  const replay = play(0, { ...game, completed: [] });
  assert.deepEqual(replay.records, captainTargets);
  assert.deepEqual(replay.endings, [1, 0]);
});

test('there is a unique way to balance the supper with Mochi on the left', () => {
  const solutions = [];
  for (let mask = 0; mask < 1 << baskets.length; mask++) {
    let left = 4,
      right = 0;
    const moved = [];
    for (const [i, b] of baskets.entries()) {
      if (mask & (1 << i)) {
        right += b.kg;
        moved.push(i);
      } else left += b.kg;
    }
    if (left === right) solutions.push(moved);
  }
  assert.deepEqual(solutions, [chapters.at(-1).puzzle.answer]);
});
