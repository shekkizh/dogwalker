import { connections, distance } from './ambient.ts';
import type { Network, Point } from './paths.ts';

export type HeroActivity =
  | 'walk'
  | 'harvest'
  | 'pick'
  | 'bake'
  | 'deliver'
  | 'build'
  | 'celebrate'
  | 'sniff'
  | 'milk'
  | 'churn';

export interface HeroCommand {
  id: number;
  district: number;
  /** Ground coordinates in the original, unmirrored landscape painting. */
  point: Point;
  activity: HeroActivity;
  label: string;
  /** For a plain walk to a building, continue through its gate to its foot. */
  atSite?: boolean;
}

interface Attachment {
  a: number;
  b: number;
  point: Point;
  distance: number;
}

function attach(network: Network, p: Point, aspect: number): Attachment {
  let best: Attachment = {
    a: 0,
    b: 0,
    point: network.points[0] ?? p,
    distance: Infinity,
  };
  for (const lane of network.lanes) {
    for (let i = 1; i < lane.length; i++) {
      const a = lane[i - 1],
        b = lane[i];
      const start = network.points[a],
        end = network.points[b];
      const dx = end[0] - start[0],
        dy = (end[1] - start[1]) / aspect;
      const square = dx * dx + dy * dy;
      if (!square) continue;
      const t = Math.min(
        1,
        Math.max(
          0,
          ((p[0] - start[0]) * dx + ((p[1] - start[1]) * dy) / aspect) / square,
        ),
      );
      const point: Point = [
        start[0] + t * dx,
        start[1] + t * (end[1] - start[1]),
      ];
      const d = distance(p, point, aspect);
      if (d < best.distance) best = { a, b, point, distance: d };
    }
  }
  return best;
}

/** A tap on a river, roof or fence moves to its closest painted pedestrian lane. */
export function nearestWalkPoint(
  network: Network,
  target: Point,
  aspect: number,
): Point {
  return attach(network, target, aspect).point;
}

// A directional step follows the road under Maya's feet. A nearby parallel
// road may look close in the painting but take a long trip to reach.
export function walkLaneStep(
  network: Network,
  from: Point,
  direction: Point,
  aspect: number,
): Point {
  if (!network.lanes.length) return from;
  const start = attach(network, from, aspect);
  const neighbors = connections(network);
  let point = start.point;
  let candidates = [start.a, start.b];
  const junction = candidates.find(
    (id) => distance(network.points[id], point, aspect) < 0.002,
  );
  if (junction !== undefined) {
    point = network.points[junction];
    candidates = neighbors.get(junction) ?? [];
  }
  let remaining = 3.5;
  while (remaining > 0) {
    let next: number | undefined;
    let bestAlignment = 0;
    for (const id of candidates) {
      const end = network.points[id];
      const length = distance(point, end, aspect);
      if (!length) continue;
      const alignment =
        ((end[0] - point[0]) * direction[0] +
          ((end[1] - point[1]) / aspect) * direction[1]) /
        length;
      if (alignment > bestAlignment) {
        next = id;
        bestAlignment = alignment;
      }
    }
    if (next === undefined) break;
    const end = network.points[next];
    const length = distance(point, end, aspect);
    if (length >= remaining) {
      const t = remaining / length;
      return [
        point[0] + (end[0] - point[0]) * t,
        point[1] + (end[1] - point[1]) * t,
      ];
    }
    remaining -= length;
    point = end;
    candidates = neighbors.get(next) ?? [];
  }
  return point;
}

export interface HeroRoute {
  points: Point[];
  cumulative: number[];
  length: number;
}

function measure(points: Point[], aspect: number): HeroRoute {
  const compact: Point[] = [points[0]];
  const cumulative = [0];
  let length = 0;
  for (const p of points.slice(1)) {
    const d = distance(compact[compact.length - 1], p, aspect);
    if (d < 0.00001) continue;
    length += d;
    compact.push(p);
    cumulative.push(length);
  }
  return { points: compact, cumulative, length };
}

/** Split the two closest lane segments at exact entry/exit points. All intervening
 * turns remain on the pedestrian network, including when redirected midway down a lane. */
export function planHeroRoute(
  network: Network,
  from: Point,
  to: Point,
  aspect: number,
  atSite = false,
): HeroRoute {
  if (!network.points.length || !network.lanes.length)
    return measure([from], aspect);
  const start = attach(network, from, aspect),
    end = attach(network, to, aspect);
  const vertices = [...network.points, start.point, end.point];
  const begin = vertices.length - 2,
    finish = vertices.length - 1;
  const graph = connections(network);
  function connect(a: number, b: number) {
    const left = graph.get(a) ?? [];
    const right = graph.get(b) ?? [];
    left.push(b);
    right.push(a);
    graph.set(a, left);
    graph.set(b, right);
  }
  connect(begin, start.a);
  connect(begin, start.b);
  connect(finish, end.a);
  connect(finish, end.b);
  if (
    (start.a === end.a && start.b === end.b) ||
    (start.a === end.b && start.b === end.a)
  )
    connect(begin, finish);

  const costs = new Map([[begin, 0]]);
  const previous = new Map<number, number>();
  const pending = new Set([begin]);
  while (pending.size) {
    let current = -1,
      lowest = Infinity;
    for (const id of pending) {
      const cost = costs.get(id)!;
      if (cost < lowest) {
        current = id;
        lowest = cost;
      }
    }
    pending.delete(current);
    if (current === finish) break;
    for (const next of graph.get(current) ?? []) {
      const cost = lowest + distance(vertices[current], vertices[next], aspect);
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      costs.set(next, cost);
      previous.set(next, current);
      pending.add(next);
    }
  }
  // Never invent a crossing between two disconnected road networks.
  if (!previous.has(finish)) return measure([from], aspect);
  const route: Point[] = [];
  for (
    let cursor: number | undefined = finish;
    cursor !== undefined;
    cursor = previous.get(cursor)
  )
    route.push(vertices[cursor]);
  route.reverse();
  return measure([from, ...route, ...(atSite ? [to] : [])], aspect);
}

export function sampleHeroRoute(
  route: HeroRoute,
  fraction: number,
): { point: Point; facing: number } {
  if (route.points.length === 1) return { point: route.points[0], facing: 0 };
  const d = Math.max(0, Math.min(1, fraction)) * route.length;
  let i = 1;
  while (i < route.points.length - 1 && route.cumulative[i] < d) i++;
  const a = route.points[i - 1],
    b = route.points[i];
  const t =
    (d - route.cumulative[i - 1]) /
    (route.cumulative[i] - route.cumulative[i - 1]);
  return {
    point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    facing: Math.sign(b[0] - a[0]),
  };
}

export function heroTravelMs(route: HeroRoute) {
  return route.length < 0.01
    ? 0
    : Math.min(3200, Math.max(220, route.length * 62));
}
