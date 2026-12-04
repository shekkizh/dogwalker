import {
  Apple,
  Armchair,
  Flower2,
  Footprints,
  Sprout,
  Store,
  TrainFront,
  Trees,
  Waves,
} from 'lucide-react';
import type { TrailSpot } from '@/lib/town/mochi-trail';

const icons = {
  bench: Armchair,
  garden: Flower2,
  orchard: Apple,
  market: Store,
  green: Sprout,
  bridge: Footprints,
  shore: Waves,
  station: TrainFront,
  birches: Trees,
};

export default function TrailIcon({ kind }: { kind: TrailSpot['kind'] }) {
  const Icon = icons[kind];
  return <Icon size={17} aria-hidden="true" />;
}
