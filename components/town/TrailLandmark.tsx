import { lazy, Suspense } from 'react';
import { PawPrint } from 'lucide-react';
import type { TrailSpot } from '@/lib/town/mochi-trail';

const TrailIcon = lazy(() => import('./TrailIcons'));

export function TrailLandmark({ kind }: { kind: TrailSpot['kind'] }) {
  return (
    <Suspense fallback={<PawPrint size={17} aria-hidden="true" />}>
      <TrailIcon kind={kind} />
    </Suspense>
  );
}
