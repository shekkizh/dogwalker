import Image from 'next/image';
import type { GatheringKind } from '@/lib/town/simulation';

export function TownArt({
  name,
  className = '',
}: {
  name: string;
  className?: string;
}) {
  return (
    <Image
      unoptimized
      width={80}
      height={80}
      aria-hidden="true"
      alt=""
      draggable={false}
      className={`wb-art ${className}`}
      src={`/town/ui/${name}.webp`}
    />
  );
}

const portraits = new Set([
  'maya',
  'otis',
  'alma',
  'june',
  'hazel',
  'theo',
  'bea',
]);

const residentFigures = new Set([
  'iona',
  'ravi',
  'nell',
  'kit',
  'marisol',
  'bram',
  'zuri',
  'finn',
]);

function hasResidentFigure(resident: string) {
  return residentFigures.has(resident.toLowerCase());
}

export function ResidentPortrait({ resident }: { resident: string }) {
  const name = resident.toLowerCase();
  if (portraits.has(name) || hasResidentFigure(resident))
    return <TownArt name={name} className="wb-portrait" />;
  return <span className="wb-monogram">{resident[0]}</span>;
}

export function ResidentFigure({ resident }: { resident: string }) {
  const name = resident.toLowerCase();
  if (hasResidentFigure(resident))
    return (
      <Image
        unoptimized
        width={100}
        height={100}
        className="resident-figure"
        src={`/town/life/resident-${name}.webp`}
        alt=""
        draggable={false}
      />
    );
  if (name === 'bea' || name === 'theo' || name === 'june')
    return (
      <span className="resident-figure resident-strip" aria-hidden="true">
        <Image
          unoptimized
          width={400}
          height={100}
          src={`/town/life/crew-${name}.webp`}
          alt=""
          draggable={false}
        />
      </span>
    );
  return <ResidentPortrait resident={resident} />;
}

const gatheringArt: Record<GatheringKind, string> = {
  growers: 'growers-picnic',
  makers: 'makers-fair',
  lanterns: 'lantern-supper',
};

export function GatheringArt({
  kind = 'growers',
  className = '',
}: {
  kind?: GatheringKind;
  className?: string;
}) {
  return (
    <Image
      unoptimized
      src={`/town/life/${gatheringArt[kind]}.webp`}
      width={180}
      height={140}
      className={className}
      alt=""
      draggable={false}
    />
  );
}

export const civicArt = ['market', 'pavilion', 'conservatory'];
