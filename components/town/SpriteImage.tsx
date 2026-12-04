import Image from 'next/image';
import type { ComponentProps } from 'react';
import type { Sprite } from '@/lib/town/sprites';

type Props = Omit<ComponentProps<typeof Image>, 'src' | 'alt'> & {
  sprite: Sprite;
  alt?: string;
};

export function SpriteImage({ sprite, ...props }: Props) {
  return (
    <Image
      unoptimized
      src={sprite.src}
      width={sprite.frames * sprite.frameWidth}
      height={sprite.frameHeight}
      alt=""
      draggable={false}
      {...props}
    />
  );
}

// Authored four-cel gestures hold their extremes. Other sheets show each cel in turn.
export function SpriteStrip({
  sprite,
  working = true,
  className = '',
  alt = '',
}: {
  sprite: Sprite;
  working?: boolean;
  className?: string;
  alt?: string;
}) {
  return (
    <span
      className={'resident-strip ' + className}
      data-working={(working && sprite.frames > 1) || undefined}
      data-uniform={sprite.frames !== 4 || undefined}
      aria-hidden={alt ? undefined : true}
      style={{ aspectRatio: sprite.frameWidth / sprite.frameHeight }}
    >
      <SpriteImage
        sprite={sprite}
        alt={alt}
        style={{
          width: sprite.frames * 100 + '%',
          animationTimingFunction:
            sprite.frames === 4 ? undefined : `steps(${sprite.frames}, end)`,
        }}
      />
    </span>
  );
}
