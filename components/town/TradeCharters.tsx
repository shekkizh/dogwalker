import Image from 'next/image';
import { ArrowRight, Check, ChevronRight, Flag, Route } from 'lucide-react';
import {
  GOODS,
  BUILDINGS,
  productionAmount,
  cargoForHarvest,
  platformInvestments,
  type PlatformMode,
  charterReady,
  districtName,
  type Town,
  type TradeBoard,
  type TradeOffer,
  type TradeStop,
} from '@/lib/town/town-state';
import { terrainArt } from '@/lib/town/landscape';

function trainingEffect(town: Town, offer: TradeOffer) {
  const destination = offer.stops[1];
  const district = town.districts[destination.district];
  const good = GOODS[destination.good].toLowerCase();
  if (
    district.trainedGood === destination.good &&
    district.trainingRank === offer.trainingRank
  ) {
    return `Retain +${offer.trainingRank} ${good} per batch. The payout includes a repeat-client premium.`;
  }
  const resulting = `Training in ${districtName(district.id)} adds ${offer.trainingRank} to each batch of ${good}.`;
  if (district.trainedGood && district.trainedGood !== destination.good) {
    return `${resulting} This replaces its +${district.trainingRank} ${GOODS[district.trainedGood].toLowerCase()} training.`;
  }
  return resulting;
}

function Payout({ offer }: { offer: TradeOffer }) {
  return (
    <span className="wb-trade-payout">
      <span>
        <Image
          unoptimized
          src="/town/ui/coin.webp"
          width={16}
          height={16}
          alt=""
        />
        {offer.coins} coins
      </span>
      <span>
        <Image
          unoptimized
          src="/town/ui/star.webp"
          width={16}
          height={16}
          alt=""
        />
        {offer.xp} XP
      </span>
    </span>
  );
}

function PlatformOptions({
  town,
  offer,
  onInvest,
  busy = false,
}: {
  town: Town;
  offer: TradeOffer;
  onInvest?: (mode: PlatformMode) => void;
  busy?: boolean;
}) {
  const options = platformInvestments(town, offer);
  if (!options.length) return null;
  const destination = town.districts[offer.stops[1].district];
  const content = (
    <div className="wb-platform-options">
      <div className="wb-platform-intro">
        <Image
          unoptimized
          src="/town/life/freight-platform.webp"
          width={88}
          height={72}
          alt=""
        />
        <div>
          <h4>{districtName(destination.id)} freight platform</h4>
          <p>
            Invest {options[0].cost} payout coins to choose a service. Earn all{' '}
            {offer.xp} XP.
          </p>
        </div>
      </div>
      {options.map((option) => (
        <div className="wb-platform-option" key={option.mode}>
          <strong>
            {option.mode === 'express' ? 'Express' : 'Cooperative'} · Tier{' '}
            {option.tier}
          </strong>
          <p>
            {option.benefit}
            {destination.platform && destination.platform.mode !== option.mode
              ? ` Replaces the ${destination.platform.mode} service.`
              : ''}
          </p>
          {onInvest ? (
            <button
              className="wb-price"
              disabled={busy}
              onClick={() => onInvest(option.mode)}
            >
              Choose {option.mode} · Keep {option.coins} coins
            </button>
          ) : (
            <small>Keep {option.coins} coins after investment.</small>
          )}
        </div>
      ))}
    </div>
  );
  if (onInvest) return content;
  return (
    <details className="wb-platform-preview">
      <summary>Freight platform options at dispatch</summary>
      {content}
    </details>
  );
}

export function CharterSummary({
  board,
  onOpen,
}: {
  board: TradeBoard | null;
  onOpen: () => void;
}) {
  const route = board?.offers.find((offer) => offer.id === board.selected);
  const text =
    route && board
      ? charterReady(board)
        ? 'Cargo ready to dispatch'
        : `${board.loaded[0] + board.loaded[1]} of ${route.stops[0].quantity + route.stops[1].quantity} cargo loaded`
      : board
        ? 'Choose a route between your districts'
        : 'Claim a second district to unlock routes';
  return (
    <button className="wb-charter-summary" onClick={onOpen}>
      <Route size={21} />
      <span>
        <b>Regional trade charters</b>
        <small>{text}</small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

export function TradeCharters({
  town,
  board,
  busy,
  onAccept,
  onCancel,
  onDispatch,
  onVisit,
  now,
  onCollect,
}: {
  town: Town;
  board: TradeBoard;
  busy: boolean;
  onAccept: (id: string) => void;
  onCancel: (id: string) => void;
  onDispatch: (id: string, investment?: PlatformMode) => void;
  onVisit: (stop: TradeStop) => void;
  onCollect: (plot: number) => void;
  now: number;
}) {
  const selected = board.offers.find((offer) => offer.id === board.selected);
  if (selected) {
    const ready = charterReady(board);
    const investable = platformInvestments(town, selected).length > 0;
    return (
      <div className="wb-charter">
        <div className="wb-charter-route">
          <Route size={17} />
          <h3>
            {districtName(selected.stops[0].district)} <span>→</span>{' '}
            {districtName(selected.stops[1].district)}
          </h3>
        </div>
        <p>
          Harvest the listed goods in each district. Your charter loads the
          required cargo automatically.
        </p>
        <div className="wb-cargo-list">
          {selected.stops.map((stop, index) => {
            const complete = board.loaded[index] >= stop.quantity;
            const district = town.districts[stop.district];
            const atSite = stop.district === town.activeDistrict;
            const site = atSite
              ? district.plots.findIndex(
                  (plot) =>
                    plot?.readyAt != null &&
                    plot.readyAt <= now &&
                    BUILDINGS[plot.kind].good === stop.good,
                )
              : -1;
            const plot = district.plots[site];
            const allocation = plot
              ? cargoForHarvest(
                  town,
                  stop.district,
                  stop.good,
                  productionAmount(plot, district, now),
                )
              : { cargo: 0, platformCargo: 0 };
            const load = allocation.cargo + allocation.platformCargo;
            return (
              <div className="wb-cargo-row" key={stop.district}>
                <Image
                  unoptimized
                  src={`/town/ui/${stop.good}.webp`}
                  alt=""
                  width={43}
                  height={43}
                />
                <div>
                  <h4>{districtName(stop.district)}</h4>
                  <span>
                    {board.loaded[index]} / {stop.quantity}{' '}
                    {GOODS[stop.good].toLowerCase()} loaded
                  </span>
                  {board.platformCargo[index] > 0 && (
                    <small>
                      {board.platformCargo[index]} supplied by partners
                    </small>
                  )}
                  {allocation.platformCargo > 0 && (
                    <small>
                      Next pickup adds {allocation.cargo} from your harvest and{' '}
                      {allocation.platformCargo} from partners.
                    </small>
                  )}
                </div>
                {complete ? (
                  <span className="wb-tag">
                    <Check size={13} />
                    Loaded
                  </span>
                ) : (
                  <button
                    className="wb-price"
                    disabled={busy}
                    onClick={() =>
                      site >= 0 ? onCollect(site) : onVisit(stop)
                    }
                    aria-label={
                      site >= 0
                        ? `Load ${load} ${GOODS[stop.good].toLowerCase()} from ${districtName(stop.district)}`
                        : `Visit ${districtName(stop.district)} for ${GOODS[stop.good].toLowerCase()}`
                    }
                  >
                    {site >= 0 ? `Load ${load}` : 'Visit'}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="wb-charter-return">
          <Payout offer={selected} />
          <p>{trainingEffect(town, selected)}</p>
        </div>
        <button
          className="wb-primary"
          disabled={busy || !ready}
          onClick={() => onDispatch(selected.id)}
        >
          {investable
            ? `Dispatch for full payout · ${selected.coins} coins`
            : 'Dispatch charter'}
          <ArrowRight size={16} />
        </button>
        {investable && (
          <PlatformOptions
            town={town}
            offer={selected}
            busy={busy}
            onInvest={
              ready ? (mode) => onDispatch(selected.id, mode) : undefined
            }
          />
        )}
        {board.platformCargo.some((amount) => amount > 0) && (
          <small className="wb-cargo-return-note">
            Canceling restores your own reserved goods to storage. Partner cargo
            returns to its suppliers.
          </small>
        )}
        <button
          className="wb-cancel-charter"
          disabled={busy}
          onClick={() => onCancel(selected.id)}
        >
          Cancel charter and return cargo
        </button>
      </div>
    );
  }
  return (
    <div className="wb-charter">
      <p>
        Choose a route. Fill both cargo stops from local harvests to earn coins
        and train the destination’s producers.
      </p>
      <div className="wb-charter-offers">
        {board.offers.map((offer) => {
          const [origin, destination] = offer.stops;
          const end = districtName(destination.district);
          const readyStops = offer.stops.filter((stop) => {
            const district = town.districts[stop.district];
            const partnerUnits =
              district.platform?.mode === 'cooperative'
                ? district.platform.tier
                : 0;
            const available = district.plots.reduce(
              (sum, plot) =>
                plot?.readyAt != null &&
                plot.readyAt <= now &&
                BUILDINGS[plot.kind].good === stop.good
                  ? sum + productionAmount(plot, district, now) + partnerUnits
                  : sum,
              0,
            );
            return available >= stop.quantity;
          }).length;
          return (
            <article className="wb-charter-offer" key={offer.id}>
              <div className="wb-charter-destination">
                <Image
                  unoptimized
                  src={`/town/atlas/${terrainArt(town.districts[destination.district].terrain)}.webp`}
                  alt=""
                  width={130}
                  height={90}
                />
                <div>
                  <small>From {districtName(origin.district)}</small>
                  <h3>To {end}</h3>
                </div>
              </div>
              <div className="wb-charter-goods">
                {offer.stops.map((stop) => (
                  <span key={stop.district}>
                    <Image
                      unoptimized
                      width={20}
                      height={20}
                      alt=""
                      src={`/town/ui/${stop.good}.webp`}
                    />
                    {stop.quantity} {GOODS[stop.good].toLowerCase()}
                  </span>
                ))}
              </div>
              <small className="wb-charter-availability">
                {readyStops === 2
                  ? 'Both cargo stops are ready to load.'
                  : readyStops === 1
                    ? 'One cargo stop is ready to load.'
                    : 'Both cargo stops need another batch.'}
              </small>
              <p>
                <Flag size={13} />
                {trainingEffect(town, offer)}
              </p>
              <PlatformOptions town={town} offer={offer} />
              <div className="wb-charter-accept">
                <Payout offer={offer} />
                <button
                  className="wb-primary"
                  disabled={busy}
                  aria-label={`Accept route to ${end} for ${GOODS[destination.good].toLowerCase()} training`}
                  onClick={() => onAccept(offer.id)}
                >
                  Accept route
                  <ArrowRight size={14} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
