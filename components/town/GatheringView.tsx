import Image from 'next/image';
import { ArrowRight, CalendarHeart, Check, Sprout } from 'lucide-react';
import {
  BUILDINGS,
  GATHERINGS,
  GOODS,
  type Good,
  getGathering,
  productionInputs,
  type District,
  type GatheringKind,
  type Plot,
} from '@/lib/town/simulation';

const art: Record<GatheringKind, string> = {
  growers: 'growers-picnic',
  makers: 'makers-fair',
  lanterns: 'lantern-supper',
};

export function GatheringArt({
  kind = 'growers',
  className = '',
}: {
  kind?: GatheringKind;
  className?: string;
}) {
  return (
    <Image
      unoptimized
      src={`/town/life/${art[kind]}.webp`}
      width={180}
      height={140}
      className={className}
      alt=""
      draggable={false}
    />
  );
}

type Gathering = ReturnType<typeof getGathering>;

// A fair rewards finished goods, so guide the player to a workshop. Prefer
// a ready batch, then an idle workshop, then the earliest growing batch.
function suggestedPlot(district: District, active: GatheringKind | null) {
  const candidates = district.plots.flatMap((plot, index) => {
    if (!plot) return [];
    const crafted = Object.keys(BUILDINGS[plot.kind].inputs).length > 0;
    if ((active === 'growers' && crafted) || (active === 'makers' && !crafted))
      return [];
    return [{ plot, index }];
  });
  return candidates.sort(
    (a, b) =>
      (a.plot.readyAt ?? Number.MAX_SAFE_INTEGER) -
      (b.plot.readyAt ?? Number.MAX_SAFE_INTEGER),
  );
}

function nextAction(
  plot: Plot,
  district: District,
  now: number,
  inventory: Record<Good, number>,
): { label: string; detail: string; ingredient?: Good } {
  const name = BUILDINGS[plot.kind].name;
  if (plot.readyAt === null) {
    const inputs = productionInputs(plot, district);
    const ingredient = (Object.keys(inputs) as Good[]).find(
      (good) => inventory[good] < (inputs[good] ?? 0),
    );
    if (ingredient) {
      const amount = (inputs[ingredient] ?? 0) - inventory[ingredient];
      return {
        label: `Find ${GOODS[ingredient].toLowerCase()}`,
        detail: `${name} needs ${amount} more ${GOODS[ingredient].toLowerCase()}.`,
        ingredient,
      };
    }
    return {
      label: `Visit ${name.toLowerCase()}`,
      detail: 'Ready to start production',
    };
  }
  const seconds = Math.ceil((plot.readyAt - now) / 1000);
  if (seconds > 0)
    return {
      label: `Visit ${name.toLowerCase()}`,
      detail: `Next batch ready in ${seconds}s`,
    };
  return {
    label: `Collect from ${name.toLowerCase()}`,
    detail: 'A batch is ready',
  };
}

export function GatheringView({
  gathering,
  district,
  now,
  busy,
  onHost,
  onPlot,
  onIngredient,
  inventory,
}: {
  gathering: Gathering;
  district: District;
  now: number;
  busy: boolean;
  onHost: (kind: GatheringKind) => void;
  onPlot: (index: number) => void;
  inventory: Record<Good, number>;
  onIngredient: (good: Good) => void;
}) {
  const { active, remaining, progress, required, ready, choices } = gathering;
  const sites = suggestedPlot(district, active);
  const target =
    sites.find(({ plot }) => plot.readyAt !== null && plot.readyAt <= now) ??
    sites.find(({ plot }) => plot.readyAt === null) ??
    sites[0];
  const suggested = target
    ? nextAction(target.plot, district, now, inventory)
    : null;
  return (
    <div className="wb-gathering">
      {active ? (
        <article className="wb-event-active">
          <GatheringArt kind={active} />
          <div>
            <span className="wb-tag">
              <CalendarHeart size={13} />
              In full swing
            </span>
            <h3>{GATHERINGS[active].name}</h3>
            <p>{GATHERINGS[active].benefit}</p>
            <strong>
              {remaining} local {remaining === 1 ? 'collection' : 'collections'}{' '}
              left
            </strong>
          </div>
        </article>
      ) : (
        <>
          <div className="wb-event-progress">
            <div>
              <b>
                {ready
                  ? 'The village green is ready'
                  : 'Prepare the village green'}
              </b>
              <strong>
                {progress} / {required}
              </strong>
            </div>
            <progress
              aria-label="Gathering preparation"
              value={progress}
              max={required}
            />
            <p>
              {ready
                ? 'Choose which gathering to host for the next four local collections.'
                : 'Collect goods or start a workshop for 1 point. Build, upgrade or fund town works for 2.'}
            </p>
          </div>
          <div className="wb-event-choices">
            {choices.map((kind) => (
              <div className="wb-event-choice" key={kind}>
                <GatheringArt kind={kind} />
                <h3>{GATHERINGS[kind].name}</h3>
                <p>{GATHERINGS[kind].benefit}</p>
                {ready && (
                  <button
                    className="wb-primary"
                    disabled={busy}
                    aria-label={`Host gathering · ${GATHERINGS[kind].name}`}
                    onClick={() => onHost(kind)}
                  >
                    Host gathering
                    <Check size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {target && suggested && (!ready || active) && (
        <div className="wb-event-next">
          <div>
            <Sprout size={17} />
            <span>{suggested.detail}</span>
          </div>
          <button
            className="wb-primary"
            disabled={busy}
            onClick={() =>
              suggested.ingredient
                ? onIngredient(suggested.ingredient)
                : onPlot(target.index)
            }
          >
            {suggested.label}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
