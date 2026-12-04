import type { HireId } from './crew-requests.ts';
import type { TrailSpot } from './mochi-trail.ts';
import type { Good } from './town-state.ts';
import { sprite } from './sprites.ts';

const badgeWidths = {
  build: 157,
  coin: 143,
  crest: 153,
  districts: 182,
  maya: 158,
  'maya-mayor': 158,
  orders: 164,
  star: 158,
  stock: 166,
} as const;

export type TownIcon = keyof typeof badgeWidths | Good | HireId;

export function uiSprite(name: TownIcon) {
  if (name in badgeWidths)
    return sprite(
      'ui/' + name,
      1,
      badgeWidths[name as keyof typeof badgeWidths],
      160,
    );
  const size = name === 'june' || name === 'theo' || name === 'bea' ? 96 : 144;
  return sprite('ui/' + name, 1, size);
}

export function findSprite(kind: TrailSpot['kind']) {
  return sprite('finds/' + kind, 1, 144);
}

export const surveyLanding = sprite('life/survey-landing', 1, 288);
// The exposed part of the leaning ferrykeeper is 46px high in a 100px boat cel.
export const ferrySprite = { ...sprite('life/ferry', 4), personCellsWide: 1.5 };
