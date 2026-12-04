import { mayaAndMochi } from './hero-character.ts';
import { households } from './district-neighbors.ts';
import {
  defineCharacter,
  spawnCharacter,
  sprite,
  type CharacterDefinition,
  type Sprite,
} from './sprites.ts';

type ResidentPoses = {
  portrait?: Sprite;
  figure?: Sprite;
  work?: Sprite;
  walk?: Sprite;
};
export type ResidentDefinition = CharacterDefinition<ResidentPoses>;

const portrait = (id: string) => sprite('ui/' + id, 1, 96);

function crewMember(id: string) {
  const walk = sprite('life/crew-' + id, 4);
  return defineCharacter(id, {
    portrait: portrait(id),
    figure: walk,
    walk,
    work: sprite('life/crew-' + id + '-work', 4),
  });
}
export const crewCharacters = {
  bea: crewMember('bea'),
  june: crewMember('june'),
  theo: crewMember('theo'),
};

const residents = new Map<string, ResidentDefinition>();
function register(definition: ResidentDefinition) {
  residents.set(definition.id, definition);
}
register(mayaAndMochi);
for (const person of Object.values(crewCharacters)) register(person);
for (const { definition } of households) register(definition);
for (const id of ['alma', 'otis', 'hazel']) {
  const work = sprite('life/resident-' + id, 4);
  register(defineCharacter(id, { portrait: portrait(id), figure: work, work }));
}
for (const id of [
  'iona',
  'ravi',
  'nell',
  'kit',
  'marisol',
  'bram',
  'zuri',
  'finn',
]) {
  register(
    defineCharacter(id, {
      portrait: portrait(id),
      figure: sprite('life/resident-' + id),
    }),
  );
}

export function residentCharacter(
  name: string,
): ResidentDefinition | undefined {
  return residents.get(name.toLowerCase());
}

export function spawnResident<Placement extends object>(
  name: string,
  key: string,
  placement: Placement,
) {
  // Some imported towns carry names without authored artwork. They retain their monogram.
  const definition: ResidentDefinition =
    residentCharacter(name) ?? defineCharacter(name.toLowerCase(), {});
  return spawnCharacter(definition, key, placement);
}
