import { Bell, Compass, Flower2, Lamp, Leaf, Wheat } from 'lucide-react';
import type { KeepsakeId } from '@/lib/town/maya-journal';

const icons = {
  wheat: Wheat,
  leaf: Leaf,
  bell: Bell,
  wheel: Flower2,
  lantern: Lamp,
  compass: Compass,
} satisfies Record<KeepsakeId, typeof Wheat>;

export default function KeepsakeEmblem({
  kind,
  size,
}: {
  kind: KeepsakeId;
  size: number;
}) {
  const Icon = icons[kind];
  return <Icon size={size} aria-hidden="true" />;
}
