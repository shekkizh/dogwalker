import type { Network, Point } from './paths';

export type Itinerary = {
  nodes: number[];
  destination: number;
};
export type Neighbors = Map<number, number[]>;
export type Traffic = Map<string, { network: Network; destination: number }>;

export function connections(network: Network): Neighbors {
  const neighbors: Neighbors = new Map();
  for (const lane of network.lanes) {
    for (let i = 1; i < lane.length; i++) {
      const a = lane[i - 1],
        b = lane[i];
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const list = neighbors.get(from) ?? [];
        if (!list.includes(to)) list.push(to);
        neighbors.set(from, list);
      }
    }
  }
  return neighbors;
}

export function distance(a: Point, b: Point, aspect: number) {
  return Math.hypot(b[0] - a[0], (b[1] - a[1]) / aspect);
}

export function nearestStop(network: Network, home: Point, aspect: number) {
  let match = 0,
    best = Infinity;
  for (const key of Object.keys(network.stops)) {
    const id = Number(key);
    const d = distance(home, network.points[id], aspect);
    if (d < best) {
      match = id;
      best = d;
    }
  }
  return match;
}

/** Choose a reachable destination, then follow connected painted lanes. A
 * small change in edge costs lets two plausible approaches win on different trips. */
export function nextItinerary(
  network: Network,
  neighbors: Neighbors,
  start: number,
  history: readonly number[],
  traffic: Traffic,
  key: string,
  preference: string,
  aspect: number,
  random: () => number,
): Itinerary | null {
  const costs = new Map([[start, 0]]);
  const prev = new Map<number, number>();
  const todo = new Set([start]);
  while (todo.size) {
    let here = -1,
      shortest = Infinity;
    for (const id of todo)
      if (costs.get(id)! < shortest) {
        here = id;
        shortest = costs.get(id)!;
      }
    todo.delete(here);
    for (const next of neighbors.get(here) ?? []) {
      const d = distance(network.points[here], network.points[next], aspect);
      const cost = shortest + d * (0.86 + random() * 0.28);
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      costs.set(next, cost);
      prev.set(next, here);
      todo.add(next);
    }
  }
  const taken = new Set(
    [...traffic]
      .filter(([other, res]) => other !== key && res.network === network)
      .map(([, res]) => res.destination),
  );
  const reachable = [...costs.keys()].filter(
    (id) => id !== start && network.stops[id],
  );
  if (!reachable.length) return null;
  const vacant = reachable.filter((id) => !taken.has(id));
  const open = vacant.length ? vacant : reachable;
  // A strict exclusion window becomes a fixed A-B-C loop in a small cove
  // or treetop network. Keep revisits possible, with a lower probability.
  // Only rule out a third consecutive reversal along the same pair of stops.
  const justReturned = history.length >= 2 && history.at(-2) === start;
  const pool =
    justReturned && open.length > 1
      ? open.filter((id) => id !== history.at(-1))
      : open;
  const weights = pool.map((id) => {
    const previous = history.lastIndexOf(id);
    const absence = history.length - previous;
    const novelty =
      previous < 0 ? 1 : absence === 1 ? 0.28 : absence === 2 ? 0.55 : 0.8;
    const interest =
      preference && network.stops[id].includes(preference) ? 2.8 : 1;
    return (novelty * interest) / Math.sqrt(4 + costs.get(id)!);
  });
  let pick = random() * weights.reduce((a, b) => a + b, 0);
  let destination = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      destination = pool[i];
      break;
    }
  }
  const nodes = [destination];
  while (nodes[0] !== start) nodes.unshift(prev.get(nodes[0])!);
  return { nodes, destination };
}
