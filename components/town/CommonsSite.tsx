import { useId, type ButtonHTMLAttributes } from 'react';
import type { getCommons } from '@/lib/town/commons';
import { spawnAsset, sprite, type Sprite } from '@/lib/town/sprites';
import { uiSprite } from '@/lib/town/town-art-assets';
import { SpriteImage } from './SpriteImage';
import { ResidentPortrait } from './TownArt';
import './commons-map.css';

type SiteProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  sprite: Sprite;
  location: string;
  commons: ReturnType<typeof getCommons>;
  waypoint?: { label: string; marker: string };
};

export function CommonsSite({
  location,
  sprite,
  commons,
  waypoint,
  ...button
}: SiteProps) {
  const caption = useId();
  const { chapter, stage, place } = commons;
  const venue = place && chapter.venues[place.kind];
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
      <SpriteImage
        unoptimized
        className="wb-commons-landmark"
        sprite={sprite}
        width={330}
        height={296}
        alt=""
        draggable={false}
      />
      {place?.kind === 'kitchen' && !place.local && (
        <>
          {place.memories[0] && (
            <SpriteImage
              className="wb-commons-loaf"
              sprite={uiSprite('bread')}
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

const lantern = sprite('life/commons-details', 2, 75, 90);
export function PathLantern({
  name,
  x,
  y,
}: {
  name: string;
  x: number;
  y: number;
}) {
  const light = spawnAsset(lantern, name, { x, y });
  return (
    <SpriteImage
      sprite={light.definition}
      width={75}
      height={90}
      data-spawn={light.key}
      alt={name}
      className="wb-commons-path-light"
      style={{
        left: light.x + '%',
        top: light.y + '%',
        zIndex: Math.round(light.y),
      }}
    />
  );
}
