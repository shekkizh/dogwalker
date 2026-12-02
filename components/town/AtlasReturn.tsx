import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import {
  BUILDINGS,
  districtName,
  irrigationBonus,
  type Town,
} from '@/lib/town/town-state';

const visitKey = 'willowbrook-last-visit';
const hour = 60 * 60 * 1000;

interface Visit {
  generation: number;
  at: number;
}

export function useReturnVisit(ready: boolean, generation: number) {
  const [arrival, setArrival] = useState<{
    generation: number;
    away: number;
  } | null>(null);

  useEffect(() => {
    if (!ready) return;
    function remember() {
      try {
        const visit: Visit = { generation, at: Date.now() };
        localStorage.setItem(visitKey, JSON.stringify(visit));
      } catch {
        // The atlas still shows current harvests when storage is unavailable.
      }
    }
    function arrive() {
      if (document.hidden) return;
      try {
        const previous: Visit | null = JSON.parse(
          localStorage.getItem(visitKey) ?? 'null',
        );
        if (
          previous?.generation === generation &&
          Number.isFinite(previous.at)
        ) {
          const away = Date.now() - previous.at;
          if (away >= 4 * hour) setArrival({ generation, away });
        }
      } catch {
        // A missing visit marker is a first visit.
      }
      remember();
    }
    function visibility() {
      if (document.hidden) remember();
      else arrive();
    }
    arrive();
    const timer = window.setInterval(
      () => {
        if (!document.hidden) remember();
      },
      3 * 60 * 1000,
    );
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', remember);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', remember);
    };
  }, [generation, ready]);

  return arrival?.generation === generation ? arrival.away : 0;
}

export function AtlasReturn({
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
  const hours = Math.floor(away / hour);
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
