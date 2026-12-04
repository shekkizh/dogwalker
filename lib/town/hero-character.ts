import { defineCharacter, sprite } from './sprites.ts';

const pose = (name: string, frames = 4) => sprite('life/maya-' + name, frames);

// The artist painted Maya and Mochi together in every cel of these strips.
export const mayaAndMochi = defineCharacter('maya', {
  portrait: sprite('ui/maya', 1, 158, 160),
  rest: pose('pause'),
  walk: pose('walk', 6),
  harvest: pose('harvest'),
  pick: pose('pick'),
  bake: pose('bake'),
  deliver: pose('deliver'),
  build: pose('build'),
  celebrate: pose('celebrate'),
  sniff: pose('sniff'),
  milk: pose('milk'),
  churn: pose('churn'),
});
