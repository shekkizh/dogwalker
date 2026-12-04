import type { BuildingKind, District } from './town-state.ts';
import { sprite, type Sprite } from './sprites.ts';

const common = {
  bakery: sprite('bakery', 1, 449, 460),
  dairy: sprite('dairy', 1, 453, 460),
  creamery: sprite('creamery', 1, 460),
  clearing: sprite('clearing', 1, 444, 460),
};

// Crops in a region use the same painting width. Each stage retains its own silhouette.
function cropKit(
  prefix: string,
  width: number,
  heights: Record<
    'field' | 'furrows' | 'seedlings' | 'orchard' | 'green-orchard',
    number
  >,
) {
  const crops = {} as Record<keyof typeof heights, Sprite>;
  for (const name of Object.keys(heights) as (keyof typeof heights)[])
    crops[name] = sprite(prefix + name, 1, width, heights[name]);
  return { ...common, ...crops };
}
const kits = [
  cropKit('', 460, {
    field: 395,
    furrows: 426,
    seedlings: 426,
    orchard: 432,
    'green-orchard': 432,
  }),
  cropKit('plots/valley/', 360, {
    field: 291,
    furrows: 289,
    seedlings: 291,
    orchard: 321,
    'green-orchard': 319,
  }),
  cropKit('plots/harbor/', 360, {
    field: 318,
    furrows: 318,
    seedlings: 318,
    orchard: 318,
    'green-orchard': 318,
  }),
  cropKit('plots/railway/', 360, {
    field: 294,
    furrows: 295,
    seedlings: 295,
    orchard: 308,
    'green-orchard': 308,
  }),
];
export type PlotArtStage =
  | BuildingKind
  | 'seedlings'
  | 'furrows'
  | 'green-orchard'
  | 'clearing';
export function buildingSprite(
  stage: PlotArtStage,
  terrain: District['terrain'],
) {
  return kits[terrain][stage];
}

const civicStages = [
  sprite('market', 1, 435, 460),
  sprite('pavilion', 1, 389, 460),
  sprite('conservatory', 1, 435, 460),
];
export function civicSprite(stage: number) {
  return civicStages[(stage - 1) % civicStages.length];
}

export const serviceSprites = {
  canal: sprite('life/irrigation-canal', 1, 260, 246),
  guild: sprite('life/makers-guild', 1, 245, 260),
  ferry: sprite('life/market-ferry', 1, 197, 230),
};
export const freightPlatform = sprite('life/freight-platform', 1, 230, 213);

/** Register a gathering and its furniture to the scale of the people using it. */
export function gatheringScene(
  name: string,
  width: number,
  height: number,
  personCellsWide: number,
) {
  return { ...sprite('life/' + name, 1, width, height), personCellsWide };
}

export const gatheringSprites = {
  growers: gatheringScene('growers-picnic', 240, 234, 2.3),
  makers: gatheringScene('makers-fair', 240, 236, 2.3),
  lanterns: gatheringScene('lantern-supper', 240, 220, 2.1),
};
