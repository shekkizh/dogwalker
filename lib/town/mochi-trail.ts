import type { Town } from './simulation.ts';
import { currentScentDistrict } from './maya-journal.ts';
import { districtPaths, type Point } from './paths.ts';

const discoveries = {
  bench: [
    'Park bench',
    'A curl of wood and the scent of fresh varnish.',
    'Carved wooden bird',
    'Mochi noses a little wooden bird out from under the seat.',
  ],
  garden: [
    'Flower garden',
    'Lavender on the breeze. Something rattles among the stems.',
    'Lavender sachet',
    'A ribbon peeks through the lavender. Mochi waits while you untangle it.',
  ],
  orchard: [
    'Orchard lane',
    'Apple blossom and a hint of beeswax.',
    'Pressed apple blossom',
    'Mochi sniffs a folded paper. Inside is a blossom, pressed flat.',
  ],
  market: [
    'Market lane',
    'Twine, wrapping paper and a little cinnamon.',
    'Brass market token',
    'Mochi paws at a paper parcel. A brass token rolls into your palm.',
  ],
  green: [
    'Village green',
    'Freshly cut grass and the faintest jingle.',
    'Picnic bell',
    'Mochi rolls onto the grass beside a tiny lost picnic bell.',
  ],
  bridge: [
    'Footbridge',
    'Old wet timber. Something clicks beneath the boards.',
    'Glass marble',
    'Mochi finds a blue marble lodged between the planks.',
  ],
  shore: [
    'Harbor shore',
    'Salt, seaweed and the sound of a hollow shell.',
    'Striped shell',
    'Mochi looks up with sand on his nose. The shell is striped like a sunrise.',
  ],
  station: [
    'Station path',
    'Coal smoke and old paper carried on the wind.',
    'Vintage train ticket',
    'Mochi pins a fluttering ticket with one paw.',
  ],
  birches: [
    'Birch grove',
    'Peeling bark and the soft rattle of leaves.',
    'Birch-bark boat',
    'Mochi watches you lift a tiny folded boat from the leaves.',
  ],
} as const;
type FindKind = keyof typeof discoveries;
type TrailFind = { kind: FindKind; district: number };
export interface TrailRecord {
  finds: number;
  unlockAt: number;
  last: TrailFind | null;
  /** First known location of each distinct find. Older saves kept only the latest. */
  collection?: TrailFind[];
}
export function trailCollection(record: TrailRecord): TrailFind[] {
  return record.collection ?? (record.last ? [record.last] : []);
}

export function trailFindName(kind: FindKind) {
  return discoveries[kind][2];
}
export const emptyTrail = (): TrailRecord => ({
  finds: 0,
  unlockAt: 0,
  last: null,
});
const nonnegative = (n: unknown) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
export function validTrail(
  value: unknown,
  districtCount: number,
): value is TrailRecord {
  if (!value || typeof value !== 'object') return false;
  const t = value as TrailRecord;
  const validFind = (f: TrailFind | null): f is TrailFind =>
    !!f &&
    nonnegative(f.district) &&
    f.district < districtCount &&
    typeof f.kind === 'string' &&
    Object.hasOwn(discoveries, f.kind);
  return (
    nonnegative(t.finds) &&
    nonnegative(t.unlockAt) &&
    (t.finds === 0 ? t.last === null : validFind(t.last)) &&
    (t.collection === undefined ||
      (Array.isArray(t.collection) &&
        t.collection.length <=
          Math.min(t.finds, Object.keys(discoveries).length) &&
        t.collection.every(validFind) &&
        new Set(t.collection.map((f) => f.kind)).size === t.collection.length &&
        (!t.last || t.collection.some((f) => f.kind === t.last?.kind))))
  );
}
export type TrailSpot = {
  node: number;
  point: Point;
  name: string;
  kind: FindKind;
};
export function mochiTrail(town: Town, districtId = town.activeDistrict) {
  const record = town.trail;
  const network = districtPaths[town.districts[districtId].terrain].people;
  const stops: TrailSpot[] = [];
  for (const [key, name] of Object.entries(network.stops)) {
    if (!Object.hasOwn(discoveries, name) || stops.some((s) => s.kind === name))
      continue;
    const kind = name as FindKind;
    stops.push({
      node: Number(key),
      kind,
      point: network.points[Number(key)],
      name: discoveries[kind][0],
    });
  }
  const serial = record.finds;
  const target = (serial + districtId) % stops.length;
  const other =
    (target + 1 + (Math.floor(serial / stops.length) % (stops.length - 1))) %
    stops.length;
  const correct = stops[target];
  const choices =
    (serial + districtId) % 2
      ? [correct, stops[other]]
      : [stops[other], correct];
  const jobsUntilReward = Math.max(
    0,
    record.unlockAt - (town.harvests + town.delivered + town.built),
  );
  return {
    serial,
    choices,
    correct,
    remaining: currentScentDistrict(town) === districtId ? 0 : jobsUntilReward,
    xp: jobsUntilReward === 0 ? 3 : 0,
    clue: discoveries[correct.kind][1],
  };
}
export function finishTrail(
  town: Town,
  action: { district: number; serial: number; spot: number },
) {
  if (action.district !== town.activeDistrict) return null;
  const trail = mochiTrail(town, action.district);
  if (
    trail.serial !== action.serial ||
    trail.remaining ||
    trail.correct.node !== action.spot
  )
    return null;
  const kind = trail.correct.kind;
  const last = { kind, district: action.district };
  const collection = trailCollection(town.trail);
  return {
    trail: {
      finds: trail.serial + 1,
      unlockAt: trail.xp
        ? town.harvests + town.delivered + town.built + 2
        : town.trail.unlockAt,
      last,
      collection: collection.some((f) => f.kind === kind)
        ? collection
        : [...collection, last],
    },
    coins: 0,
    xp: trail.xp,
    message: discoveries[kind][3] + (trail.xp ? ' +3 XP.' : ''),
  };
}
