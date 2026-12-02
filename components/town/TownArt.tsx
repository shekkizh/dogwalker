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

const residentRoutines = {
  Hazel: { activity: 'checking her bread basket', point: [61.1, 51.5] },
  Otis: { activity: 'scooping flour by the field', point: [46.6, 56.5] },
  Alma: {
    activity: 'serving tea to a neighbor by the green',
    point: [45.5, 80],
  },
} as const;
const workingFigures = new Set(
  Object.keys(residentRoutines).map((name) => name.toLowerCase()),
);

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
  const working = workingFigures.has(name);
  if (working || name === 'bea' || name === 'theo' || name === 'june')
    return (
      <span
        className="resident-figure resident-strip"
        data-working={working || undefined}
        aria-hidden="true"
      >
        <Image
          unoptimized
          width={400}
          height={100}
          src={`/town/life/${working ? 'resident' : 'crew'}-${name}.webp`}
          alt=""
          draggable={false}
        />
      </span>
    );
  return <ResidentPortrait resident={resident} />;
}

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
  const {
    activity,
    point: [x, y],
  } = residentRoutines[name];
  return (
    <figure
      className="resident-at-work"
      aria-label={`${name} ${activity}`}
      style={{ left: x + '%', top: y + '%', zIndex: Math.round(y) }}
    >
      <ResidentFigure resident={name} />
      {name === 'Alma' && (
        <Image
          className="resident-tea-guest"
          unoptimized
          src="/town/life/tea-guest.webp"
          width={100}
          height={100}
          alt=""
          draggable={false}
        />
      )}
    </figure>
  );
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
