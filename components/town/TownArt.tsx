import Image from 'next/image';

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

export function ResidentPortrait({ resident }: { resident: string }) {
  const name = resident.toLowerCase();
  if (portraits.has(name))
    return <TownArt name={name} className="wb-portrait" />;
  return <span className="wb-monogram">{resident[0]}</span>;
}
