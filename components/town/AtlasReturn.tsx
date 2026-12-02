import { ArrowRight, BookOpen } from 'lucide-react';
import {
  BUILDINGS,
  districtName,
  irrigationBonus,
  type Town,
} from '@/lib/town/town-state';

export default function AtlasReturn({
  town,
  now,
  away,
  onVisit,
}: {
  town: Town;
  now: number;
  away: number;
  onVisit: (district: number, plot: number) => void;
}) {
  if (!away) return null;
  const hours = Math.floor(away / (60 * 60 * 1000));
  const days = Math.floor(hours / 24);
  const duration = days
    ? `${days} ${days === 1 ? 'day' : 'days'}`
    : `${hours} hours`;
  const districts = [
    town.districts[town.activeDistrict],
    ...town.districts.filter((item) => item.id !== town.activeDistrict),
  ];
  const ripe = districts.flatMap((district) =>
    district.plots.flatMap((plot, index) =>
      plot?.readyAt != null && plot.readyAt <= now
        ? [{ district, plot, index }]
        : [],
    ),
  );
  const watered = ripe.filter((site) => irrigationBonus(site.plot, now));
  const first = watered[0] ?? ripe[0];
  const stops = new Set(ripe.map((site) => site.district.id)).size;
  return (
    <section className="wb-atlas-return" aria-labelledby="wb-return-title">
      <BookOpen size={19} aria-hidden="true" />
      <div>
        <h3 id="wb-return-title">Back after {duration}</h3>
        <p>
          {first
            ? `${ripe.length} ${ripe.length === 1 ? 'batch is' : 'batches are'} ready across ${stops} ${stops === 1 ? 'district' : 'districts'}.`
            : 'Your producers are between harvests.'}
        </p>
        {watered.length > 0 && (
          <p>
            {watered.length === 1
              ? 'One irrigated batch holds an extra good.'
              : `${watered.length} irrigated batches each hold an extra good.`}
          </p>
        )}
        {first && (
          <button
            className="wb-atlas-action"
            onClick={() => onVisit(first.district.id, first.index)}
          >
            Visit the {BUILDINGS[first.plot.kind].name.toLowerCase()} in{' '}
            {districtName(first.district.id)}
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </section>
  );
}
