import Image from 'next/image';
import { useId, type ButtonHTMLAttributes } from 'react';
import {
  COMMONS,
  type CommonsPlace,
  type CommonsStage,
} from '@/lib/town/commons';
import { ResidentPortrait } from './TownArt';
import './commons-map.css';

type SiteProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  location: string;
  home: boolean;
  stage: CommonsStage;
  place: CommonsPlace | null;
};

export function CommonsSite({
  location,
  home,
  stage,
  place,
  ...button
}: SiteProps) {
  const caption = useId();
  const venue = place && COMMONS[place.kind];
  const supper = stage === 'invited' || stage === 'choose';
  const meal = home ? 'Bea’s supper' : 'Apple picnic';
  const name = venue?.name ?? (supper ? meal : 'Village green');
  const guests = venue?.choices.filter((_, i) => place?.memories[i]) ?? [];
  const residents = guests.map((guest) => guest.resident).join(' and ');

  return (
    <button
      {...button}
      type="button"
      className="wb-commons-site"
      data-place={place?.kind ?? stage}
      aria-label={name + ' in ' + location}
      aria-describedby={residents ? caption : undefined}
    >
      <Image
        unoptimized
        className="wb-commons-landmark"
        src={
          venue?.art ??
          (supper ? '/town/life/commons-supper.webp' : '/town/clearing.webp')
        }
        width={330}
        height={296}
        alt=""
        draggable={false}
      />
      {place?.kind === 'kitchen' && (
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
      {(supper || guests.length > 0) && (
        <span className="wb-commons-neighbors" aria-hidden="true">
          {supper && <ResidentPortrait resident="Bea" />}
          {guests.map((guest) => (
            <ResidentPortrait key={guest.resident} resident={guest.resident} />
          ))}
        </span>
      )}
      <span id={caption} className="wb-site-caption">
        {residents ? 'Welcomes ' + residents : name}
      </span>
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
