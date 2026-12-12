import { chapters } from './story.ts';

export type Choice = 0 | 1;
// A walk records the destination. A negative destination is Mochi's fetch.
type Trip = { route: number[]; choice: Choice };
export type Game = {
  completed: Trip[];
  route: number[];
  best: number[];
  records: number[];
  endings: Choice[];
};
export const fresh = (): Game => ({
  completed: [],
  route: [],
  records: chapters.map(() => 0),
  best: chapters.map(() => 0),
  endings: [],
});

export const edges = [1, 3, 4, 6, 7, 12, 23, 34, 45, 56, 67, 17];
export const ends = (edge: number) => [Math.floor(edge / 10), edge % 10];
export const link = (a: number, b: number) =>
  Math.min(a, b) * 10 + Math.max(a, b);

export function position(index: number, route: number[], perk?: Choice) {
  const chapter = chapters[index];
  const walks = route.filter((n) => n >= 0);
  const here = walks.at(-1) ?? 0;
  const moves = walks.length;
  const seen = new Set(route.map(Math.abs));
  const closed = chapter.gates[(moves + 1) % 2];
  const count = (type: string) =>
    chapter.stops.filter((stop, i) => seen.has(i) && stop.type === type).length;
  const fetches = 1 + Number(perk === 1) - (route.length - moves);
  const limit = chapter.target + 2 * count('food') + (perk === 0 ? 1 : 0);
  const clues = count('clue');
  const friends = count('friend');
  const ready = clues === 3;
  const done = ready && chapter.stops[here].type === 'finish';
  const score = Number(done) + Number(moves <= limit) + Number(friends === 2);
  const adjacent = (to: number) =>
    edges.includes(link(here, to)) && to !== here;
  const canFetch = (to: number) =>
    fetches > 0 &&
    adjacent(to) &&
    !seen.has(to) &&
    chapter.stops[to]?.type === 'clue';
  const canWalk = (to: number) =>
    adjacent(to) && !closed.includes(link(here, to));
  return {
    here,
    moves,
    seen,
    closed,
    fetches,
    limit,
    clues,
    friends,
    ready,
    done,
    score,
    canFetch,
    canWalk,
  };
}
export function current(game: Game) {
  const index = game.completed.length;
  return position(index, game.route, game.completed.at(-1)?.choice);
}

// Include gate parity in a breadth-first search. A detour can open a closed path.
export function pathTo(index: number, here: number, moves: number, to: number) {
  const queue = [[here]];
  const seen = new Set<number>();
  for (const path of queue) {
    const node = path[path.length - 1];
    if (node === to) return path.slice(1);
    const parity = (moves + path.length) % 2;
    const key = node * 2 + parity;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const edge of edges) {
      if (chapters[index].gates[parity].includes(edge)) continue;
      const [a, b] = ends(edge);
      if (node === a || node === b) queue.push([...path, node === a ? b : a]);
    }
  }
  return [];
}

export function finish(game: Game, choice: Choice): Game {
  const i = game.completed.length;
  const state = current(game);
  if (!state.done) return game;
  const best = game.best.slice();
  const records = game.records.slice();
  if (state.score === 3 && (!records[i] || records[i] > state.moves))
    records[i] = state.moves;
  best[i] = Math.max(best[i], state.score);
  return {
    ...game,
    completed: [...game.completed, { choice, route: game.route }],
    route: [],
    best,
    records,
    endings:
      i === chapters.length - 1
        ? [...new Set([...game.endings, choice])]
        : game.endings,
  };
}

export function restore(raw: string | null): Game {
  if (!raw) return fresh();
  try {
    const game = JSON.parse(raw) as Game;
    const choice = (n: unknown) => n === 0 || n === 1;
    game.records ??= chapters.map(() => 0);
    if (
      !Array.isArray(game.records) ||
      game.records.length !== chapters.length ||
      !game.records.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      !Array.isArray(game.best) ||
      game.best.length !== chapters.length ||
      !game.best.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) ||
      !Array.isArray(game.endings) ||
      !game.endings.every(choice) ||
      new Set(game.endings).size !== game.endings.length ||
      !Array.isArray(game.completed) ||
      game.completed.length > chapters.length ||
      !Array.isArray(game.route)
    )
      return fresh();
    for (let i = 0; i <= game.completed.length; i++) {
      if (i === chapters.length)
        return game.route.length === 0 ? game : fresh();
      const trip = game.completed[i];
      if (i < game.completed.length && (!trip || !choice(trip.choice)))
        return fresh();
      const route = trip ? trip.route : game.route;
      if (!Array.isArray(route)) return fresh();
      const perk = game.completed[i - 1]?.choice;
      const visited: number[] = [];
      for (const n of route) {
        const state = position(i, visited, perk);
        if (
          !Number.isInteger(n) ||
          n < -7 ||
          n > 7 ||
          !(n < 0 ? state.canFetch(-n) : state.canWalk(n))
        )
          return fresh();
        visited.push(n);
      }
      if (trip && !position(i, route, perk).done) return fresh();
    }
    return game;
  } catch {
    return fresh();
  }
}
