import { ArrowRight, ChevronDown, Feather, Flag, PawPrint } from 'lucide-react';
import {
  GOODS,
  districtName,
  type Order,
  type Good,
  type District,
  type Plot,
  type Town,
} from '@/lib/town/town-state';
import { districtNeighbor } from '@/lib/town/district-neighbors';
import { getCommons } from '@/lib/town/commons';
import { NeighborhoodNotice } from './NeighborhoodVisit';
import { getResidentRequest } from '@/lib/town/resident-requests';
import { Ingredients, unitOfGood } from './Ingredients';
import { ResidentSpeech } from './ResidentSpeech';
import { ResidentPortrait, TownArt as Art } from './TownArt';

export type SupplyStep = {
  type: 'supply';
  label: string;
  source?: { plot: Plot; district: District; index: number };
  collect: boolean;
  missing: Good;
  good: string;
  amount: number;
  reserved: number;
  fullyReserved: boolean;
};

export type OrderStep =
  | SupplyStep
  | { type: 'deliver'; label: string; order: Order; supper: boolean };

export interface OrderControls {
  now: number;
  busy: boolean;
  pinnedId?: string;
  getStep: (order: Order) => OrderStep;
  onStep: (order: Order, step: OrderStep, reward?: 'exchange') => void;
  onCharter: () => void;
}

function OrderAction({
  order,
  town,
  controls,
}: {
  order: Order;
  town: Town;
  controls: OrderControls;
}) {
  const step = controls.getStep(order);
  const exchange =
    step.type === 'deliver' && getResidentRequest(order).exchange;
  const button = (
    <button
      className="wb-primary"
      disabled={controls.busy}
      onClick={() => controls.onStep(order, step)}
    >
      {exchange ? `Take ${order.coins} coins` : step.label}{' '}
      <ArrowRight size={16} />
    </button>
  );
  if (exchange)
    return (
      <div className="resident-payment" aria-label="Choose your payment">
        {button}
        <button
          className="resident-swap"
          disabled={controls.busy}
          onClick={() => controls.onStep(order, step, 'exchange')}
        >
          <Art name={exchange.good} />
          <span>
            Trade for {exchange.quantity} {GOODS[exchange.good].toLowerCase()}
            {exchange.coins > 0 && ` + ${exchange.coins} coins`}
          </span>
        </button>
      </div>
    );
  if (
    step.type === 'supply' &&
    controls.pinnedId === order.id &&
    step.source?.district.id === town.activeDistrict &&
    step.source.plot.readyAt != null &&
    step.source.plot.readyAt > controls.now
  ) {
    const remaining = Math.ceil(
      (step.source.plot.readyAt - controls.now) / 1000,
    );
    return (
      <div className="wb-order-allocation">
        <small>
          {GOODS[step.missing]} ready in {remaining}s
        </small>
        {button}
      </div>
    );
  }
  if (step.type !== 'supply' || !step.reserved) return button;
  return (
    <div className="wb-order-allocation">
      <small>
        {step.fullyReserved
          ? `Charter reserves all ${step.amount} ${step.good}. ${order.resident} still needs ${(order.needs[step.missing] ?? 0) - town.inventory[step.missing]}.`
          : `${step.reserved} of ${step.amount} for charter cargo`}
      </small>
      {button}
      {step.fullyReserved && (
        <button className="wb-review-charter" onClick={controls.onCharter}>
          Review charter
        </button>
      )}
    </div>
  );
}

function ParcelCredit({ offer, request }: { offer: Order; request: Order }) {
  const good = (Object.keys(request.needs) as Good[]).find(
    (item) => (request.needs[item] ?? 0) > (offer.needs[item] ?? 0),
  );
  if (!good) return null;
  return (
    <small className="wb-parcel-credit">
      A market parcel covers 1 {unitOfGood[good]}.
    </small>
  );
}

function Rewards({ order }: { order: Order }) {
  return (
    <span className="wb-rewards">
      <span title="Coins">
        <Art name="coin" />
        <b>{order.coins}</b>
        <span className="wb-sr"> coins</span>
      </span>
      <span title="Experience">
        <Art name="star" />
        <b>{order.xp} XP</b>
      </span>
    </span>
  );
}

export function PinnedOrder({
  town,
  ticket,
  compact,
  folded,
  unavailable,
  canHunt,
  sound,
  controls,
  onFold,
  onBack,
  onHunt,
}: {
  town: Town;
  ticket: Order;
  compact: boolean;
  folded: boolean;
  unavailable: boolean;
  canHunt: boolean;
  sound: boolean;
  controls: OrderControls;
  onFold: () => void;
  onBack: () => void;
  onHunt: () => void;
}) {
  const ticketStory = getResidentRequest(ticket);
  const outstanding = (Object.keys(ticket.needs) as Good[]).flatMap((good) => {
    const shortage = (ticket.needs[good] ?? 0) - town.inventory[good];
    return shortage > 0
      ? [`${shortage} more ${GOODS[good].toLowerCase()}`]
      : [];
  });
  return (
    <aside
      className={`wb-ticket${folded ? ' wb-folded' : ''}`}
      aria-label="Pinned resident order"
    >
      <button
        className="wb-ticket-cap"
        aria-expanded={!folded}
        aria-controls="wb-ticket-body"
        onClick={onFold}
      >
        <Feather size={15} />
        <span>Resident order</span>
        <ChevronDown size={16} className="wb-fold-arrow" />
      </button>
      {folded && compact && (
        <div className="wb-pocket-order" id="wb-ticket-body">
          <div>
            <ResidentPortrait resident={ticket.resident} />
            <span>
              <strong>{ticket.resident}</strong>
              {outstanding.length
                ? ` needs ${outstanding.join(' and ')}`
                : '’s order is ready'}
            </span>
          </div>
          <ParcelCredit offer={ticket} request={town.orders[ticket.slot]} />
          <OrderAction town={town} order={ticket} controls={controls} />
        </div>
      )}
      {!folded && (
        <div className="wb-ticket-body" id="wb-ticket-body">
          <section
            className="resident-ticket-details"
            aria-label={ticket.resident + '’s request details'}
          >
            <div className="wb-resident">
              <ResidentPortrait resident={ticket.resident} />
              <div>
                <small>
                  {ticket.resident} · {ticketStory.role}
                </small>
                <h2>{ticket.title}</h2>
              </div>
            </div>
            <p className="resident-voice">“{ticketStory.invitation}”</p>
            <ResidentSpeech
              key={ticket.id}
              resident={ticket.resident}
              line={ticketStory.invitation}
              sound={sound}
            />
            <Ingredients needs={ticket.needs} inventory={town.inventory} />
            <div className="wb-ticket-reward">
              <small>Reward</small>
              <Rewards order={ticket} />
            </div>
            <ParcelCredit offer={ticket} request={town.orders[ticket.slot]} />
          </section>
          <OrderAction town={town} order={ticket} controls={controls} />
        </div>
      )}
      <button className="green-back" onClick={onBack}>
        Back to the village green
      </button>
      {(town.harvests < 2 || (canHunt && !folded)) && (
        <div className="maya-field-note">
          {town.harvests < 2 && <span>Tap a path to walk with Mochi.</span>}
          {canHunt && (
            <button onClick={onHunt} disabled={unavailable}>
              <PawPrint size={13} /> Follow a scent
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

export function ResidentRequestList({
  town,
  orders,
  sound,
  onMeetLocal,
  onPin,
  controls,
}: {
  town: Town;
  orders: Order[];
  sound: boolean;
  onMeetLocal: () => void;
  onPin: (order: Order) => void;
  controls: OrderControls;
}) {
  const neighbor = districtNeighbor(town.activeDistrict);
  const { chapter, place } = getCommons(town, town.activeDistrict);
  const venue = place && chapter.venues[place.kind];
  const localRequests =
    town.activeDistrict === 0
      ? orders
      : [...orders].sort(
          (a, b) =>
            Number(b.resident === chapter.host) -
            Number(a.resident === chapter.host),
        );
  return (
    <div className="wb-order-list">
      <h3 className="board-location">{districtName(town.activeDistrict)}</h3>
      {neighbor ? (
        <NeighborhoodNotice person={neighbor} meet={onMeetLocal} />
      ) : (
        <div className="neighbor-notice">
          <ResidentPortrait resident={venue?.host ?? chapter.host} />
          <div>
            <h3>{venue?.name ?? chapter.occasion}</h3>
            <button className="wb-primary" onClick={onMeetLocal}>
              Visit the village green
            </button>
          </div>
        </div>
      )}
      <h3 className="board-location">Requests across Willowbrook</h3>
      {localRequests.map((order) => {
        const story = getResidentRequest(order);
        return (
          <article key={order.id} className="wb-order-row">
            <div className="wb-order-heading">
              <ResidentPortrait resident={order.resident} />
              <div>
                <small>
                  {order.resident} · {story.role}
                </small>
                <h3>{order.title}</h3>
              </div>
              <button
                className={`wb-pin${controls.pinnedId === order.id ? ' is-pinned' : ''}`}
                aria-pressed={controls.pinnedId === order.id}
                aria-label={`Pin ${order.title}`}
                onClick={() => onPin(order)}
              >
                <Flag size={16} />
              </button>
            </div>
            <p className="resident-voice">“{story.invitation}”</p>
            <ResidentSpeech
              resident={order.resident}
              line={story.invitation}
              sound={sound}
            />
            <Ingredients needs={order.needs} inventory={town.inventory} />
            <ParcelCredit offer={order} request={town.orders[order.slot]} />
            <div className="wb-order-bottom">
              <Rewards order={order} />
              <OrderAction town={town} order={order} controls={controls} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
