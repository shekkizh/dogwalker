import type { Point } from './paths.ts';
import { defineCharacter, spawnCharacter, sprite } from './sprites.ts';

function household<const Name extends string>(
  name: Name,
  trade: string,
  point: Point,
) {
  const id = name.toLowerCase();
  const figure = sprite('neighbors/' + id, 4, 128);
  const character = defineCharacter(id, {
    figure,
    work: figure,
    portrait: sprite('neighbors/' + id + '-portrait', 1, 100),
  });
  return { definition: character, name, trade, point };
}

// Each placement belongs to one settlement. Later districts use their chapter cast.
export const households = [
  household('Etta', 'Basket maker', [36.94, 63.85]),
  household('Cora', 'Shepherd', [49.34, 40.28]),
  household('Davy', 'Crab fisher', [53.8, 58.3]),
  household('Pip', 'Railway porter', [50.14, 56.05]),
  household('Fenn', 'Lock keeper', [34.93, 51.88]),
  household('Mabel', 'Orchard grafter', [48.62, 66.21]),
  household('Saffron', 'Sail stitcher', [53.8, 58.3]),
  household('Hal', 'Lamp tender', [53.13, 53.46]),
] as const;

export function districtNeighbor(id: number) {
  const home = households[id];
  if (!home) return;
  const { definition, ...placement } = home;
  return spawnCharacter(definition, 'home:' + id, placement);
}

export type DistrictNeighbor = NonNullable<ReturnType<typeof districtNeighbor>>;
