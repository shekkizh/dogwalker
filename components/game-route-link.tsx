import type { ComponentPropsWithoutRef } from 'react';

type Props = Omit<ComponentPropsWithoutRef<'a'>, 'href'> & {
  href: '/' | '/walk';
};

// Each route owns its renderer and audio context. A document navigation releases
// the entire outgoing game and loads only the incoming game's browser bundle.
export function GameRouteLink({ href, children, ...props }: Props) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
