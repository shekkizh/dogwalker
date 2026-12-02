import Image from 'next/image';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Droplets,
  Map,
  Hammer,
  Ship,
} from 'lucide-react';
import {
  canUseRegionalWork,
  districtName,
  getRegion,
  networkCapacity,
  networkDelivery,
  REGIONAL_WORKS,
  type Town,
} from '@/lib/town/town-state';

type Region = NonNullable<ReturnType<typeof getRegion>>;
export type RegionalGoal = Region['goals'][number];
type Work = Region['choices'][number]['kind'];

const artwork = {
  canal: 'irrigation-canal',
  guild: 'makers-guild',
  ferry: 'market-ferry',
};
const serviceCargo = {
  canal: 'water',
  guild: 'workshop supplies',
  ferry: 'market parcels',
};
const unitName = { canal: 'water', guild: 'supply', ferry: 'parcel' };
const goalAction = {
  harvest: 'Visit a producer',
  craft: 'Visit a workshop',
  gather: 'Visit village green',
  deliver: 'Open local orders',
};

export function RegionalEntry({
  region,
  onOpen,
}: {
  region: Region;
  onOpen: () => void;
}) {
  const done = region.goals.filter(
    (goal) => goal.progress >= goal.required,
  ).length;
  return (
    <button className="wb-charter-summary wb-region-entry" onClick={onOpen}>
      <Map size={21} />
      <span>
        <b>Regional atlas</b>
        <small>
          Chapter {region.chapter} ·{' '}
          {region.ready
            ? 'Choose a public work'
            : `${done} of ${region.goals.length} goals complete`}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

export function RegionalAtlas({
  region,
  town,
  busy,
  onGoal,
  onCommission,
  onViewWork,
}: {
  region: Region;
  town: Town;
  busy: boolean;
  onGoal: (goal: RegionalGoal) => void;
  onCommission: (kind: Work) => void;
  onViewWork: (district: number) => void;
}) {
  const workDistrict = region.lastWork?.districts.includes(town.activeDistrict)
    ? town.activeDistrict
    : region.lastWork?.districts[0];
  const districts = region.goals.map((goal) => districtName(goal.district));
  return (
    <div className="wb-region">
      <div className="wb-region-intro">
        <span className="wb-small-label">
          <Map size={13} /> Chapter {region.chapter}
        </span>
        <h3>{region.title}</h3>
        <p>
          {districts.join(' and ')} can share a public work. Complete both local
          goals, then choose what their gatherings send to each other.
        </p>
      </div>
      <div className="wb-region-goals">
        {region.goals.map((goal) => {
          const done = goal.progress >= goal.required;
          return (
            <div key={goal.district} className="wb-region-goal">
              <span className="wb-region-count">
                {done ? (
                  <Check size={17} aria-label="Complete" />
                ) : (
                  `${goal.progress}/${goal.required}`
                )}
              </span>
              <div>
                <h4>{districtName(goal.district)}</h4>
                <p>{goal.label}</p>
                {!done && (
                  <button
                    className="wb-atlas-action"
                    disabled={busy}
                    onClick={() => onGoal(goal)}
                  >
                    {goalAction[goal.kind]}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <h4 className="wb-region-subheading">
        {region.ready ? 'Choose your public work' : 'Plan your public work'}
      </h4>
      <div className="wb-work-choices">
        {region.choices.map((choice) => {
          const reroutes = region.goals.flatMap((goal, index) => {
            const current = town.districts[goal.district].network;
            const peer = region.goals[1 - index].district;
            if (
              !current.active ||
              current.partner == null ||
              (current.active === choice.kind && current.partner === peer)
            )
              return [];
            const cargo = serviceCargo[current.active];
            return [
              `Replaces ${districtName(goal.district)}’s outgoing ${cargo} route to ${districtName(current.partner)}.`,
            ];
          });
          const capacity = region.goals.map((goal) =>
            networkCapacity(
              town.districts[goal.district].network[choice.kind] + 1,
            ),
          );
          const limitations =
            choice.kind === 'ferry'
              ? []
              : region.goals.flatMap((goal) => {
                  const plots = town.districts[goal.district].plots;
                  const needsWorkshop = choice.kind === 'guild';
                  if (canUseRegionalWork(town, goal.district, choice.kind))
                    return [];
                  const name = districtName(goal.district);
                  if (
                    needsWorkshop &&
                    plots.some(
                      (p) => p?.kind === 'bakery' || p?.kind === 'creamery',
                    )
                  ) {
                    const inputs = [
                      ...(plots.some((p) => p?.kind === 'bakery')
                        ? ['wheat for its bakery']
                        : []),
                      ...(plots.some((p) => p?.kind === 'creamery')
                        ? ['milk for its creamery']
                        : []),
                    ];
                    return [
                      `${name} needs ${inputs.join(' or ')} before it can spend guild supplies.`,
                    ];
                  }
                  const service = needsWorkshop ? 'supplies' : 'water';
                  const buildings = needsWorkshop
                    ? 'a bakery or creamery'
                    : 'a field, orchard or dairy';
                  return [
                    plots.some((plot) => plot === null)
                      ? `${name} can store ${service} until you build ${buildings} there.`
                      : `${name} has six occupied plots and no ${needsWorkshop ? 'workshop' : 'raw producer'} to use ${service}.`,
                  ];
                });
          const same = capacity[0] === capacity[1];
          const unit = unitName[choice.kind];
          return (
            <article className="wb-work-card" key={choice.kind}>
              <Image
                width={112}
                height={88}
                unoptimized
                alt=""
                src={`/town/life/${artwork[choice.kind]}.webp`}
              />
              <div>
                <h4>{choice.name}</h4>
                <p>{choice.description}</p>
                <small>
                  {same
                    ? `Permanent ${unit} storage grows from ${capacity[0] - 1} to ${capacity[0]} in both districts.`
                    : `Permanent ${unit} storage grows from ${capacity[0] - 1} to ${capacity[0]} in ${districts[0]} and from ${capacity[1] - 1} to ${capacity[1]} in ${districts[1]}.`}
                </small>
                {limitations.map((note) => (
                  <small key={note}>{note}</small>
                ))}
                {reroutes.length > 0 && <small>{reroutes.join(' ')}</small>}
                {region.ready && (
                  <button
                    className="wb-primary"
                    disabled={busy}
                    onClick={() => onCommission(choice.kind)}
                  >
                    Commission {choice.name.toLowerCase()}
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {region.lastWork && (
        <div className="wb-last-work">
          <Check size={15} />
          <span>
            Chapter {region.lastWork.chapter} commissioned{' '}
            {REGIONAL_WORKS[region.lastWork.kind].name.toLowerCase()} in{' '}
            {region.lastWork.districts.map(districtName).join(' and ')}.
            {workDistrict != null && (
              <button
                className="wb-atlas-action"
                disabled={busy}
                onClick={() => onViewWork(workDistrict)}
              >
                View public work in {districtName(workDistrict)}
                <ArrowRight size={14} />
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

export function RegionalNetwork({ town }: { town: Town }) {
  const district = town.districts[town.activeDistrict];
  const { active, partner, water, supplies, parcels, canal, guild, ferry } =
    district.network;
  if (!active || partner == null) return null;
  const peer = town.districts[partner].network;
  const slot = { canal: 'water', guild: 'supplies', ferry: 'parcels' } as const;
  const cargo = Math.min(
    networkDelivery(district.network[active]),
    networkCapacity(peer[active]) - peer[slot[active]],
  );
  return (
    <div className="wb-network">
      {active === 'canal' ? (
        <Droplets size={18} />
      ) : active === 'guild' ? (
        <Hammer size={18} />
      ) : (
        <Ship size={18} />
      )}
      <div>
        <strong>
          {REGIONAL_WORKS[active].name} · {districtName(district.id)}
        </strong>
        <p>
          {cargo > 0
            ? `Hosting a gathering now sends ${cargo} ${unitName[active]} ${cargo === 1 ? 'charge' : 'charges'} to ${districtName(partner)}.`
            : `${districtName(partner)}’s ${serviceCargo[active]} storage is full. Its next use makes room for a gathering shipment.`}
        </p>
        <small>
          Water {water}/{networkCapacity(canal)} · Workshop supplies {supplies}/
          {networkCapacity(guild)}
          {ferry > 0 && (
            <>
              {' '}
              · Market parcels {parcels}/{networkCapacity(ferry)}
            </>
          )}
        </small>
      </div>
    </div>
  );
}
