import Image from 'next/image';
import { useId, type ButtonHTMLAttributes } from 'react';
import type { getCommons } from '@/lib/town/commons';
import { ResidentPortrait } from './TownArt';
import './commons-map.css';

type SiteProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  location: string;
  commons: ReturnType<typeof getCommons>;
  waypoint?: { label: string; marker: string };
};

export function CommonsSite({
  location,
  commons,
  waypoint,
  ...button
}: SiteProps) {
  const caption = useId();
  const { chapter, stage, place } = commons;
  const venue = place && chapter.venues[place.kind];
  const supper = stage === 'invited' || stage === 'choose';
  const name =
    venue?.name ?? (stage === 'supper' ? 'Village green' : chapter.occasion);
  const guests = venue?.choices.filter((_, i) => place?.memories[i]) ?? [];
  const host = !place || !guests.length ? (venue?.host ?? chapter.host) : null;
  const residents = guests.map((guest) => guest.resident).join(' and ');

  return (
    <button
      {...button}
      type="button"
      className="wb-commons-site"
      data-place={place?.kind ?? stage}
      aria-label={name + ' in ' + location}
      aria-describedby={residents || waypoint ? caption : undefined}
    >
      <Image
        unoptimized
        className="wb-commons-landmark"
        src={venue?.art ?? (supper ? chapter.art : '/town/clearing.webp')}
        width={330}
        height={296}
        alt=""
        draggable={false}
      />
      {place?.kind === 'kitchen' && !place.local && (
        <>
          {place.memories[0] && (
            <Image
              unoptimized
              className="wb-commons-loaf"
              src="/town/ui/bread.webp"
              width={28}
              height={28}
              alt=""
            />
          )}
          {place.memories[1] && (
            <span className="wb-commons-seat" aria-hidden="true" />
          )}
        </>
      )}
      {(host || guests.length > 0) && (
        <span className="wb-commons-neighbors" aria-hidden="true">
          {host && <ResidentPortrait resident={host} />}
          {guests.map((guest) => (
            <ResidentPortrait key={guest.resident} resident={guest.resident} />
          ))}
        </span>
      )}
      <span id={caption} className="wb-site-caption">
        {waypoint?.label ?? (residents ? 'Welcomes ' + residents : name)}
      </span>
      {waypoint && (
        <b className="wb-green-marker" aria-hidden="true">
          {waypoint.marker}
        </b>
      )}
    </button>
  );
}

export function PathLantern({
  name,
  x,
  y,
}: {
  name: string;
  x: number;
  y: number;
}) {
  return (
    <Image
      unoptimized
      src="/town/life/commons-details.webp"
      width={75}
      height={90}
      alt={name}
      draggable={false}
      className="wb-commons-path-light"
      style={{ left: x + '%', top: y + '%', zIndex: Math.round(y) }}
    />
  );
}
