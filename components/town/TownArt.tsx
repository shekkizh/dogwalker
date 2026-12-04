import {
  residentCharacter,
  spawnResident,
  type ResidentDefinition,
} from '@/lib/town/characters';
import { defineCharacter, spawnCharacter, sprite } from '@/lib/town/sprites';
import { uiSprite, type TownIcon } from '@/lib/town/town-art-assets';
import { gatheringSprites } from '@/lib/town/scenery';
import { SpriteImage, SpriteStrip } from './SpriteImage';
import type { GatheringKind } from '@/lib/town/simulation';

export function TownArt({
  name,
  className = '',
}: {
  name: TownIcon;
  className?: string;
}) {
  return (
    <SpriteImage
      sprite={uiSprite(name)}
      width={80}
      height={80}
      aria-hidden="true"
      className={`wb-art ${className}`}
    />
  );
}

const residentRoutines = {
  Hazel: { activity: 'checking her bread basket', point: [61.1, 51.5] },
  Otis: { activity: 'scooping flour by the field', point: [46.6, 56.5] },
  Alma: {
    activity: 'serving tea to a neighbor by the green',
    point: [45.5, 80],
  },
} as const;
type ResidentArtProps = { resident: string; definition?: ResidentDefinition };

export function ResidentPortrait({
  resident,
  definition = residentCharacter(resident),
}: ResidentArtProps) {
  return definition?.poses.portrait ? (
    <SpriteImage
      sprite={definition.poses.portrait}
      className="wb-art wb-portrait"
      aria-hidden="true"
    />
  ) : (
    <span className="wb-monogram">{resident[0]}</span>
  );
}

export function ResidentFigure({
  resident,
  definition = residentCharacter(resident),
}: ResidentArtProps) {
  const figure = definition?.poses.figure;
  if (!figure)
    return <ResidentPortrait resident={resident} definition={definition} />;
  if (figure.frames === 1)
    return <SpriteImage sprite={figure} className="resident-figure" />;
  return (
    <SpriteStrip
      sprite={figure}
      className="resident-figure"
      working={figure === definition?.poses.work}
    />
  );
}

const teaGuest = spawnCharacter(
  defineCharacter('tea-guest', { sit: sprite('life/tea-guest') }),
  'riverbend:tea-guest',
  {},
);

export function RiverbendRoutine({
  now,
  busy,
}: {
  now: number;
  busy: (string | undefined)[];
}) {
  const hour = new Date(now).getHours();
  const name = hour < 5 || hour >= 17 ? 'Alma' : hour < 12 ? 'Hazel' : 'Otis';
  if (busy.some((resident) => resident?.toLowerCase() === name.toLowerCase()))
    return null;
  const person = spawnResident(
    name,
    'riverbend:routine:' + name,
    residentRoutines[name],
  );
  const {
    activity,
    point: [x, y],
  } = person;
  return (
    <figure
      className="resident-at-work"
      aria-label={`${name} ${activity}`}
      data-spawn={person.key}
      style={{ left: x + '%', top: y + '%', zIndex: Math.round(y) }}
    >
      <ResidentFigure resident={name} definition={person.definition} />
      {name === 'Alma' && (
        <SpriteImage
          className="resident-tea-guest"
          data-spawn={teaGuest.key}
          sprite={teaGuest.definition.poses.sit}
        />
      )}
    </figure>
  );
}

export function GatheringArt({
  kind = 'growers',
  className = '',
}: {
  kind?: GatheringKind;
  className?: string;
}) {
  return (
    <SpriteImage
      sprite={gatheringSprites[kind]}
      width={180}
      height={140}
      className={className}
    />
  );
}
