import { distance } from './ambient.ts';
import type { Point } from './paths';

export function betweenPoints(a: Point, b: Point, fraction: number): Point {
  return [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction];
}

// Turn frequency and maximum lateral reach (in map units) for one journey.
function courseShape(species: string, roll: number) {
  if (species === 'swallow') {
    if (roll < 0.32) return { turns: 0.2, reach: 1 }; // direct flight
    if (roll > 0.76) return { turns: 1.35, reach: 7 }; // hunting insects
    return { turns: 0.52, reach: 3.8 };
  }
  if (species === 'gull') {
    if (roll < 0.53) return { turns: 0.2, reach: 1 }; // long glide
    return { turns: 0.52, reach: 5 };
  }
  return { turns: species === 'pheasant' ? 1.35 : 0.52, reach: 0.62 };
}

/** Sample a fresh approach to the painted perch or feeding area on each departure. */
export function birdCourse(
  species: string,
  waypoints: readonly Point[],
  aspect: number,
  random: () => number,
): Point[] {
  const route = [...waypoints];
  const last = route.length - 1;
  const flying = species === 'swallow' || species === 'gull';
  if (!flying) {
    // A family can feed anywhere along the final patch of water or grass.
    route[last] = betweenPoints(route[last], route[last - 1], random() * 0.38);
  }
  const lengths = [0];
  for (let i = 1; i <= last; i++)
    lengths.push(lengths[i - 1] + distance(route[i - 1], route[i], aspect));
  const total = lengths[last];
  if (!total) return route;
  const phase = random() * Math.PI * 2;
  const shape = courseShape(species, random());
  const turns = shape.turns * (1 + random());
  const bend = (0.55 + random() * 0.45) * Math.min(total * 0.32, shape.reach);
  // Small deviations on water and grass stay in the authored reach of this trip.
  const limits = [0, 1].map((axis) => {
    const values = route.map((p) => p[axis]);
    return flying
      ? [Math.min(1, ...values), Math.max(98, ...values)]
      : [Math.min(...values), Math.max(...values)];
  });
  // A short hunting flight can turn several times. Resolve the arc even when
  // the underlying landmark route covers very little ground.
  const steps = Math.ceil(
    Math.max(6, flying ? 22 * turns : 0, total / (flying ? 1.1 : 0.45)),
  );
  const bound = (v: number, axis: number) =>
    Math.max(limits[axis][0], Math.min(limits[axis][1], v));
  const result = [route[0]];
  let leg = 1;
  for (let step = 1; step < steps; step++) {
    const t = step / steps;
    const d = t * total;
    while (lengths[leg] < d) leg++;
    const f = (d - lengths[leg - 1]) / (lengths[leg] - lengths[leg - 1]);
    const [x, y] = betweenPoints(route[leg - 1], route[leg], f);
    const envelope = bend * Math.sin(Math.PI * t);
    const angle = phase + turns * Math.PI * 2 * t;
    result.push([
      bound(x + envelope * 0.65 * Math.cos(angle), 0),
      bound(y + envelope * Math.sin(angle), 1),
    ]);
  }
  result.push(route[last]);
  return result;
}
