import type { ReactNode } from 'react';
import { ChevronDown, Feather, Flag, PawPrint } from 'lucide-react';
import { GOODS, type Order, type Good, type Town } from '@/lib/town/town-state';
import { getResidentRequest } from '@/lib/town/resident-requests';
import { Ingredients, unitOfGood } from './Ingredients';
import { ResidentSpeech } from './ResidentSpeech';
import { ResidentPortrait, TownArt as Art } from './TownArt';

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
  action,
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
  action: ReactNode;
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
          {action}
        </div>
      )}
      {!folded && (
        <div className="wb-ticket-body" id="wb-ticket-body">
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
          {action}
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
  pinnedId,
  sound,
  onPin,
  renderAction,
}: {
  town: Town;
  orders: Order[];
  pinnedId?: string;
  sound: boolean;
  onPin: (order: Order) => void;
  renderAction: (order: Order) => ReactNode;
}) {
  return (
    <div className="wb-order-list">
      {orders.map((order) => {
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
                className={`wb-pin${pinnedId === order.id ? ' is-pinned' : ''}`}
                aria-pressed={pinnedId === order.id}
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
              {renderAction(order)}
            </div>
          </article>
        );
      })}
    </div>
  );
}
